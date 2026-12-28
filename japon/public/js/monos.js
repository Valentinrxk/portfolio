// The two of them. Origin: where they sit, at the centre; y goes up as negative.
// Each comes in layers (body, arms, wet fur, head) so they can hug with every part in its place.
import { azar, brazo, manto, melena } from './pelaje.js';

const TAU = Math.PI * 2;
const gauss = (a, centro, ancho) => {
  let d = Math.abs(a - centro) % TAU;
  if (d > Math.PI) d = TAU - d;
  return Math.exp(-(d * d) / (2 * ancho * ancho));
};
const ambos = (a, centro, ancho) => gauss(a, centro, ancho) + gauss(a, Math.PI - centro, ancho);

// radius of the bare face and of the fur by angle (0 right, π/2 down)
const cara = (k) => (a) => (50 + ambos(a, -0.75, 0.42) * 7 - gauss(a, -Math.PI / 2, 0.3) * 13 + gauss(a, Math.PI / 2, 0.5) * 11 - ambos(a, 0.55, 0.3) * 3) * k;
const pelo = (ancho, copete) => (a) => 84 + ambos(a, 0.45, 0.42) * 15 * ancho + gauss(a, Math.PI / 2, 0.5) * 4 + gauss(a, -Math.PI / 2, 0.55) * copete;

const CARA = 'M0-33C-9-46-29-54-44-44C-60-33-59-9-49 6C-43 16-42 27-38 38C-32 54-17 62 0 62S32 54 38 38C42 27 43 16 49 6C59-9 60-33 44-44C29-54 9-46 0-33Z';

function rostro({ pestanas }) {
  const ojo = (s) =>
    `<g class="ojo"><ellipse cx="${s * 22}" cy="-5" rx="6.2" ry="7" class="tinta"/>` +
    (pestanas ? `<path class="trazo fino" d="M${s * 26} -10q${s * 4}-1.500 ${s * 6}-4.500M${s * 28} -6q${s * 4} 0 ${s * 6.5}-2"/>` : '') +
    '</g>' +
    `<path class="ojo-feliz trazo" d="M${s * 22 - 9} -2q9-10 18 0"/>`;
  return `
<path class="piel" d="${CARA}"/>
<path class="piel-sombra" d="M44-44C60-33 59-9 49 6C43 16 42 27 38 38C32 54 17 62 0 62C-10 62-20 59-27 53C-8 58 14 54 23 38C28 28 28 16 35 4C44-10 47-28 44-44Z"/>
<path class="piel-luz" d="M-41-38C-51-30-52-14-46-3C-44-18-38-28-26-34C-20-37-13-37-8-33C-17-43-31-46-41-38Z"/>
<path class="hocico" d="M0 9C14 9 27 18 29 31C31 46 16 55 0 55S-31 46-29 31C-27 18-14 9 0 9Z"/>
<path class="trazo tenue" d="M-35-19q11-8 23-2M35-19q-11-8-23-2M-7 3q-2 5-6 8M7 3q2 5 6 8"/>
<path class="tinta" d="M-9 17q4-2 7 3q-2 3-5 1.500q-3-1.500-2-4.500ZM9 17q-4-2-7 3q2 3 5 1.500q3-1.500 2-4.500Z"/>
<path class="boca trazo" d="M-15 32Q-8 42 0 38Q8 42 15 32"/>
<path class="boca-feliz tinta" d="M-15 32Q0 38 15 32Q13 49 0 49T-15 32Z"/>
${ojo(-1)}${ojo(1)}`;
}

const oreja = (x, s) =>
  `<g transform="translate(${x} -8) scale(${s} 1)"><path class="piel" d="M2-19C16-22 23-10 20 3C18 14 8 19 0 15Z"/><path class="piel-sombra" d="M4-10C12-12 16-5 14 2C12 9 7 11 3 9C8 4 9-3 4-10Z"/></g>`;

/** Hand seen from the back, fingers down. */
const mano = (x, y, giro, s = 1) =>
  `<g transform="translate(${x} ${y}) rotate(${giro}) scale(${s})">
<path class="dedo-borde" d="M-11 2L-14 19M-4 4L-5 25M4 4L4 25M11 2L13 20"/><path class="palma-borde" d="M-15-8Q0-16 15-8Q17 6 10 10H-10Q-17 6-15-8Z"/>
<path class="dedo" d="M-11 2L-14 19M-4 4L-5 25M4 4L4 25M11 2L13 20"/><path class="mano-piel" d="M-15-8Q0-16 15-8Q17 6 10 10H-10Q-17 6-15-8Z"/></g>`;

const pie = (x, s) =>
  `<g transform="translate(${x} -8) scale(${s} 1)"><path class="palma-borde" d="M-20-8Q0-20 20-8Q28 8 0 8T-20-8Z"/><path class="mano-piel" d="M-20-8Q0-20 20-8Q28 8 0 8T-20-8Z"/><path class="trazo tenue" d="M-10 6v-7M-2 7v-8M6 7v-8M14 5v-6"/></g>`;

const rodilla = (seed, x, claro) =>
  manto({ seed, cx: x, arriba: -74, abajo: -20, medio: (t) => 16 + Math.sin(Math.min(1, t * 1.15) * Math.PI * 0.62) * 26, filas: 7, largo: 20, claro, pecho: 0.12, abre: 0.7 });

const vincha = `
<g class="vincha">
<g class="cola"><path class="rojo-sombra" d="M-76-40C-94-44-104-34-122-38C-118-30-120-24-126-18C-108-14-92-24-75-31Z"/></g>
<g class="cola cola-2"><path class="rojo" d="M-77-34C-92-26-94-10-108-2C-101 2-99 8-100 16C-84 10-76-10-71-28Z"/><path class="rojo-sombra" d="M-77-34C-88-22-88-8-100 4C-86-4-78-16-73-29Z"/></g>
<path class="rojo" d="M-80-38C-60-64-30-72 0-72S60-64 80-38L77-23C56-47 28-55 0-55S-56-47-77-23Z"/>
<path class="rojo-sombra" d="M80-38L77-23C56-47 28-55 0-55S-56-47-77-23L-78-28C-56-51-28-60 0-60C34-60 58-52 72-34C70-42 62-52 54-57C66-52 74-46 80-38Z"/>
<path class="rojo" d="M-88-42Q-78-50-69-42Q-64-31-71-24Q-82-20-89-28Q-93-36-88-42Z"/><path class="trazo-rojo" d="M-86-37q7 2 13-3M-84-28q5-4 11-3"/>
</g>`;

const petalo = (r) =>
  `<g transform="rotate(${r})"><path class="azul" d="M0-3C-13-9-15-25-5-29Q-1-30 0-26Q1-30 5-29C15-25 13-9 0-3Z"/><path class="azul-sombra" d="M0-3C13-9 15-25 5-29C8-20 6-10 0-3Z"/><path class="trazo-azul" d="M0-8V-19"/></g>`;
const flor = `
<g class="flor" transform="translate(66 -46) rotate(12)">
<path class="hoja-flor" d="M8 12C22 14 34 24 34 38C20 38 8 28 4 16Z"/><path class="hoja-sombra" d="M8 12C18 20 28 28 34 38C20 38 8 28 4 16Z"/>
${[0, 72, 144, 216, 288].map(petalo).join('')}<circle class="polen" r="5.500"/><path class="trazo-polen" d="M-2-1.500h.1M2-1h.1M0 2h.1"/></g>`;

/** Short strands that come in over the edge of the face, so it does not look cut out. */
function flequillo(seed, radio, claro) {
  return melena({ seed, cx: 0, cy: 0, desde: (a) => radio(a) - 1, hasta: (a) => radio(a) + 21, anillos: 2, largo: 17, ancho: 6.5, claro, caida: 0.1 });
}

function cabeza({ seed, ancho, copete, claro, k, extra, encima = '', pestanas }) {
  const borde = cara(k);
  return `
${melena({ seed, cx: 0, cy: 0, desde: (a) => borde(a) + 12, hasta: pelo(ancho, copete), claro, base: 1 })}
${oreja(76 * ancho ** 0.5, 1)}${oreja(-76 * ancho ** 0.5, -1)}
${melena({ seed: seed + 1, cx: 0, cy: 0, desde: (a) => borde(a) + 4, hasta: (a) => borde(a) + 34, anillos: 4, largo: 20, claro: claro + 0.05 })}
<g transform="scale(${k})">${rostro({ pestanas })}</g>
${flequillo(seed + 2, borde, claro + 0.12)}
${extra}
${encima}`;
}

const torso = (w) => (t) => (40 + Math.sin(Math.min(1, t * 1.05) * Math.PI * 0.56) * 48) * w;

/** Wet fur: a darker band with points, that follows the water up. */
function mojado(id, w) {
  const medio = torso(w);
  const alto = (t) => -188 + t * 216;
  const lado = (s) => Array.from({ length: 13 }, (_, i) => `${s * (medio(i / 12) + 4 + i)} ${alto(i / 12)}`);
  let puntas = 'M-130 200V0';
  const r = azar(w * 1000);
  for (let x = -130; x < 130; x += 13) puntas += `Q${x + 5} ${-3 - r() * 4} ${x + 6.5} ${-13 - r() * 13}Q${x + 8} ${-3 - r() * 4} ${x + 13} 0`;
  return `<clipPath id="${id}-piel"><path d="M${[...lado(1), ...lado(-1).reverse()].join('L')}Z"/></clipPath>
<g clip-path="url(#${id}-piel)"><g class="mojado"><path d="${puntas}V200Z"/></g></g>`;
}

const FIGURA = {
  // broad and settled, one arm over the stones
  a: {
    id: 'mono-a', seed: 11, w: 1, claro: 0, ancho: 1.05, copete: 9, k: 1, pestanas: false, extra: vincha, giro: 3, altura: -248,
    encima: melena({ seed: 41, cx: 0, cy: 0, desde: () => 74, hasta: () => 100, anillos: 3, claro: -0.02, arco: [-0.62, -0.05] }),
  },
  // finer, lighter, head tilted
  b: { id: 'mono-b', seed: 73, w: 0.84, claro: 0.09, ancho: 0.82, copete: 3, k: 0.94, pestanas: true, extra: flor, encima: '', giro: -7, altura: -232 },
};

export function cuerpo(q) {
  const { seed, w, claro } = FIGURA[q];
  return `
${manto({ seed, cx: 0, arriba: -188, abajo: -14, medio: torso(w), filas: 17, claro })}
${rodilla(seed + 5, -46 * w, claro)}${rodilla(seed + 6, 46 * w, claro - 0.05)}
${pie(-44 * w, 1)}${pie(44 * w, -1)}`;
}

/** What goes over the arms: the wet fur and the shadow of the head. */
export function encimaDelCuerpo(q) {
  const { id, w } = FIGURA[q];
  return `${mojado(id, w)}
<path class="bajo-cabeza" d="M${-66 * w}-172Q0-128 ${66 * w}-172Q${40 * w}-206 0-206T${-66 * w}-172Z"/>`;
}

export function cabezaDe(q) {
  const { id, seed, altura, giro, ...resto } = FIGURA[q];
  return `<g class="cabeza" id="${id}-cabeza" transform="translate(0 ${altura}) rotate(${giro})"><g class="cabeza-mueve">${cabeza({ ...resto, seed: seed + 10 })}</g></g>`;
}

/*
 * The arms go from rest to the hug through a point on the way: [rest, way, hug].
 * Each one: shoulder, elbow, forearm and wrist, and then the hand: x, y, turn.
 * `fuera` is the arm away from the other, that comes across the front;
 * `dentro` is the one next to the other, that goes behind their back.
 */
const BRAZOS = {
  a: {
    fuera: { seed: 31, grosor: [50, 27], claro: 0.05, mano: 0.95, poses: [
      [-46, -160, -92, -168, -120, -200, -146, -208, -152, -205, 56],
      [-48, -158, -112, -140, -104, -92, -58, -90, -64, -84, 10],
      [-50, -156, -96, -112, -20, -84, 58, -124, 68, -129, -108],
    ] },
    dentro: { seed: 32, grosor: [48, 26], claro: -0.03, mano: 0.92, poses: [
      [58, -162, 98, -128, 88, -86, 48, -84, 40, -80, 72],
      [58, -160, 104, -132, 128, -122, 146, -132, 156, -132, -86],
      [54, -158, 110, -168, 190, -172, 218, -146, 226, -138, 0],
    ] },
  },
  b: {
    fuera: { seed: 91, grosor: [40, 21], claro: 0.02, mano: 0.76, poses: [
      [46, -154, 84, -120, 66, -88, 20, -104, 6, -108, 100],
      [46, -152, 92, -108, 60, -66, -14, -92, -28, -94, 98],
      [44, -148, 88, -96, 14, -50, -62, -80, -76, -83, 100],
    ] },
    dentro: { seed: 92, grosor: [40, 21], claro: 0.12, mano: 0.76, poses: [
      [-46, -154, -84, -118, -62, -88, -18, -106, -8, -112, -106],
      [-46, -152, -92, -120, -110, -108, -124, -112, -136, -114, 88],
      [-46, -150, -110, -130, -190, -110, -222, -76, -230, -70, 0],
    ] },
  },
};

/** One arm at a moment of the hug, `p` from 0 (rest) to 1. `tapado`: its hand is out of sight. */
export function brazoEn(q, cual, p, tapado = false) {
  const { seed, grosor, claro, mano: talla, poses: [r, m, h] } = BRAZOS[q][cual];
  const v = r.map((x, i) => (1 - p) ** 2 * x + 2 * p * (1 - p) * m[i] + p * p * h[i]);
  const puntos = [0, 2, 4, 6].map((i) => [v[i], v[i + 1]]);
  return (tapado ? '' : mano(v[8], v[9], v[10], talla)) + brazo({ seed, puntos, grosor, claro });
}

/** The hand that comes from behind and holds on to the other. In the coordinates of the one being hugged. */
export const manoAbraza = { a: mano(-84, -64, -66, 0.76), b: mano(80, -132, 62, 0.92) };
