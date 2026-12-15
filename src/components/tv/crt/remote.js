// El control remoto 3D, de la misma familia que el televisor: una carcasa de
// dos mitades apenas más angosta abajo, la ventanita infrarroja en la punta,
// las teclas de goma hundidas en la cara y una base que lo tiene parado,
// inclinado hacia quien mira. Cada tecla hace algo: encender, la película,
// subir y bajar de canal, y los tres canales directos.
// Unidades del televisor; el origen es el piso, al medio de la base.
import {
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  Shape,
  ShapeGeometry,
  Vector2,
  Vector3,
} from 'three';
import { GLOW, powerIcon, recess, triangle } from './model.js';
import { bend, grow, loft, plate, ring, rrect } from './loft.js';
import { glyphTexture, plasticNormal, radialTexture, smudges } from './textures.js';

const BODY = { w: 0.268, h: 0.66, r: 0.05, edge: 0.016, half: 0.038, d: 0.084, belly: 0.03 };
const TAPER = 0.17; // cuánto se angosta hacia abajo, por unidad de alto
const LEAN = 0.42; // rad: recostado en la base
const DOCK = { w: 0.36, d: 0.23, h: 0.062, r: 0.07, round: 0.014 };
const SUNK = 0.016; // del piso a la punta de abajo, adentro de la base
const WELL = { gap: 0.005, depth: 0.007, round: 0.0025 };
const KEY_H = 0.014; // de la base de la tecla a su tapa
const TRAVEL = 0.0125; // la tapa queda apenas bajo la cara: de frente, si no, no se nota
const SQUASH = 0.05; // y la goma se achica un poco
const NUDGE = 0.014; // rad: el control cede un poco al apretarlo
const GRIP = { y: -0.152, n: 4, pitch: 0.017, w: 0.15, h: 0.0065 }; // las estrías donde apoya la mano
const WINDOW = { w: 0.13, h: 0.026, y: 0.297 };

const ROUND = 0.029;
// dónde va cada tecla, desde el centro de la cara: [x, y, ancho, alto, radio]
const LAYOUT = {
  power: [-0.074, 0.222, ROUND * 2, ROUND * 2, ROUND],
  film: [0.074, 0.222, ROUND * 2, ROUND * 2, ROUND],
  next: [0, 0.13, 0.116, 0.068, 0.026],
  prev: [0, 0.038, 0.116, 0.068, 0.026],
  ch0: [-0.081, -0.062, 0.059, 0.05, 0.018],
  ch1: [0, -0.062, 0.059, 0.05, 0.018],
  ch2: [0.081, -0.062, 0.059, 0.05, 0.018],
};

/** Colores según el tema: los del televisor, con las teclas un paso más oscuras. */
const PALETTES = {
  dark: {
    body: '#303036', metal: 0, rough: 0.44,
    back: '#1a1a1d', key: '#131315', power: '#b30d08',
    icon: '#b9bac2', on: '#ffffff', dock: '#19191c', contact: 0.6,
  },
  light: {
    body: '#c9ccd1', metal: 0.6, rough: 0.36,
    back: '#3a3b40', key: '#2a2b2f', power: '#c8100a',
    icon: '#b4b6bc', on: '#ffffff', dock: '#2b2c30', contact: 0.34,
  },
};

// la flecha de “sale del sitio”: un palo y su punta
function arrow(s) {
  const t = s * 0.15;
  const k = Math.SQRT1_2;
  const turn = (pts) => new Shape(pts.map(([x, y]) => new Vector2((x + y) * k, (y - x) * k)));
  return new ShapeGeometry([
    turn([[-t, -s], [t, -s], [t, s * 0.7], [-t, s * 0.7]]),
    // la punta: dos brazos a escuadra
    new Shape([[-0.42, 0.72], [0.72, 0.72], [0.72, -0.42], [0.42, -0.42], [0.42, 0.42], [-0.42, 0.42]].map(([x, y]) => new Vector2(x * s, y * s))),
  ]);
}

/**
 * createRemote() → { group, keys, points, setPalette(name), setChannel(i),
 * press(key, p), nudge(p), setIr(k), dispose() }.
 * `keys`: power, film, next, prev, ch0, ch1, ch2.
 */
export function createRemote() {
  const group = new Group();
  const disposables = [];
  const keep = (x) => (disposables.push(x), x);
  const add = (geo, mat, x = 0, y = 0, z = 0, parent = body3d, { cast = true, receive = true } = {}) => {
    const m = new Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = cast;
    m.receiveShadow = receive;
    parent.add(m);
    return m;
  };
  // el cuerpo gira sobre su punta de abajo; la cara mira a +z
  const tilt = new Group();
  tilt.position.set(0, SUNK, 0.03);
  tilt.rotation.x = -LEAN;
  group.add(tilt);
  const body3d = new Group();
  body3d.position.set(0, BODY.h / 2, BODY.d / 2);
  tilt.add(body3d);

  // ——— materiales ———
  const grain = keep(plasticNormal());
  grain.repeat.set(9, 9);
  const blots = keep(smudges(128, 0.82));
  blots.repeat.set(1.4, 1.4);
  const plastic = (extra) => keep(new MeshStandardMaterial({ normalMap: grain, normalScale: new Vector2(0.09, 0.09), roughnessMap: blots, ...extra }));
  const shell = plastic();
  const back = plastic({ roughness: 0.56 });
  const dock = plastic({ roughness: 0.5 });
  const rubber = keep(new MeshStandardMaterial({ roughness: 0.58 }));
  const red = keep(new MeshStandardMaterial({ roughness: 0.42 }));
  const seam = keep(new MeshStandardMaterial({ color: 0x050506, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }));
  const dark = keep(new MeshStandardMaterial({ color: 0x0a0304, roughness: 0.1 }));
  const print = (extra) => keep(new MeshStandardMaterial({ roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, ...extra }));
  const icon = print();
  const iconOn = print({ color: 0xffffff });
  const contact = keep(new MeshBasicMaterial({ color: 0x000000, alphaMap: keep(radialTexture([[0, '#fff'], [0.45, '#9a9a9a'], [0.75, '#2c2c2c'], [1, '#000']])), transparent: true, depthWrite: false }));
  const glowMap = keep(radialTexture([[0, '#fff'], [0.2, '#8c8c8c'], [0.55, '#1c1c1c'], [1, '#000']]));
  const irGlow = keep(new MeshBasicMaterial({ map: glowMap, color: 0xff2a1c, ...GLOW, opacity: 0 }));

  // todo el cuerpo se angosta parejo hacia abajo
  const wide = (y) => 1 + TAPER * y;
  const taper = (geo) => {
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) * wide(p.getY(i)));
    return keep(geo);
  };

  // ——— la carcasa: la cara con sus huecos, el canto, la junta y el lomo ———
  const face = ring(BODY.w - 2 * BODY.edge, BODY.h - 2 * BODY.edge, BODY.r - BODY.edge, 0, 0, 0, { n: [0, 0, 1] });
  const side = ring(BODY.w, BODY.h, BODY.r, -BODY.edge);
  const holes = Object.values(LAYOUT).map(([x, y, w, h, r]) => ring(w + 2 * WELL.gap, h + 2 * WELL.gap, r + WELL.gap, 0, x, y));
  const eye = ring(WINDOW.w, WINDOW.h, WINDOW.h / 2, 0, 0, WINDOW.y);
  const grip = Array.from({ length: GRIP.n }, (_, i) => ring(GRIP.w, GRIP.h, GRIP.h / 2, 0, 0, GRIP.y - i * GRIP.pitch));
  const cut = [...holes, ...grip, eye];
  add(taper(plate(rrect(face.w, face.h, face.r), cut.map((a) => rrect(a.w + 2 * WELL.round, a.h + 2 * WELL.round, a.r + WELL.round, a.x, a.y)))), shell);
  add(taper(loft([face, ...bend(face, side, 6, true), { ...side, z: -BODY.half }])), shell);
  cut.forEach((a) => add(taper(recess(a, WELL.depth, WELL.round)), shell, 0, 0, 0, body3d, { cast: false }));
  // el fondo oscuro de los huecos
  [...holes, ...grip].forEach((a) => add(taper(plate(rrect(a.w, a.h, a.r, a.x, a.y))), seam, 0, 0, -WELL.depth + 0.0002, body3d, { cast: false }));
  // la junta entre las dos mitades, un pelo hundida
  const waist = grow(side, -0.0035, -BODY.half);
  add(taper(loft([waist, { ...waist, z: -BODY.half - 0.005 }])), seam, 0, 0, 0, body3d, { cast: false });
  const low = { ...side, z: -BODY.half - 0.005 };
  const belly = ring(BODY.w - 2 * BODY.belly, BODY.h - 2 * BODY.belly, BODY.r - BODY.belly, -BODY.d);
  add(taper(loft([low, { ...side, z: -BODY.d + BODY.belly }, ...bend({ ...side, z: -BODY.d + BODY.belly }, belly, 6, false)], { cap: -1 })), back);

  // ——— la ventanita infrarroja: vidrio oscuro, y la luz que pasa al apretar ———
  add(taper(plate(rrect(eye.w, eye.h, eye.r, eye.x, eye.y))), dark, 0, 0, -0.002, body3d, { cast: false });
  // acostada sobre la cara: un sprite mira a la cámara y el cuerpo inclinado lo corta
  const ir = add(keep(new PlaneGeometry(0.19, 0.068)), irGlow, 0, WINDOW.y, 0.0012, body3d, { cast: false, receive: false });
  ir.visible = false;

  // ——— las teclas: goma, con la tapa redondeada ———
  const floorZ = -WELL.depth;
  const keys = {};
  const domes = new Map();
  for (const [name, [x, y, w, h, r]] of Object.entries(LAYOUT)) {
    const id = `${w},${h},${r}`;
    if (!domes.has(id)) {
      const foot = ring(w, h, r, 0);
      const shoulder = { ...foot, z: KEY_H - 0.0055 };
      const top = grow(foot, -0.0055, KEY_H);
      domes.set(id, keep(loft([foot, shoulder, ...bend(shoulder, top, 5, false)], { flip: true, cap: 1 })));
    }
    keys[name] = add(domes.get(id), name === 'power' ? red : rubber, x * wide(y), y, floorZ);
  }
  const mark = (geo, mat, on, x = 0, y = 0) => add(geo, mat, x, y, KEY_H + 0.0002, keys[on], { cast: false });
  mark(keep(powerIcon(0.0128, 0.0095)), iconOn, 'power', 0, -0.001);
  mark(keep(arrow(0.0125)), icon, 'film');
  mark(keep(triangle(0.0165, true)), icon, 'next');
  mark(keep(triangle(0.0165, false)), icon, 'prev');
  const square = keep(new PlaneGeometry(0.038, 0.038));
  const digits = [0, 1, 2].map((i) => {
    const mat = print({ alphaMap: keep(glyphTexture(String(i + 1))), transparent: true });
    mark(square, mat, `ch${i}`);
    return mat;
  });

  // ——— la base: un bloque bajo con la ranura donde calza ———
  const base = new Group();
  base.rotation.x = -Math.PI / 2; // los anillos se apilan hacia arriba
  group.add(base);
  const plinth = ring(DOCK.w, DOCK.d, DOCK.r, 0);
  const brim = { ...plinth, z: DOCK.h - DOCK.round };
  const deck = grow(plinth, -DOCK.round, DOCK.h);
  add(keep(loft([grow(plinth, -0.006, 0), { ...plinth, z: 0.006 }, brim, ...bend(brim, deck, 6, false)], { flip: true, cap: 1 })), dock, 0, 0, 0, base);
  // dónde corta el control la tapa de la base: ahí va la ranura, apenas más grande
  const along = (DOCK.h - SUNK) / Math.cos(LEAN);
  const slotY = -(tilt.position.z - Math.sin(LEAN) * along);
  const slotW = BODY.w * wide(along - BODY.h / 2) + 0.014;
  const slotD = BODY.d / Math.cos(LEAN) + 0.012;
  add(keep(plate(rrect(slotW, slotD, 0.026))), seam, 0, slotY, DOCK.h + 0.0003, base, { cast: false });

  // la sombra de contacto
  const blob = add(keep(new PlaneGeometry(DOCK.w * 1.7, DOCK.d * 2.1)), contact, 0, 0, 0.0015, base, { cast: false, receive: false });
  blob.renderOrder = -1;

  // ——— puntos para encuadrar (en el espacio del grupo) ———
  group.updateMatrixWorld(true);
  const points = [];
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) points.push(new Vector3((sx * DOCK.w) / 2, 0, (sz * DOCK.d) / 2));
    const x = (sx * BODY.w * wide(BODY.h / 2)) / 2;
    for (const z of [0, -BODY.d]) points.push(body3d.localToWorld(new Vector3(x, BODY.h / 2, z)));
  }

  let palette = PALETTES.dark;
  let channel = -1;
  // el número del canal que se ve queda encendido; los otros, del gris de los íconos
  const tint = () =>
    digits.forEach((m, i) => {
      const on = i === channel;
      m.color.set(on ? palette.on : palette.icon);
      m.emissive.set(on ? palette.on : '#000000');
      m.emissiveIntensity = on ? 0.55 : 0;
      m.opacity = on ? 1 : 0.8;
    });

  return {
    group,
    keys,
    points,

    setPalette(name) {
      palette = PALETTES[name] || PALETTES.dark;
      shell.color.set(palette.body);
      shell.metalness = palette.metal;
      shell.roughness = palette.rough;
      back.color.set(palette.back);
      dock.color.set(palette.dock);
      rubber.color.set(palette.key);
      red.color.set(palette.power);
      icon.color.set(palette.icon);
      contact.opacity = palette.contact;
      tint();
    },

    /** El canal que se ve: su número se enciende. */
    setChannel(i) {
      channel = i;
      tint();
    },

    /** p 0..1: cuánto está hundida la tecla. */
    press(which, p) {
      const k = keys[which];
      if (!k) return;
      k.position.z = floorZ - TRAVEL * p;
      k.scale.set(1 - SQUASH * p, 1 - SQUASH * p, 1);
    },

    /** p 0..1: cuánto cede el control bajo el dedo. */
    nudge(p) {
      tilt.rotation.x = -LEAN - NUDGE * p;
    },

    /** La luz de la ventanita, 0..1. */
    setIr(k) {
      irGlow.opacity = k;
      ir.visible = k > 0.001;
    },

    dispose() {
      disposables.forEach((d) => d.dispose());
      disposables.length = 0;
    },
  };
}
