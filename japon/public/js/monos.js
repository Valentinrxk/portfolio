// The two of them, and whoever joins. Origin: where they sit, at the centre; y goes up as negative.
// Each comes in layers (body, arms, wet fur, head) so they can hug with every part in its place.
import { llevaPuesto } from './monedas.js';
import { azar, brazo, manto, melena } from './pelaje.js';
import { PRENDAS_DIBUJO, mangaEn, torso } from './prendas.js';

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

function rostro({ ojos, puesto = '' }) {
  const abierto = (s) => (ojos === 'dormilones'
    ? `<path class="tinta" d="M${s * 22 - 6.8} -4.500Q${s * 22} -11 ${s * 22 + 6.8} -4.500Q${s * 22 + 6} 4 ${s * 22} 4T${s * 22 - 6.8} -4.500Z"/><path class="trazo fino" d="M${s * 22 - 10} -2.500Q${s * 22 - 5} -8.500 ${s * 22} -8.500T${s * 22 + 10} -2.500"/>`
    : `<ellipse cx="${s * 22}" cy="-5" rx="6.2" ry="7" class="tinta"/>`);
  const ojo = (s) =>
    `<g class="ojo">${abierto(s)}` +
    (ojos === 'pestanas' ? `<path class="trazo fino" d="M${s * 26} -10q${s * 4}-1.500 ${s * 6}-4.500M${s * 28} -6q${s * 4} 0 ${s * 6.5}-2"/>` : '') +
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
${ojo(-1)}${ojo(1)}${puesto}`;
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

/** Over a wig the headband goes on until the edge of the hair: there is no fur to go under. */
const VINCHA_FIN = '<path class="rojo" d="M78-38C88-30 95-21 100-10L92 1C88-9 83-16 75-24Z"/><path class="rojo-sombra" d="M75-28C83-20 90-10 95-4L92 1C88-9 83-16 75-24Z"/>';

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

function cabeza({ seed, ancho, copete, claro, k, extra, encima = '', ojos, detras = '', puesto }) {
  const borde = cara(k);
  return `${detras}
${melena({ seed, cx: 0, cy: 0, desde: (a) => borde(a) + 12, hasta: pelo(ancho, copete), claro, base: 1 })}
${oreja(76 * ancho ** 0.5, 1)}${oreja(-76 * ancho ** 0.5, -1)}
${melena({ seed: seed + 1, cx: 0, cy: 0, desde: (a) => borde(a) + 4, hasta: (a) => borde(a) + 34, anillos: 4, largo: 20, claro: claro + 0.05 })}
<g transform="scale(${k})">${rostro({ ojos, puesto })}</g>
${flequillo(seed + 2, borde, claro + 0.12)}
${extra}
${encima}`;
}

/** Wet fur: a darker band with points, that follows the water up. `corto`: it ends at the feet, with nothing in front of them. */
function mojado(id, w, corto, aire = 0) {
  const medio = (t) => torso(w)(t) + aire;
  const alto = (t) => -188 + t * (corto ? 180 : 216);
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
    id: 'mono-a', seed: 11, w: 1, claro: 0, ancho: 1.05, copete: 9, k: 1, ojos: 'simples', extra: vincha, giro: 3, altura: -248,
    encima: melena({ seed: 41, cx: 0, cy: 0, desde: () => 74, hasta: () => 100, anillos: 3, claro: -0.02, arco: [-0.62, -0.05] }),
  },
  // finer, lighter, head tilted
  b: { id: 'mono-b', seed: 73, w: 0.84, claro: 0.09, ancho: 0.82, copete: 3, k: 0.94, ojos: 'pestanas', extra: flor, encima: '', giro: -7, altura: -232 },
};

/** One of the owners by name, or the figure of a newcomer. */
const figura = (q) => FIGURA[q] ?? q;

export function cuerpo(q) {
  const { seed, w, claro, ropa } = figura(q);
  return `${ropa?.detras ?? ''}
${manto({ seed, cx: 0, arriba: -188, abajo: -14, medio: torso(w), filas: 17, claro })}${ropa?.torso ?? ''}
${rodilla(seed + 5, -46 * w, claro)}${rodilla(seed + 6, 46 * w, claro - 0.05)}${ropa?.falda ?? ''}
${pie(-44 * w, 1)}${pie(44 * w, -1)}`;
}

/** What goes over the arms: the wet fur and the shadow of the head. */
export function encimaDelCuerpo(q, corto = false) {
  const { id, w, ropa } = figura(q);
  return `${mojado(id, w, corto, ropa ? 9 : 0)}
<path class="bajo-cabeza" d="M${-66 * w}-172Q0-128 ${66 * w}-172Q${40 * w}-206 0-206T${-66 * w}-172Z"/>`;
}

export function cabezaDe(q) {
  const { id, seed, altura, giro, clase = '', ropa: _, ...resto } = figura(q);
  return `<g class="cabeza${clase && ` ${clase}`}" id="${id}-cabeza" transform="translate(0 ${altura}) rotate(${giro})"><g class="cabeza-mueve">${cabeza({ ...resto, seed: seed + 10 })}</g></g>`;
}

/** The long hair of a wig, that goes behind every head: '' for whoever has none. */
export function pelucaDetras(q) {
  const { id, altura, giro, ropa } = figura(q);
  return ropa?.pelo ? `<g id="${id}-atras" transform="translate(0 ${altura}) rotate(${giro})"><g class="cabeza-mueve">${ropa.pelo}</g></g>` : '';
}
/** What floats beside them, to be put at the water line. */
export const loQueFlota = (q) => figura(q).ropa?.flota ?? '';

/* ——— Who joins: what they chose, on a figure between the two of them ——— */

const vuelta = (n, dentro) => Array.from({ length: n }, (_, i) => `<g transform="rotate(${(360 / n) * i})">${dentro}</g>`).join('');

/** What each one can wear. `detras` goes under the chin, `puesto` on the face, and `extra` over the fur. */
const ROPA = {
  bufanda: { detras: `
<path class="tela-sombra" d="M-60 112L-24 124L-30 187L-66 180Z"/><path class="tela" d="M-60 112L-29 122L-37 184L-66 180Z"/>
<path class="tela-filo" d="M-64 181l-2 11M-56 183l-2 11M-47 184l-1 11M-38 186l-1 11"/><path class="tela-raya" d="M-62 146L-28 153M-64 162L-29 169"/>
<path class="tela" d="M-62 40C-56 84-38 96 0 96S56 84 62 40C76 50 88 66 86 82C80 118 42 133 0 133S-80 118-86 82C-88 66-76 50-62 40Z"/>
<path class="tela-sombra" d="M66 43C78 52 88 66 86 82C80 118 42 133 0 133C-30 133-60 125-77 104C-40 122 20 122 46 106C64 95 70 70 66 43Z"/>
<path class="tela-raya" d="M-44 98L-52 121M-14 106L-17 132M18 106L22 132M46 96L56 117M-66 80L-79 96M66 80L79 96"/>` },
  panuelo: { detras: `
<path class="tela" d="M-60 44C-56 84-36 96 0 96S56 84 60 44C74 52 84 64 83 74C78 100 54 114 34 120L6 157Q0 163-6 157L-34 120C-54 114-78 100-83 74C-84 64-74 52-60 44Z"/>
<path class="tela-sombra" d="M64 47C76 54 84 64 83 74C78 100 54 114 34 120L6 157Q0 163-6 157L-9 153C8 138 18 124 24 112C50 104 68 84 64 47Z"/>
<path class="tela-raya" d="M-34 120Q0 128 34 120"/>
<path class="tela-punto" d="M-66 82h.1M-46 99h.1M-24 110h.1M0 114h.1M24 110h.1M46 99h.1M66 82h.1M-12 132h.1M11 132h.1M0 147h.1"/>` },
  anteojos: { puesto: `
<path class="lente" d="M-39-5a17.500 17.500 0 1 0 35 0a17.500 17.500 0 1 0-35 0ZM4-5a17.500 17.500 0 1 0 35 0a17.500 17.500 0 1 0-35 0Z"/>
<path class="armazon-borde" d="M-39-5a17.500 17.500 0 1 0 35 0a17.500 17.500 0 1 0-35 0ZM4-5a17.500 17.500 0 1 0 35 0a17.500 17.500 0 1 0-35 0ZM-4.500-8Q0-11.500 4.500-8M-39-8L-58-13M39-8L58-13"/>
<path class="armazon" d="M-39-5a17.500 17.500 0 1 0 35 0a17.500 17.500 0 1 0-35 0ZM4-5a17.500 17.500 0 1 0 35 0a17.500 17.500 0 1 0-35 0ZM-4.500-8Q0-11.500 4.500-8M-39-8L-58-13M39-8L58-13"/>
<path class="reflejo" d="M-33-10Q-31-16-25-17.500M10-10Q12-16 18-17.500"/>` },
  lazo: { extra: `
<g class="lazo" transform="translate(-44 -60) rotate(-24)">
<path class="tela-sombra" d="M-3 5L-17 33L-6 29L-1 36L4 7ZM3 5L20 29L9 29L6 37L-2 7Z"/>
<path class="tela" d="M0 0C-12-22-40-30-47-19C-53-8-51 12-43 17C-32 22-12 14 0 0ZM0 0C12-22 40-30 47-19C53-8 51 12 43 17C32 22 12 14 0 0Z"/>
<path class="tela-sombra" d="M-43 17C-32 22-12 14 0 0C-16 6-34 8-49 2C-49 10-47 15-43 17ZM43 17C32 22 12 14 0 0C10-7 22-10 32-9C40-6 46-2 50 1C50 9 47 15 43 17Z"/>
<path class="tela-filo" d="M-12-3Q-24-10-33-10M-12 3Q-22 5-31 4M12-3Q24-10 33-10M12 3Q22 5 31 4"/>
<path class="tela" d="M-9-8Q0-12 9-8Q12 0 9 8Q0 12-9 8Q-12 0-9-8Z"/><path class="tela-sombra" d="M9-8Q12 0 9 8Q0 12-9 8Q4 6 5-9.500Z"/></g>` },
  aros: { extra: [-1, 1].map((s) => `
<g transform="translate(${s * 88} 8) scale(${s} 1)">${oreja(-8, 1)}<path class="aro-mono" d="M-1 3A13 13 0 1 0 1 3"/><path class="aro-luz" d="M-10 10Q-14 17-10 23"/><circle class="tela" cy="30" r="6.500"/><path class="tela-sombra" d="M4.600 25.400A6.500 6.500 0 0 1-4.600 34.600Q3 33 4.600 25.400Z"/></g>`).join('') },
  flor: { extra: `
<g class="flor" transform="translate(-62 -50) rotate(-14)">
<path class="hoja-flor" d="M-10 12C-24 12-37 23-38 38C-23 39-10 30-5 17Z"/><path class="hoja-sombra" d="M-10 12C-19 20-29 29-38 38C-23 39-10 30-5 17Z"/>
${vuelta(9, '<path class="tela" d="M0-4C-8-10-9-26-4-31Q0-34 4-31C9-26 8-10 0-4Z"/><path class="tela-sombra" d="M0-4C8-10 9-26 4-31C6-22 4-11 0-4Z"/>')}
<circle class="yema" r="9"/><path class="yema-sombra" d="M6.400-6.400A9 9 0 0 1-6.400 6.400Q5 5 6.400-6.400Z"/></g>` },
};

/** Every thing there is, by its name: what they came with and what the shop has. */
export const PIEZAS = { vincha: { extra: vincha, caja: [-128, -76, 212, 100] }, 'flor-azul': { extra: flor, caja: [30, -82, 72, 82] }, ...ROPA, ...PRENDAS_DIBUJO };
const CAJAS = { bufanda: [-92, 34, 184, 166], panuelo: [-92, 40, 184, 128], anteojos: [-64, -30, 128, 50], lazo: [-96, -96, 100, 76], aros: [-118, -26, 64, 72], flor: [-110, -94, 90, 88] };
for (const [id, caja] of Object.entries(CAJAS)) PIEZAS[id].caja = caja;

// arms hanging, for the clothes that have sleeves when nobody is in them
const COLGADA = [[1, 0], [-1, 0]].map(([s]) => ({ puntos: [[s * 58, -162], [s * 92, -142], [s * 106, -112], [s * 104, -58]], grosor: [54, 40] }));
/** A thing of the shop, on its own. */
export function muestraDe(id) {
  const x = PIEZAS[id];
  if (x.flota) return x.flota;
  if (x.vuela) return x.vuela(1);
  return `<g class="${id === 'vincha' ? 'de-rojo' : 'de-verde'}">${x.espalda?.(0.9) ?? ''}${x.espalda ? '' : (x.torso?.(0.9) ?? '') + (x.falda?.(0.9) ?? '')}${x.manga ? COLGADA.map((brazo) => mangaEn(x.manga, brazo)).join('') : ''}${x.atras ?? ''}${x.detras ?? ''}${x.puesto ?? ''}${x.extra ?? ''}</g>`;
}

/** The pieces of everything someone has on (by place), put together for a figure. `lado` is the side with room: 1 right, -1 left. */
function viste(puesto, { w, ancho }, lado) {
  const de = (lugar) => PIEZAS[puesto[lugar]] ?? {};
  const [peluca, cabezal, cara, cuello, ropa, cerca] = ['peluca', 'cabeza', 'cara', 'cuello', 'cuerpo', 'lado'].map(de);
  const oido = 76 * ancho ** 0.5;
  return {
    detras: cuello.detras, puesto: cara.puesto,
    // over a wig the ears are drawn again: they always show
    extra: `${peluca.extra ?? ''}${peluca.extra && puesto.cabeza === 'vincha' ? vincha + VINCHA_FIN : cabezal.extra ?? ''}${peluca.orejas ? oreja(oido, 1) + oreja(-oido, -1) : ''}${cara.extra ?? ''}`,
    ropa: {
      detras: (cerca.vuela?.(lado) ?? '') + (ropa.espalda?.(w) ?? ''), torso: ropa.torso?.(w), falda: ropa.falda?.(w), manga: ropa.manga,
      pelo: peluca.atras, flota: cerca.flota,
    },
  };
}

/** One of the owners with something else on. Without changes it is only their name: the drawing of always. */
export function vestido(q, puesto, { id = `mono-${q}`, lado = 1 } = {}) {
  if (!puesto && id === `mono-${q}`) return q;
  const lleva = llevaPuesto(q, null, puesto);
  const suyo = FIGURA[q];
  const conVincha = lleva.cabeza === 'vincha' && !lleva.peluca;
  return { ...suyo, ...viste(lleva, suyo, lado), id, clase: q === 'a' ? 'de-rojo' : 'de-azul', encima: q === 'a' && conVincha ? suyo.encima : '', brazos: BRAZOS[q], esA: q === 'a' };
}

const espejo = (poses) => poses.map((p) => p.map((v, i) => (i % 2 === 0 ? -v : v)));

/** The same arms for the two sides: `der` sits to the right of the owners and hugs to the left, `izq` the other way round. */
const BRAZOS_DER = {
  fuera: [
    [50, -156, 92, -122, 72, -88, 24, -100, 9, -104, 100],
    [50, -154, 100, -110, 66, -66, -12, -92, -26, -94, 98],
    [48, -150, 96, -98, 18, -50, -64, -80, -78, -83, 100],
  ],
  dentro: [
    [-50, -156, -92, -120, -68, -88, -20, -102, -10, -109, -106],
    [-50, -154, -100, -122, -116, -108, -126, -112, -138, -114, 88],
    [-50, -152, -114, -130, -190, -110, -222, -76, -230, -70, 0],
  ],
};

/** The figure of someone who joined. `mono` is what they chose, `lado` where they sit. */
export function crearFigura({ id, mono, lado = 'der', puesto }) {
  const izq = lado === 'izq';
  const poses = (cual) => (izq ? espejo(BRAZOS_DER[cual]) : BRAZOS_DER[cual]);
  const talla = { w: 0.9, ancho: 0.92 };
  return {
    id, seed: izq ? 211 : 127, ...talla, claro: 0.05, copete: 6, k: 0.97, giro: izq ? 5 : -4, altura: -238,
    ojos: mono.ojos, clase: `pelo-${mono.pelo} de-${mono.color}`, extra: '',
    ...(puesto ? viste(llevaPuesto(null, mono, puesto), talla, izq ? -1 : 1) : ROPA[mono.lleva]),
    brazos: {
      fuera: { seed: izq ? 161 : 151, grosor: [44, 23], claro: 0.03, mano: 0.82, poses: poses('fuera') },
      dentro: { seed: izq ? 162 : 152, grosor: [44, 23], claro: 0.08, mano: 0.82, poses: poses('dentro') },
    },
  };
}

/** One of them alone and whole, to be looked at up close. */
export const enteroDe = (fig) =>
  `<g class="mono ${fig.clase}"><g class="salto"><g class="cuerpo">${cuerpo(fig)}${brazoEn(fig, 'dentro', 0)}${brazoEn(fig, 'fuera', 0, false, true)}${encimaDelCuerpo(fig)}</g>${pelucaDetras(fig)}${cabezaDe(fig)}</g></g>`;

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

// with someone at each side there are no stones to lean on: the hand rests like the other one
const A_EN_MEDIO = [-58, -162, -98, -128, -88, -90, -46, -96, -36, -98, -92];

/** One arm at a moment of the hug, `p` from 0 (rest) to 1. `tapado`: its hand is out of sight. `medio`: someone sits on that side too. */
export function brazoEn(q, cual, p, tapado = false, medio = false) {
  const { seed, grosor, claro, mano: talla, poses: [reposo, m, h] } = (BRAZOS[q] ?? q.brazos)[cual];
  const r = medio && (q === 'a' || q.esA) && cual === 'fuera' ? A_EN_MEDIO : reposo;
  const v = r.map((x, i) => (1 - p) ** 2 * x + 2 * p * (1 - p) * m[i] + p * p * h[i]);
  const puntos = [0, 2, 4, 6].map((i) => [v[i], v[i + 1]]);
  const manga = q.ropa?.manga;
  return (tapado ? '' : mano(v[8], v[9], v[10], talla)) + brazo({ seed, puntos, grosor, claro }) + (manga ? mangaEn(manga, { puntos, grosor }) : '');
}

/** The hand that comes from behind and holds on to the other. In the coordinates of the one being hugged. */
export const manoAbraza = { a: mano(-84, -64, -66, 0.76), b: mano(80, -132, 62, 0.92) };
