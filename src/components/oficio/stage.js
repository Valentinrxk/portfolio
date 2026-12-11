// El escenario del papel: three dibuja la hoja sobre un canvas transparente
// que va encima de la página. Una unidad es un px de página y el plano z = 0
// coincide con la página, así el papel sale justo de la ranura de la placa.
// Trae three: se pide recién con import(), cuando alguien abre un trabajo.
import {
  AmbientLight,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  DirectionalLight,
  DoubleSide,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  MeshLambertMaterial,
  NoToneMapping,
  PerspectiveCamera,
  PlaneGeometry,
  SRGBColorSpace,
  Scene,
  ShadowMaterial,
  VSMShadowMap,
  WebGLRenderer,
} from 'three';
import { createPaper, feedAt, feedTime } from './paper.js';
import { PAPER, layoutSheet } from './sheet.js';

export { layoutSheet };

const DIST = 1500; // de la cámara a la página, en px: cuanto más cerca, más perspectiva
const FAR_DIST = 3000; // al caer se aleja: la hoja acostada viene hacia acá
const NEAR = 200;
const FAR = 6000;
const FLOOR = 46; // la página, un poco más atrás: ahí cae la sombra
const STEP = 1 / 120;
const PARALLAX = [110, 60];
const TEAR_PULL = 110; // px de tirón hasta que se arranca
const THEMES = {
  dark: { tint: 0.9, shadow: 0.5 },
  light: { tint: 1.07, shadow: 0.22 },
};
const themeNow = () => THEMES[document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'];

// el papel: Lambert, más lo que hace que parezca papel — se corta en la
// ranura (o en el borde roto), el dorso va en blanco y cada panel mira un
// poco para otro lado, con el filo del doblez marcado
function paperMaterial(map, uniforms) {
  const mat = new MeshLambertMaterial({ map, side: DoubleSide, alphaToCoverage: true });
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vSheet;')
      .replace('#include <uv_vertex>', '#include <uv_vertex>\nvSheet = uv;');
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec2 vSheet;
        uniform float uFed, uLen, uTorn, uPanel, uTint;
        uniform vec3 uBack;`,
      )
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        float s = vSheet.y * uLen;
        float teeth = abs(fract(vSheet.x * 64.0) - 0.5) * 5.0 + 2.5 * sin(vSheet.x * 37.0) + 1.5 * sin(vSheet.x * 91.0 + 1.0);
        if (s > uFed - uTorn * (4.0 + teeth)) discard;
        if (!gl_FrontFacing) diffuseColor.rgb = uBack;
        float fold = abs(mod(s + uPanel * 0.5, uPanel) - uPanel * 0.5);
        float edge = s > uPanel * 0.5 && s < uLen - uPanel * 0.5 ? exp(-fold * 0.45) : 0.0;
        diffuseColor.rgb *= uTint * (1.0 - 0.1 * edge);`,
      )
      .replace(
        '#include <normal_fragment_begin>',
        `#include <normal_fragment_begin>
        vec3 up = normalize(-(dFdx(vViewPosition) * dFdx(s) + dFdy(vViewPosition) * dFdy(s)));
        float side = mod(floor(s / uPanel), 2.0) * 2.0 - 1.0;
        normal = normalize(normal + up * side * 0.2 * smoothstep(0.0, 3.0, fold));`,
      )
      .replace(
        '#include <aomap_fragment>',
        // el papel deja pasar la luz: el dorso no queda gris
        `#include <aomap_fragment>
        if (!gl_FrontFacing) reflectedLight.indirectDiffuse += diffuseColor.rgb * 0.34;`,
      );
  };
  return mat;
}

/**
 * createStage(canvas, opts) → lanza si WebGL no arranca.
 * `width`, `height`: el canvas, en px; `slot`: { x, y } de la ranura adentro;
 * `sheet`: de layoutSheet; `small`: teléfono, con menos malla; `lip`: el papel
 * que ya asoma; `velocity()`: la del scroll; `on`: { feed(px), open(), gone() }.
 */
export function createStage(canvas, { width, height, slot, sheet, small = false, lip = 12, velocity, on }) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = NoToneMapping;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, small ? 1.75 : 2));
  renderer.setSize(width, height, false);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = VSMShadowMap; // borrosa de verdad, sin trama

  const { w, l } = sheet;
  const paper = createPaper({ w, l, nx: small ? 10 : 18, ny: small ? 32 : 40, folds: sheet.folds });
  const ink = document.createElement('canvas');
  const scale = Math.min(2, 2400 / w, 2400 / l);
  sheet.draw(ink, scale);
  const asTexture = (source) => {
    const texture = new CanvasTexture(source);
    texture.colorSpace = SRGBColorSpace;
    texture.minFilter = LinearMipmapLinearFilter;
    texture.magFilter = LinearFilter;
    texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
    return texture;
  };
  // un cuadro del mono por textura: el primero ya, el resto con la hoja afuera
  const textures = [asTexture(ink)];

  const scene = new Scene();
  const geometry = new BufferGeometry();
  const positions = new BufferAttribute(paper.pos, 3);
  geometry.setAttribute('position', positions);
  const uv = new Float32Array(paper.count * 2);
  const faces = [];
  for (let j = 0; j < paper.rows; j++) {
    for (let i = 0; i < paper.cols; i++) {
      const k = paper.index(i, j);
      uv[k * 2] = i / paper.nx;
      uv[k * 2 + 1] = j / paper.ny;
      if (i === paper.nx || j === paper.ny) continue;
      const a = k;
      const b = paper.index(i + 1, j);
      const c = paper.index(i + 1, j + 1);
      const d = paper.index(i, j + 1);
      faces.push(a, b, c, a, c, d);
    }
  }
  geometry.setAttribute('uv', new BufferAttribute(uv, 2));
  geometry.setIndex(faces);

  const uniforms = {
    uFed: { value: 0 },
    uLen: { value: l },
    uTorn: { value: 0 },
    uPanel: { value: l / sheet.folds },
    uTint: { value: 1 },
    uBack: { value: new Color().setStyle(PAPER, SRGBColorSpace) },
  };
  const material = paperMaterial(textures[0], uniforms);
  const mesh = new Mesh(geometry, material);
  mesh.castShadow = true;
  mesh.frustumCulled = false;
  scene.add(mesh);

  // la página: no se ve, solo recibe la sombra
  const floorGeometry = new PlaneGeometry(width * 2, height * 2);
  const floorMaterial = new ShadowMaterial({ opacity: 0.4 });
  const floor = new Mesh(floorGeometry, floorMaterial);
  floor.position.set(width / 2 - slot.x, slot.y - height / 2, -FLOOR);
  floor.receiveShadow = true;
  scene.add(floor);

  // la luz, arriba a la izquierda, como en el televisor
  const key = new DirectionalLight(0xffffff, Math.PI * 0.84);
  key.position.set(small ? -300 : -620, 820 - l / 2, 1300);
  key.target.position.set(0, -l / 2, 0);
  key.castShadow = true;
  key.shadow.mapSize.set(small ? 512 : 1024, small ? 512 : 1024);
  key.shadow.radius = small ? 5 : 9;
  key.shadow.blurSamples = 20;
  key.shadow.bias = -0.0005;
  const reachX = w / 2 + 260;
  const reachY = l / 2 + 420;
  Object.assign(key.shadow.camera, { left: -reachX, right: reachX, top: reachY, bottom: -reachY, near: 200, far: 3200 });
  scene.add(key, key.target, new AmbientLight(0xffffff, Math.PI * 0.36));

  // la cámara se corre con el mouse pero la página queda clavada (lente
  // descentrado): el papel se despega y la ranura no se mueve
  const camera = new PerspectiveCamera();
  camera.matrixAutoUpdate = false;
  const aim = { x: 0, y: 0, tx: 0, ty: 0 };
  let dist = DIST;
  const frame = () => {
    const cx = width / 2 - slot.x + aim.x * PARALLAX[0];
    const cy = slot.y - height * 0.4 + aim.y * PARALLAX[1];
    const f = NEAR / dist;
    camera.matrix.makeTranslation(cx, cy, dist);
    camera.matrixWorld.copy(camera.matrix);
    camera.matrixWorldInverse.copy(camera.matrix).invert();
    camera.projectionMatrix.makePerspective(
      (-slot.x - cx) * f,
      (width - slot.x - cx) * f,
      (slot.y - cy) * f,
      (slot.y - height - cy) * f,
      NEAR,
      FAR,
    );
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  };

  let dim = 1; // la sombra se aclara cuando el papel se aleja de la página
  const paint = () => {
    const t = themeNow();
    uniforms.uTint.value = t.tint;
    floorMaterial.opacity = t.shadow * dim;
  };
  paint();
  const themes = new MutationObserver(paint);
  themes.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

  const total = feedTime(l, lip);
  let time = 0;
  let fedT = 0;
  let opened = false;
  let gone = false;
  let last = 0;
  let spare = 0;
  let raf = 0;
  let shown = 0; // el cuadro del mono
  let tornT = 0;
  let drop = 0;
  const mouse = { x: 0, y: 0, t: 0 };

  const advance = (dt) => {
    time += dt;
    if (!opened && !paper.torn) {
      fedT += dt;
      paper.setFed(feedAt(fedT, l, lip));
      on.feed?.(paper.fed);
      if (fedT >= total) {
        opened = true;
        on.open?.();
      }
    }
    // el aire: una brisa apenas, más lo que arrastra el scroll
    const v = Math.max(-26, Math.min(26, velocity?.() ?? 0));
    paper.wind[0] = Math.sin(time * 0.7) * 10;
    paper.wind[1] = -v * 14;
    paper.wind[2] = 36 + Math.sin(time * 1.1) * 18 + Math.abs(v) * 15;
    spare = Math.min(spare + dt, STEP * 5);
    while (spare >= STEP) {
      paper.step(STEP);
      spare -= STEP;
    }
    if (paper.pull() > TEAR_PULL) api.tear();

    if (opened && !paper.torn) animate();
    if (paper.torn) follow(dt);
  };

  // el mono se mueve: `loop` son los cuadros y lo que dura cada uno
  const [beats, cycle] = [sheet.loop, sheet.loop.reduce((sum, [, s]) => sum + s, 0)];
  let acted = 0;
  const animate = () => {
    if (textures.length < sheet.frames) {
      // de a uno y sin apuro: dibujar y subir una hoja entera cuesta
      if (time - acted > 0.35) {
        acted = time;
        const next = asTexture(sheet.draw(document.createElement('canvas'), scale, textures.length));
        renderer.initTexture(next);
        textures.push(next);
      }
      return;
    }
    let at = (time - acted) % cycle;
    let now = 0;
    for (const [n, s] of beats) {
      now = n;
      at -= s;
      if (at < 0) break;
    }
    if (now === shown) return;
    shown = now;
    material.map = textures[now];
  };

  // cayendo: la luz va con la hoja y la cámara le hace lugar
  const follow = (dt) => {
    tornT += dt;
    uniforms.uTorn.value = 1;
    const [x, y, z] = paper.center();
    key.target.position.set(x * 0.5, y, 0);
    key.position.set(x * 0.5 + (small ? -300 : -620), y + 820, 1300);
    dist += (FAR_DIST - dist) * (1 - Math.exp(-2.6 * dt));
    dim = 1 / (1 + Math.max(0, z) / 320);
    key.shadow.radius = (small ? 5 : 9) * (1 + Math.max(0, z) / 260);
    paint();
    if (!gone && (paper.top() < -drop - 40 || tornT > 4)) {
      gone = true;
      on.gone?.();
    }
  };

  const render = () => {
    uniforms.uFed.value = paper.fed;
    // lo que sigue adentro de la impresora no se dibuja ni tira sombra
    geometry.setDrawRange(0, Math.min(paper.ny, Math.ceil(paper.fed / paper.h)) * paper.nx * 6);
    positions.needsUpdate = true;
    geometry.computeVertexNormals();
    frame();
    renderer.render(scene, camera);
  };

  const loop = (now) => {
    raf = requestAnimationFrame(loop);
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
    last = now;
    const ease = 1 - Math.exp(-4 * dt);
    aim.x += (aim.tx - aim.x) * ease;
    aim.y += (aim.ty - aim.y) * ease;
    advance(dt);
    if (!gone) render();
  };

  let started = false;
  let inView = true;
  // fuera de cuadro no se dibuja (pero si está cayendo, termina)
  const watch = new IntersectionObserver(([entry]) => {
    cancelAnimationFrame(raf);
    raf = 0;
    last = 0;
    inView = entry.isIntersecting;
    if (inView && !gone) {
      if (started) raf = requestAnimationFrame(loop);
    } else if (paper.torn && !gone) {
      gone = true;
      on.gone?.();
    }
  });
  watch.observe(canvas);

  // del puntero (px de la ventana) a la página
  const local = (e) => {
    const r = canvas.getBoundingClientRect();
    return { x: e.clientX - r.left - slot.x, y: slot.y - (e.clientY - r.top) };
  };

  const api = {
    debug: import.meta.env.DEV ? { paper, renderer, scene, key } : undefined,

    /** Compila y sube todo antes de arrancar: así el papel no sale a los saltos. */
    async ready() {
      frame();
      await renderer.compileAsync(scene, camera);
      renderer.initTexture(textures[0]);
      render();
    },

    /** Arranca a imprimir (o a colgar, si ya se llamó a hang). */
    start() {
      if (started) return;
      started = true;
      if (inView && !raf) raf = requestAnimationFrame(loop);
    },

    move(e) {
      const p = local(e);
      const dt = Math.max(8, e.timeStamp - mouse.t);
      if (dt < 120) {
        const vx = ((p.x - mouse.x) / dt) * 1000;
        const vy = ((p.y - mouse.y) / dt) * 1000;
        const f = Math.min(1, 1400 / (Math.hypot(vx, vy) || 1));
        paper.push(p.x, p.y, 170, vx * f * 0.1, vy * f * 0.06, -Math.hypot(vx, vy) * f * 0.16);
      }
      Object.assign(mouse, p, { t: e.timeStamp });
      aim.tx = Math.max(-1, Math.min(1, p.x / (w / 2)));
      aim.ty = Math.max(-1, Math.min(1, (p.y + l / 2) / (l / 2)));
      paper.drag(p.x, p.y);
    },

    leave() {
      aim.tx = 0;
      aim.ty = 0;
    },

    /** Agarra el papel; si se tira de más, se arranca. */
    grab(e) {
      const p = local(e);
      if (Math.abs(p.x) > w / 2 + 20 || paper.torn) return false;
      return paper.grab(p.x, p.y);
    },

    release() {
      paper.release();
    },

    tear() {
      if (paper.torn) return;
      const side = mouse.x > 0 ? -1 : 1;
      // arrancada, cae respecto de la pantalla: aunque se siga scrolleando,
      // sale siempre por abajo y no queda cortada en medio de la página
      const r = canvas.getBoundingClientRect();
      Object.assign(canvas.style, { position: 'fixed', left: `${r.left}px`, top: `${r.top}px` });
      // y el canvas llega hasta el borde de abajo, aunque la placa quede arriba
      const reach = window.innerHeight - r.top;
      if (reach > height) {
        height = reach;
        canvas.style.height = `${height}px`;
        renderer.setSize(width, height, false);
        floor.scale.y = height / floorGeometry.parameters.height * 2;
        floor.position.y = slot.y - height / 2;
      }
      // hasta el HUD de abajo, si la hoja entra
      const edge = reach - slot.y - 48;
      drop = Math.min(height - slot.y, Math.max(edge, l + 40));
      paper.tear({ side, drop });
      on.tear?.();
    },

    /** Ya impreso, sin la animación (al cambiar de idioma o de tamaño). */
    hang() {
      opened = true;
      paper.hang(l);
    },

    dispose() {
      cancelAnimationFrame(raf);
      watch.disconnect();
      themes.disconnect();
      geometry.dispose();
      material.dispose();
      textures.forEach((t) => t.dispose());
      floorGeometry.dispose();
      floorMaterial.dispose();
      key.shadow.map?.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
  return api;
}
