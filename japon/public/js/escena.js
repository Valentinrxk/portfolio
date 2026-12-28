// The onsen: a pit cut open in the snow. The water level is the savings.
import { ANILLOS, ORIGEN, ancho as anchoDe, borde, crearColor } from './color.js';
import { brazoEn, cabezaDe, cuerpo, encimaDelCuerpo, manoAbraza } from './monos.js';
import { azar } from './pelaje.js';

const FONDO = 548;            // water at zero
const LLENO = 388;            // water at the goal, up to the shoulders
const SUELO = 556;            // where they sit
const X = { a: 447, b: 753 };
const PERIODO = 120;
// where each one goes for the hug: how far, how much the body and the head lean, and the room the heads need
const ABRAZO = { a: { dx: 77, cuerpo: 2, cabeza: 6, corre: -8, baja: 0 }, b: { dx: -78, cuerpo: -2, cabeza: -7, corre: 17, baja: 7 } };
const CUELLO = -175;

const n = (v) => Math.round(v * 10) / 10;

/** A closed soft shape through points given as angle and radius. */
function canto(seed, cx, cy, rx, ry, picos = 9, ruido = 0.16) {
  const r = azar(seed);
  const p = Array.from({ length: picos }, (_, i) => {
    const a = ((i + (r() - 0.5) * 0.5) / picos) * Math.PI * 2;
    const k = 1 - ruido + r() * ruido * 2;
    return [cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k];
  });
  const medio = (i) => [(p[i][0] + p[(i + 1) % picos][0]) / 2, (p[i][1] + p[(i + 1) % picos][1]) / 2];
  let d = `M${medio(picos - 1).map(n).join(' ')}`;
  for (let i = 0; i < picos; i++) d += `Q${p[i].map(n).join(' ')} ${medio(i).map(n).join(' ')}`;
  return `${d}Z`;
}

/** Something that gets its colour when the wave comes by. */
const tinte = (x, y, dentro) => `<g class="tinte" data-d="${Math.round(Math.hypot(x - ORIGEN[0], y - ORIGEN[1]))}">${dentro}</g>`;

/** A stone: shadow, body and the side the light touches, with snow on some. */
function piedra(seed, x, y, rx, ry, nieve = false) {
  const id = `p${seed}`;
  return tinte(x, y,
    `<clipPath id="${id}"><path d="${canto(seed, x, y, rx, ry)}"/></clipPath><g clip-path="url(#${id})">` +
    `<path class="roca-sombra" d="${canto(seed, x, y, rx, ry)}"/>` +
    `<path class="roca" d="${canto(seed + 1, x - rx * 0.16, y - ry * 0.2, rx * 0.98, ry * 0.94)}"/>` +
    `<path class="roca-luz" d="${canto(seed + 2, x - rx * 0.42, y - ry * 0.52, rx * 0.62, ry * 0.5)}"/>` +
    (nieve ? `<path class="nieve-roca" d="M${x - rx * 1.2} ${y - ry * 1.4}H${x + rx * 1.2}V${n(y - ry * 0.62)}q${n(-rx * 0.2)} ${n(ry * 0.3)} ${n(-rx * 0.45)} ${n(ry * 0.06)}t${n(-rx * 0.5)} ${n(ry * 0.1)}t${n(-rx * 0.5)} ${n(-ry * 0.08)}t${n(-rx * 0.9)} ${n(ry * 0.1)}Z"/>` : '') +
    '</g>'
  );
}

const ola = (alto, y = 0) => {
  let d = `M${-PERIODO} ${y}`;
  for (let x = -PERIODO; x < 1200 + PERIODO; x += PERIODO) d += `q${PERIODO / 4} ${-alto} ${PERIODO / 2} 0t${PERIODO / 2} 0`;
  return d;
};

const anillos = (x, w) =>
  `<g class="anillos" transform="translate(${x} 0)"><path d="M${-w} 3Q${-w * 0.6} 13 0 13T${w} 3"/><path d="M${-w * 1.22} 7Q${-w * 0.7} 23 ${w * 0.1} 23"/><path d="M${w * 0.5} 22Q${w} 18 ${w * 1.2} 8"/></g>`;

const gotas = (quien, x) =>
  `<g class="gotas" id="gotas-${quien}" transform="translate(${x} 0)">${[[-92, -58], [-70, -96], [-104, -24], [90, -62], [68, -92], [106, -26]]
    .map(([dx, dy], i) => `<path data-dx="${dx}" data-dy="${dy}" d="M${dx * 0.7} 4c5 7 6 13 0 14s-6-7 0-14Z" class="gota g${i}"/>`)
    .join('')}</g>`;

const tabla = (id, texto) =>
  `<g id="${id}" class="tabla"><g transform="translate(3 -24)"><path class="tabla-sombra" d="M549-11L600-22L653-11V25H549Z"/><path class="tabla-cara" d="M548-13L600-25L652-13V21H548Z"/><path class="tabla-filo" d="M548-13L600-25L652-13"/><text x="600" y="11">${texto}</text></g></g>`;

const vapor = (x, y, i) => `<path class="vapor v${i}" d="M${x} ${y}c-22-26 16-40 2-70s-26-34-4-66c-8 34 24 44 26 70s-24 40-6 66c-6 8-14 8-18 0Z"/>`;

const nieve = () => {
  const r = azar(5);
  return Array.from({ length: 26 }, (_, i) => `<circle class="copo c${i % 6}" cx="${n(r() * 1200)}" cy="${n(r() * 330)}" r="${n(1.4 + r() * 2)}"/>`).join('');
};

const avion = `<g class="avion"><g class="avion-forma"><path class="estela" d="M-26 1H-420M-22 6H-330"/><path class="avion-cuerpo" d="M58 0C54-7 42-9 30-9H-20L-38-25H-47L-39-4C-41 0-38 5-30 6H36C48 6 56 5 58 0Z"/><path class="avion-ala" d="M16 0L-14 24H-25L-9 0Z"/><path class="avion-luz" d="M38-5h7M24-4h.1M16-4h.1M8-4h.1M0-4h.1"/></g></g>`;

/** A layer of one of them. They move together because they share the place. */
const parte = (q, dentro, clase = 'de-cuerpo') => `<g class="mono mono-${q}"><g class="lugar ${clase}" data-q="${q}"><g class="salto">${dentro}</g></g></g>`;

const SUELO_D = 'M-300 344C-120 322 30 330 150 324S266 318 284 332C300 344 306 372 300 412S288 508 304 560S400 596 600 596S880 590 896 560S906 454 900 412S900 344 918 331S1010 322 1090 328S1330 322 1500 344V640H-300Z';
const tierra = `<path class="suelo" d="${SUELO_D}"/>
<path class="suelo-filo" d="M-300 344C-120 322 30 330 150 324S266 318 284 332M918 331C936 318 1010 322 1090 328S1330 322 1500 344"/>
<path class="suelo-hondo" d="M-300 420C-120 396 90 404 190 428S250 560 330 590S500 604 600 604S820 604 880 588S960 452 1020 426S1300 398 1500 420V640H-300Z"/>`;

/** The grey sky. The canvas with the colour goes over it. */
const lejos = () => `
<path class="fuji" d="M352 336C520 318 640 252 760 118Q774 104 790 108L806 102L824 108L842 101L862 107Q878 104 892 118C1012 252 1140 318 1320 336Z"/>
<path class="fuji-nieve" d="M760 118Q774 104 790 108L806 102L824 108L842 101L862 107Q878 104 892 118Q918 147 944 173L920 168L904 190L882 164L858 200L836 170L812 206L792 168L766 192L750 166L716 176Q738 145 760 118Z"/>
<path class="lomas" d="M-200 336C-60 268 60 256 190 290S420 326 560 314S860 292 1010 300S1230 270 1400 336V400H-200Z"/>`;

const svg = () => `
${avion}
<g class="nieve">${nieve()}</g>
${tinte(600, 300, `<path class="pozo" d="M262 326H938V600H262Z"/>
<path class="borde-atras" d="M262 336V320Q300 306 352 313T470 309T590 314T716 308T838 313Q890 312 938 316V350Q870 338 800 333T640 330T480 334T340 330T262 336Z"/><path class="suelo-filo" d="M296 314Q322 309 352 313T470 309T590 314T716 308T838 313"/>
<g class="vapores">${vapor(350, 322, 0)}${vapor(606, 300, 1)}${vapor(880, 322, 2)}<g class="vapor-abrazo">${vapor(500, 330, 3)}${vapor(700, 330, 4)}</g></g>
<path class="poste" d="M592 300Q600 295 608 300V566H592Z"/><path class="poste-luz" d="M592 300Q596 297 599 297V566H592Z"/><path class="poste-nudo" d="M591 352h18M591 446h18M591 530h18"/>
<g class="ola-atras"><path class="agua-fondo" d="${ola(5)}V300H${-PERIODO}Z"/></g>
`)}
${tierra}
<g class="tierra-color">${ANILLOS.map((_, i) => `<clipPath id="ola-${i}"><path/></clipPath><path class="anillo-${i}" clip-path="url(#ola-${i})" d="${SUELO_D}"/>`).join('')}<clipPath id="ola-color"><path/></clipPath><g class="tinte c" clip-path="url(#ola-color)">${tierra}</g></g>
<linearGradient id="funde" x2="0" y2="1"><stop class="funde-0" offset="0"/><stop class="funde-1" offset="0.74"/></linearGradient><path class="funde" fill="url(#funde)" d="M-900 556H2100V640H-900Z"/>
${piedra(361, 240, 356, 52, 34, true)}
${tinte(...ORIGEN, `${tabla('tabla-pasajes', 'pasajes')}${tabla('tabla-viaje', 'japón')}
<g class="monos">
${parte('a', '<g class="brazo-detras"></g>')}${parte('b', '<g class="brazo-detras"></g>')}
${parte('b', `<g class="cuerpo">${cuerpo('b')}</g>`)}${parte('a', `<g class="cuerpo">${cuerpo('a')}</g>`)}
${parte('b', '<g class="cuerpo"><g class="brazos"></g></g>')}${parte('a', '<g class="cuerpo"><g class="brazos"></g></g>')}
${parte('b', `<g class="mano-abraza">${manoAbraza.b}</g><g class="cuerpo">${encimaDelCuerpo('b')}</g>`)}${parte('a', `<g class="mano-abraza">${manoAbraza.a}</g><g class="cuerpo">${encimaDelCuerpo('a')}</g>`)}
${parte('b', cabezaDe('b'), 'de-cabeza')}${parte('a', cabezaDe('a'), 'de-cabeza')}
</g>`)}
<clipPath id="pozo-forma"><path d="M284 300H918C900 344 900 372 900 412S914 508 896 560S800 598 600 598S320 590 304 560S306 454 300 412S300 344 284 332Z"/></clipPath>
${tinte(...ORIGEN, `<g clip-path="url(#pozo-forma)"><g class="nivel">
<g class="ola-frente"><path class="agua" d="${ola(5, 6)}V300H${-PERIODO}Z"/><path class="agua-filo" d="${ola(5, 6)}"/></g>
<g class="va-a">${anillos(X.a, 82)}</g><g class="va-b">${anillos(X.b, 70)}</g>
<g class="ondas">${'<path d="M450 12A150 13 0 0 0 750 12"/>'.repeat(3)}</g>
<g class="agua-brillo"><path d="M560 44h34M604 44h10M690 78h44M350 70h30M470 96h26M820 40h22"/></g>
</g></g>`)}
${piedra(301, 322, 564, 62, 32)}${piedra(311, 884, 564, 60, 32)}${piedra(321, 296, 498, 40, 46)}${piedra(331, 908, 500, 40, 44)}
${piedra(341, 908, 430, 44, 40)}${piedra(351, 290, 430, 40, 40)}${piedra(371, 920, 362, 56, 38, true)}${piedra(381, 986, 342, 40, 24, true)}${piedra(391, 278, 384, 40, 27)}
${piedra(401, 398, 580, 50, 20)}${piedra(411, 492, 585, 48, 17)}${piedra(421, 588, 585, 54, 18)}${piedra(431, 690, 585, 50, 18)}${piedra(441, 794, 580, 54, 20)}
<g class="nivel">${gotas('a', X.a)}${gotas('b', X.b)}</g>`;

/** `el` is the scene, `fondo` the grey sky behind it, and `lienzos` where the colour is painted. `alFin`: the show ended. */
export function crearEscena({ el, fondo, lienzos, portada, alFin }) {
  el.innerHTML = svg();
  fondo.innerHTML = lejos();
  // on wide screens the pool moves over, to leave the sky for the number
  const ancho = matchMedia('(min-width: 1160px)');
  const encuadra = () => { for (const x of [el, fondo]) x.setAttribute('viewBox', `${ancho.matches ? -150 : 0} 0 1200 620`); };
  encuadra();
  ancho.addEventListener('change', encuadra);

  const quieto = matchMedia('(prefers-reduced-motion: reduce)');
  const timers = new Map();

  /** A class for a while. Asking again starts it over. */
  function estado(nombre, targets, clase, ms) {
    clearTimeout(timers.get(nombre + clase));
    for (const target of targets) target.classList.remove(clase);
    void el.getBoundingClientRect();
    for (const target of targets) target.classList.add(clase);
    timers.set(nombre + clase, setTimeout(() => targets.forEach((target) => target.classList.remove(clase)), ms));
  }
  const partes = { a: [...el.querySelectorAll('.mono-a')], b: [...el.querySelectorAll('.mono-b')] };
  const altura = (parte) => FONDO - (FONDO - LLENO) * Math.max(0, Math.min(1, parte));

  // now and then they blink, each at their own time
  (function parpadeo(q) {
    setTimeout(() => {
      if (!document.hidden) estado(q, partes[q], 'pestanea', 170);
      parpadeo(Math.random() < 0.5 ? 'a' : 'b');
    }, 1400 + Math.random() * 2600);
  })('a');

  /* ——— The hug ——— */

  const lugares = [...el.querySelectorAll('.lugar')];
  const pieza = (q, clase) => partes[q].map((x) => x.querySelector(clase)).find(Boolean);
  const frente = { a: pieza('a', '.brazos'), b: pieza('b', '.brazos') };
  const detras = { a: pieza('a', '.brazo-detras'), b: pieza('b', '.brazo-detras') };
  const manos = { a: pieza('a', '.mano-abraza'), b: pieza('b', '.mano-abraza') };
  const estelas = { a: el.querySelector('.va-a'), b: el.querySelector('.va-b') };
  let dibujado = null;

  /** Both of them at a moment of the hug: `p` 0 at rest, 1 together. `aire` is the shared breath. */
  function pose(p, aire = 0, risa = 0) {
    for (const lugar of lugares) {
      const { q } = lugar.dataset;
      const { dx, cuerpo: inclina, cabeza, corre, baja } = ABRAZO[q];
      const sube = -5 * Math.sin(Math.PI * Math.min(1, Math.max(0, p))) - 4.5 * Math.abs(Math.sin(risa + (q === 'a' ? 0 : 1)));
      let d = `translate(${n(X[q] + dx * p)} ${n(SUELO + sube)}) rotate(${(inclina * p).toFixed(2)}) scale(1 ${(1 + aire * 0.014).toFixed(4)})`;
      if (lugar.classList.contains('de-cabeza')) d += ` translate(${n(corre * p)} ${n(baja * p)}) rotate(${(cabeza * p).toFixed(2)} 0 ${CUELLO})`;
      lugar.setAttribute('transform', d);
    }
    if (dibujado !== null && Math.abs(p - dibujado) < 0.0015) return;
    dibujado = p;
    for (const q of ['a', 'b']) {
      // the inner arm goes behind the other's back once it is stretched out, before they touch
      const pasa = p > 0.42;
      const dentro = brazoEn(q, 'dentro', p, pasa && p > 0.6);
      frente[q].innerHTML = (pasa ? '' : dentro) + brazoEn(q, 'fuera', p);
      detras[q].innerHTML = pasa ? dentro : '';
      const agarra = Math.min(1, Math.max(0, (p - 0.76) / 0.2));
      manos[q].setAttribute('opacity', agarra ? 1 : 0);
      const [x, y] = q === 'a' ? [-98, -58] : [96, -140];
      manos[q].setAttribute('transform', `translate(${x} ${y}) scale(${agarra.toFixed(2)}) translate(${-x} ${-y})`);
      estelas[q].setAttribute('transform', `translate(${n(ABRAZO[q].dx * p)} 0)`);
    }
  }
  pose(0);

  let hasta = 0;                       // until when they stay together
  let p = 0;
  let v = 0;
  let cuadro = 0;
  let antes = 0;

  function mueve(ahora) {
    // a spring, so more savings on the way in or out never make it jump
    const dt = Math.min(0.032, (ahora - antes) / 1000);
    antes = ahora;
    const meta = ahora < hasta ? 1 : 0;
    const fuerza = meta ? 6.2 : 5;
    v += (fuerza * fuerza * (meta - p) - 2 * 0.8 * fuerza * v) * dt;
    p += v * dt;
    if (!meta && p < 0.004 && Math.abs(v) < 0.02) {
      p = v = cuadro = 0;
      pose(0);
      return;
    }
    el.classList.toggle('abrazo', p > (meta ? 0.45 : 0.6));
    if (!meta) el.classList.remove('abrazando');
    // in the big show they laugh with the whole body, in fits
    const risa = color.jugando && p > 0.9 && Math.sin(ahora / 900) > -0.2 ? ahora / 105 : 0;
    pose(p, Math.sin(ahora / 620) * Math.min(1, Math.max(0, p)), risa);
    cuadro = requestAnimationFrame(mueve);
  }

  /** Without motion: the picture fades from one pose to the other. */
  function funde(junta) {
    const foto = el.querySelector('.monos').cloneNode(true);
    for (const x of foto.querySelectorAll('[id]')) x.removeAttribute('id');
    el.querySelector('.monos').after(foto);
    el.classList.toggle('abrazo', junta);
    pose(junta ? 1 : 0);
    foto.animate([{ opacity: 1 }, { opacity: 0 }], 450).finished.finally(() => foto.remove());
  }

  function abraza(ms = 3100) {
    const ahora = performance.now();
    const ya = ahora < hasta;
    hasta = Math.max(hasta, ahora + ms);
    for (const x of [...partes.a, ...partes.b]) x.classList.remove('feliz');
    if (quieto.matches) {
      if (!ya) funde(true);
      clearTimeout(timers.get('suelta'));
      if (hasta < Infinity) timers.set('suelta', setTimeout(() => funde(false), hasta - ahora));
      return;
    }
    el.classList.add('abrazando');
    if (cuadro) return;
    antes = ahora;
    cuadro = requestAnimationFrame(mueve);
  }

  function suelta() {
    if (hasta !== Infinity) return;
    hasta = performance.now();
    if (quieto.matches) funde(false);
  }

  /* ——— The day the goal is reached ——— */

  const tintes = [...el.querySelectorAll('.tinte[data-d]')].map((x) => ({ x, d: Number(x.dataset.d) }));
  const olas = ANILLOS.map((_, i) => el.querySelector(`#ola-${i} path`));
  const ola = el.querySelector('#ola-color path');
  const tierra = el.querySelector('.tierra-color');
  let real = null;                     // the water as it is, while the show has it full

  const texto = () => [...portada.querySelectorAll('h1, .grande, .bajada, #rapido-nota, #para-ahora')].flatMap((x) => {
    const range = document.createRange();
    range.selectNodeContents(x);
    return [...range.getClientRects()];
  });
  // the browser's own bar follows the sky
  const barra = document.querySelector('meta[name=theme-color]');
  const color = crearColor({
    portada, escena: el, atras: lienzos[0], delante: lienzos[1], textos: texto,
    al: {
      empieza() {
        el.classList.add('hito-viaje');
        nivel({ ...real, parte: 1 });
        abraza(Infinity);
      },
      alcance(radio, todo) {
        for (const { x, d } of tintes) x.classList.toggle('c', radio > d + 8);
        tierra.classList.toggle('visible', radio > 0);
        tierra.classList.toggle('todo', todo);
        portada.classList.toggle('con-tinta', radio > 0);
        portada.classList.toggle('de-color', todo || radio > 420);
        if (barra) barra.content = getComputedStyle(document.documentElement).getPropertyValue(todo ? '--c-cielo' : '--depth-1').trim();
        el.classList.toggle('en-color', todo || radio > 300);
        if (todo || !radio) return;
        olas.forEach((x, i) => x.setAttribute('d', borde(anchoDe(i, radio))));
        ola.setAttribute('d', borde(radio));
      },
      suelta,
      fin() {
        alFin();
        el.classList.remove('hito-viaje');
        nivel(real);
      },
      gris() {
        suelta();
        el.classList.remove('hito-viaje');
        nivel(real);
      },
    },
  });

  function nivel({ parte, pasajes, conPasajes, conViaje }) {
    const y = altura(parte);
    el.style.setProperty('--agua', `${y}px`);
    el.style.setProperty('--mojado', `${y - SUELO}px`);
    const marca = Math.max(altura(pasajes), altura(1) + 50);
    el.querySelector('#tabla-pasajes').setAttribute('transform', `translate(0 ${n(marca)})`);
    el.querySelector('#tabla-viaje').setAttribute('transform', `translate(0 ${altura(1)})`);
    el.classList.toggle('con-pasajes', conPasajes);
    el.classList.toggle('con-viaje', conViaje);
  }

  return {
    abraza,
    /** `empieza`, `pon`, `vuelve` or `corta`: see festejo.js. */
    color: (accion) => color[accion](),
    get jugando() { return color.jugando; },
    /** `parte` and `pasajes` go from 0 to 1 of the whole goal. */
    pinta(como) {
      real = como;
      nivel(color.jugando ? { ...real, parte: 1 } : real);
    },
    /** Hello from one of them. */
    festeja(quien, ms = 2600) {
      if (cuadro) return;
      estado(quien, partes[quien], 'feliz', ms);
      if (!quieto.matches) estado(`gotas-${quien}`, [el.querySelector(`#gotas-${quien}`)], 'salpica', 1100);
    },
    /** The tickets, with a longer hug and the plane. Also used to peek at them before they happen. */
    pasajes(ms = 7000) {
      estado('escena', [el], 'hito-pasajes', ms);
      abraza(ms - 1300);
    },
  };
}
