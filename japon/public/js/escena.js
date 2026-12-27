// The onsen: a pit cut open in the snow. The water level is the savings.
import { monoA, monoB } from './monos.js';
import { azar } from './pelaje.js';

const FONDO = 548;            // water at zero
const LLENO = 388;            // water at the goal, up to the shoulders
const SUELO = 556;            // where they sit
const X = { a: 452, b: 748 };
const PERIODO = 120;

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

/** A stone: shadow, body and the side the light touches, with snow on some. */
function piedra(seed, x, y, rx, ry, nieve = false) {
  const id = `p${seed}`;
  return (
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
  `<g id="${id}" class="tabla"><path class="tabla-sombra" d="M549-11L600-22L653-11V25H549Z"/><path class="tabla-cara" d="M548-13L600-25L652-13V21H548Z"/><path class="tabla-filo" d="M548-13L600-25L652-13"/><text x="600" y="11">${texto}</text></g>`;

const vapor = (x, y, i) => `<path class="vapor v${i}" d="M${x} ${y}c-22-26 16-40 2-70s-26-34-4-66c-8 34 24 44 26 70s-24 40-6 66c-6 8-14 8-18 0Z"/>`;

const nieve = () => {
  const r = azar(5);
  return Array.from({ length: 26 }, (_, i) => `<circle class="copo c${i % 6}" cx="${n(r() * 1200)}" cy="${n(r() * 330)}" r="${n(1.4 + r() * 2)}"/>`).join('');
};

const petalos = () => {
  const r = azar(9);
  return Array.from({ length: 30 }, (_, i) => `<path class="petalo c${i % 6}" d="M${n(120 + r() * 960)} ${n(-40 - r() * 260)}q9-7 12 2q-2 10-12 11q-6-6 0-13Z"/>`).join('');
};

const avion = `<g class="avion"><g class="avion-forma"><path class="estela" d="M-26 1H-420M-22 6H-330"/><path class="avion-cuerpo" d="M58 0C54-7 42-9 30-9H-20L-38-25H-47L-39-4C-41 0-38 5-30 6H36C48 6 56 5 58 0Z"/><path class="avion-ala" d="M16 0L-14 24H-25L-9 0Z"/><path class="avion-luz" d="M38-5h7M24-4h.1M16-4h.1M8-4h.1M0-4h.1"/></g></g>`;

const svg = () => `
<g class="cielo">
<circle class="sol" cx="826" cy="172" r="104"/>
<path class="fuji" d="M352 336C520 318 640 252 760 118Q774 104 790 108L806 102L824 108L842 101L862 107Q878 104 892 118C1012 252 1140 318 1320 336Z"/>
<path class="fuji-nieve" d="M760 118Q774 104 790 108L806 102L824 108L842 101L862 107Q878 104 892 118Q918 147 944 173L920 168L904 190L882 164L858 200L836 170L812 206L792 168L766 192L750 166L716 176Q738 145 760 118Z"/>
<path class="lomas" d="M-200 336C-60 268 60 256 190 290S420 326 560 314S860 292 1010 300S1230 270 1400 336V400H-200Z"/>
${avion}
<g class="nieve">${nieve()}</g>
</g>
<path class="pozo" d="M262 326H938V600H262Z"/>
<path class="borde-atras" d="M262 336V320Q300 306 352 313T470 309T590 314T716 308T838 313Q890 312 938 316V350Q870 338 800 333T640 330T480 334T340 330T262 336Z"/><path class="suelo-filo" d="M296 314Q322 309 352 313T470 309T590 314T716 308T838 313"/>
<g class="vapores">${vapor(350, 322, 0)}${vapor(606, 300, 1)}${vapor(880, 322, 2)}</g>
<path class="poste" d="M592 300Q600 295 608 300V566H592Z"/><path class="poste-luz" d="M592 300Q596 297 599 297V566H592Z"/><path class="poste-nudo" d="M591 352h18M591 446h18M591 530h18"/>
<g class="ola-atras"><path class="agua-fondo" d="${ola(5)}V300H${-PERIODO}Z"/></g>
<path class="suelo" d="M-300 344C-120 322 30 330 150 324S266 318 284 332C300 344 306 372 300 412S288 508 304 560S400 596 600 596S880 590 896 560S906 454 900 412S900 344 918 331S1010 322 1090 328S1330 322 1500 344V640H-300Z"/>
<path class="suelo-filo" d="M-300 344C-120 322 30 330 150 324S266 318 284 332M918 331C936 318 1010 322 1090 328S1330 322 1500 344"/>
<path class="suelo-hondo" d="M-300 420C-120 396 90 404 190 428S250 560 330 590S500 604 600 604S820 604 880 588S960 452 1020 426S1300 398 1500 420V640H-300Z"/>
${piedra(361, 240, 356, 52, 34, true)}
<g transform="translate(${X.b} ${SUELO})">${monoB()}</g>
<g transform="translate(${X.a} ${SUELO})">${monoA()}</g>
<clipPath id="pozo-forma"><path d="M284 300H918C900 344 900 372 900 412S914 508 896 560S800 598 600 598S320 590 304 560S306 454 300 412S300 344 284 332Z"/></clipPath>
<g clip-path="url(#pozo-forma)"><g class="nivel">
<g class="ola-frente"><path class="agua" d="${ola(5, 6)}V300H${-PERIODO}Z"/><path class="agua-filo" d="${ola(5, 6)}"/></g>
${anillos(X.a, 82)}${anillos(X.b, 70)}
<g class="agua-brillo"><path d="M560 44h34M604 44h10M690 78h44M350 70h30M470 96h26M820 40h22"/></g>
</g></g>
${piedra(301, 322, 564, 62, 32)}${piedra(311, 884, 564, 60, 32)}${piedra(321, 296, 498, 40, 46)}${piedra(331, 908, 500, 40, 44)}
${piedra(341, 908, 430, 44, 40)}${piedra(351, 290, 430, 40, 40)}${piedra(371, 920, 362, 56, 38, true)}${piedra(381, 986, 342, 40, 24, true)}${piedra(391, 278, 384, 40, 27)}
${piedra(401, 398, 580, 50, 20)}${piedra(411, 492, 585, 48, 17)}${piedra(421, 588, 585, 54, 18)}${piedra(431, 690, 585, 50, 18)}${piedra(441, 794, 580, 54, 20)}
<g class="nivel">${gotas('a', X.a)}${gotas('b', X.b)}</g>
${tabla('tabla-pasajes', 'pasajes')}${tabla('tabla-viaje', 'japón')}
<g class="petalos">${petalos()}</g>`;

export function crearEscena(el) {
  el.innerHTML = svg();
  // on wide screens the pool moves over, to leave the sky for the number
  const ancho = matchMedia('(min-width: 1000px)');
  const encuadra = () => el.setAttribute('viewBox', `${ancho.matches ? -80 : 0} 0 1200 620`);
  encuadra();
  ancho.addEventListener('change', encuadra);

  const quieto = matchMedia('(prefers-reduced-motion: reduce)');
  const timers = new Map();

  /** A class for a while. Asking again starts it over. */
  function estado(target, clase, ms) {
    clearTimeout(timers.get(target.id + clase));
    target.classList.remove(clase);
    void target.getBoundingClientRect();
    target.classList.add(clase);
    timers.set(target.id + clase, setTimeout(() => target.classList.remove(clase), ms));
  }
  const mono = (q) => el.querySelector(`#mono-${q}`);
  const altura = (parte) => FONDO - (FONDO - LLENO) * Math.max(0, Math.min(1, parte));

  // now and then they blink, each at their own time
  (function parpadeo(q) {
    setTimeout(() => {
      if (!document.hidden) estado(mono(q), 'pestanea', 170);
      parpadeo(Math.random() < 0.5 ? 'a' : 'b');
    }, 1400 + Math.random() * 2600);
  })('a');

  return {
    /** `parte` and `pasajes` go from 0 to 1 of the whole goal. */
    pinta({ parte, pasajes, conPasajes, conViaje }) {
      const y = altura(parte);
      el.style.setProperty('--agua', `${y}px`);
      el.style.setProperty('--mojado', `${y - SUELO}px`);
      const marca = Math.max(altura(pasajes), altura(1) + 50);
      el.querySelector('#tabla-pasajes').setAttribute('transform', `translate(0 ${n(marca)})`);
      el.querySelector('#tabla-viaje').setAttribute('transform', `translate(0 ${altura(1)})`);
      el.classList.toggle('con-pasajes', conPasajes);
      el.classList.toggle('con-viaje', conViaje);
    },
    /** Someone put money in: their monkey is happy about it. */
    festeja(quien, ms = 2600) {
      estado(mono(quien), 'feliz', ms);
      if (!quieto.matches) estado(el.querySelector(`#gotas-${quien}`), 'salpica', 1100);
    },
    /** The two milestones. Also used to peek at them before they happen. */
    hito(cual, ms = 7000) {
      estado(el, `hito-${cual}`, ms);
      this.festeja('a', ms - 800);
      setTimeout(() => this.festeja('b', ms - 1100), 220);
    },
  };
}
