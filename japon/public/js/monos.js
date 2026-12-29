// The two of them, and whoever joins: big round heads on short bodies. Origin: where they sit, at the centre; y goes
// up as negative. Each comes in layers (body, arms, wet fur, head) so they can hug with every part in its place.
import { llevaPuesto } from './monedas.js';
import { azar, cortes, enBorde, manguito, mecha, redondo, silueta, tono } from './pelaje.js';
import { PRENDAS_DIBUJO, cuello, mangaEn } from './prendas.js';
import { PRENDAS_MAS } from './prendas-mas.js';

const TAU = Math.PI * 2;
const n = (v) => Math.round(v * 10) / 10;

/* ——— Face ——— */

const CARA = 'M0-27C-10-37-30-41-46-32C-66-20-72 6-63 26C-54 47-30 58 0 58S54 47 63 26C72 6 66-20 46-32C30-41 10-37 0-27Z';
const OJO = { x: 35, y: 11 };

function rostro({ ojos, puesto = '' }) {
  const ojo = (s) => {
    const x = s * OJO.x;
    const { y } = OJO;
    const abierto = ojos === 'dormilones'
      ? `<path class="tinta" d="M${x - 8.5} ${y + 2}Q${x} ${y - 5} ${x + 8.5} ${y + 2}Q${x + 7} ${y + 10} ${x} ${y + 10}T${x - 8.5} ${y + 2}Z"/><path class="trazo fino" d="M${x - 12} ${y + 5}Q${x - 8} ${y - 4} ${x} ${y - 4}T${x + 12} ${y + 5}"/>`
      : `<ellipse class="tinta" cx="${x}" cy="${y}" rx="8.4" ry="9.8"/>`;
    const pestanas = ojos === 'pestanas' ? `<path class="trazo fino" d="M${x + s * 6} ${y - 7}q${s * 5}-1.500 ${s * 7}-5.500M${x + s * 8} ${y - 2}q${s * 5}-.500 ${s * 7.5}-3.500"/>` : '';
    return `<g class="ojo">${abierto}${pestanas}</g><path class="ojo-feliz trazo" d="M${x - 10} ${y + 3}q10-11 20 0"/>`;
  };
  return `<path class="piel" d="${CARA}"/><path class="hocico" d="M0 17C16 17 30 25 30 37C30 49 16 54 0 54S-30 49-30 37C-30 25-16 17 0 17Z"/>
<path class="trazo" d="M-4.500 27l1.500 1.500M4.500 27l-1.500 1.500"/><path class="boca trazo" d="M-8 37Q-4 42.500 0 38Q4 42.500 8 37"/><path class="boca-feliz tinta" d="M-10 37Q0 40.500 10 37Q9 49 0 49T-10 37Z"/>
${ojo(-1)}${ojo(1)}${puesto}`;
}

/** Both ears, or only one side. `cuelga`: what hangs from each. */
const orejas = (ancho, cuelga = '', lados = [1, -1]) => lados.map((s) =>
  `<g transform="translate(${n(s * 91 * ancho)} 0) scale(${s} 1)"><ellipse class="piel" rx="18" ry="20"/><ellipse class="oido" cx="2" cy="1" rx="10.500" ry="12.500"/>${cuelga && `<g transform="translate(4 17)">${cuelga}</g>`}</g>`).join('');

/** A small mitten, fingers down. */
const mano = (x, y, giro, s = 1) =>
  `<g transform="translate(${n(x)} ${n(y)}) rotate(${n(giro)}) scale(${s})"><path class="mano-piel" d="M-13-10Q0-17 13-10Q19 4 12 13Q0 20-12 13Q-19 4-13-10Z"/><path class="trazo tenue" d="M-4.500 10v6M4.500 10v6"/></g>`;

const pie = (x, s) =>
  `<g transform="translate(${n(x)} -11) scale(${s} 1)"><path class="mano-piel" d="M-25 1C-25-15-12-20 2-19C18-18 27-10 26 2C25 11 12 13 0 13S-25 11-25 1Z"/><path class="trazo tenue" d="M-9 11v-6M1 12v-6M11 11v-6"/></g>`;

/* ——— What the two of them came with ——— */

const vincha = `
<g class="vincha">
<g class="cola"><path class="rojo-sombra" d="M-76-40C-94-44-104-34-122-38C-118-30-120-24-126-18C-108-14-92-24-75-31Z"/></g>
<g class="cola cola-2"><path class="rojo" d="M-77-34C-92-26-94-10-108-2C-101 2-99 8-100 16C-84 10-76-10-71-28Z"/><path class="rojo-sombra" d="M-77-34C-88-22-88-8-100 4C-86-4-78-16-73-29Z"/></g>
<path class="rojo" d="M-80-38C-60-64-30-72 0-72S60-64 80-38L77-23C56-47 28-55 0-55S-56-47-77-23Z"/>
<path class="rojo-sombra" d="M80-38L77-23C56-47 28-55 0-55S-56-47-77-23L-78-28C-56-51-28-60 0-60C34-60 58-52 72-34C70-42 62-52 54-57C66-52 74-46 80-38Z"/>
<path class="rojo" d="M-88-42Q-78-50-69-42Q-64-31-71-24Q-82-20-89-28Q-93-36-88-42Z"/><path class="trazo-rojo" d="M-86-37q7 2 13-3M-84-28q5-4 11-3"/>
</g>`;

/** The far end of the headband: it goes down and behind the ear, that is drawn again over it. */
const VINCHA_FIN = '<path class="rojo" d="M50-60C72-52 90-34 101-10L92 2C86-10 76-23 62-37Z"/><path class="rojo-sombra" d="M50-51C70-40 86-20 96-3L92 2C84-12 72-28 53-46Z"/>';

const petalo = (r) =>
  `<g transform="rotate(${r})"><path class="azul" d="M0-3C-13-9-15-25-5-29Q-1-30 0-26Q1-30 5-29C15-25 13-9 0-3Z"/><path class="azul-sombra" d="M0-3C13-9 15-25 5-29C8-20 6-10 0-3Z"/><path class="trazo-azul" d="M0-8V-19"/></g>`;
const flor = `
<g class="flor" transform="translate(66 -46) rotate(12)">
<path class="hoja-flor" d="M8 12C22 14 34 24 34 38C20 38 8 28 4 16Z"/><path class="hoja-sombra" d="M8 12C18 20 28 28 34 38C20 38 8 28 4 16Z"/>
${[0, 72, 144, 216, 288].map(petalo).join('')}<circle class="polen" r="5.500"/><path class="trazo-polen" d="M-2-1.500h.1M2-1h.1M0 2h.1"/></g>`;

/* ——— Head ——— */

// tufts of one cheek: where, how long, how wide and how much they fall
const MEJILLA = [[-0.55, 11, 32, -0.1], [0.2, 17, 32, 0.12], [0.5, 25, 34, 0.12], [0.82, 23, 33, 0.02], [1.12, 16, 30, -0.02], [1.4, 10, 28, 0]];
const COPETE = [[-2.02, 13, 32, -0.2], [-1.72, 19, 30, 0.22], [-1.4, 23, 30, 0.2], [-1.08, 13, 32, 0.25]];
const FLEQUILLO = [[-31, -45, 1.75, 17, 26], [31, -45, 1.4, 17, 26], [-12, -48, 1.66, 23, 24], [11, -48, 1.46, 25, 24]].map((x) => mecha(...x, 1)).join('');

/** The outline of a head, and the ring that opens round the face. */
function contorno(ancho, copete) {
  const radio = (a) => {
    const [c, s] = [Math.abs(Math.cos(a)), Math.abs(Math.sin(a))];
    const mejilla = [0.5, Math.PI - 0.5].reduce((suma, centro) => suma + Math.exp(-((Math.atan2(Math.sin(a - centro), Math.cos(a - centro)) / 0.35) ** 2) / 2), 0);
    return (c * 96 * ancho + s * 81) / (c + s) + Math.abs(Math.sin(2 * a)) * 7 + mejilla * 5;
  };
  const fuera = redondo(radio)
    + MEJILLA.map(([a, largo, w, cae]) => enBorde(radio, a, a + cae, largo, w) + enBorde(radio, Math.PI - a, Math.PI - a - cae, largo, w)).join('')
    + COPETE.map(([a, largo, w, cae]) => enBorde(radio, a, a + cae, largo + copete, w, 3)).join('');
  const cerca = (a) => 73 * Math.cos(a) ** 2 + 58 * Math.sin(a) ** 2;
  let aro = redondo(cerca, 0, 6);
  for (let i = 0; i < 15; i++) {
    const a = (i / 15) * TAU + 0.1;
    const r = cerca(a) - 3;
    aro += mecha(Math.cos(a) * r, 6 + Math.sin(a) * r, a + Math.cos(a) * 0.35, 13 + (i % 3) * 3, 27, 2);
  }
  return { fuera, aro };
}

function cabeza({ ancho, k, luz, copete, ojos, extra = '', conTapa, conPeluca, detras = '', puesto, cuelga }) {
  const { fuera, aro } = contorno(ancho, copete);
  return `${detras}${tono(luz - 1, fuera)}<g transform="translate(-4 -3.500)">${tono(luz, fuera)}</g>${orejas(ancho, cuelga)}${tono(luz + 1, aro)}
<g transform="scale(${k})">${rostro({ ojos, puesto })}</g>${conPeluca ? '' : tono(luz + 1, FLEQUILLO)}
${extra}${conTapa ? VINCHA_FIN + orejas(ancho, cuelga, [1]) : ''}`;
}

/** Wet fur: a darker band with points, that follows the water up. `aire`: clothes make them wider. */
function mojado(id, w, aire) {
  let puntas = 'M-130 200V0';
  const r = azar(w * 1000);
  for (let x = -130; x < 130; x += 20) puntas += `Q${x + 3} ${n(-8 - r() * 6)} ${x + 10} ${n(-9 - r() * 8)}Q${x + 17} ${n(-8 - r() * 5)} ${x + 20} 0`;
  return `<clipPath id="${id}-piel"><path d="${silueta(w, 5 + aire)}"/></clipPath>
<g clip-path="url(#${id}-piel)"><g class="mojado"><path d="${puntas}V200Z"/></g></g>`;
}

/*
 * `w`: how wide the body is, `ancho` the head; `k` the face in it and `escala` the whole head. `luz`: the tone of the
 * fur. `altura`: the centre of the head.
 */
const FIGURA = {
  // broad and settled
  a: { id: 'mono-a', w: 1, luz: 3, ancho: 1.04, copete: 3, k: 1, ojos: 'simples', extra: vincha, conTapa: true, giro: 3, altura: -207, escala: 1.16 },
  // finer, lighter, head tilted
  b: { id: 'mono-b', w: 0.86, luz: 4, ancho: 0.95, copete: 0, k: 0.95, ojos: 'pestanas', extra: flor, giro: -7, altura: -196, escala: 1.08 },
};

// whoever joins, all of one size
const NUEVO = { altura: -201, escala: 1.11 };

/** One of the owners by name, or the figure of a newcomer. */
const figura = (q) => FIGURA[q] ?? q;

export function cuerpo(q) {
  const { w, luz, ropa } = figura(q);
  let pelo = silueta(w);
  for (const s of [1, -1]) for (const [x, y, a, largo, an] of [[80, -66, 0.75, 15, 28], [84, -40, 0.6, 17, 30], [72, -16, 0.45, 13, 26]]) pelo += mecha(s * (x * w - 4), y, s > 0 ? a : Math.PI - a, largo, an, s * 2);
  const panza = redondo((a) => 47 * w + Math.sin(a) * 6, 0, -62) + [-1, 0, 1].map((i) => mecha(i * 24 * w, -20 - Math.abs(i) * 5, Math.PI / 2 - i * 0.3, 13, 25)).join('');
  const muslo = (s) => redondo((a) => 30 * w + 3 * Math.cos(2 * a), s * 53 * w, -29, 12) + mecha(s * 72 * w, -22, s > 0 ? 0.5 : Math.PI - 0.5, 16, 24);
  return `${ropa?.detras ?? ''}${tono(luz, pelo)}${tono(luz + 1, panza)}${ropa?.torso ?? ''}
${tono(luz - 1, muslo(1))}${tono(luz, muslo(-1))}${ropa?.falda ?? ''}${pie(-45 * w, 1)}${pie(45 * w, -1)}`;
}

/** What goes over the arms: the wet fur and the shadow of the head. */
export function encimaDelCuerpo(q) {
  const { id, w, ropa } = figura(q);
  return `${mojado(id, w, ropa ? 9 : 0)}
<path class="bajo-cabeza" d="M${-74 * w}-122Q0-84 ${74 * w}-122Q${50 * w}-160 0-160T${-74 * w}-122Z"/>`;
}

const lugarCabeza = ({ altura, giro, escala }) => `translate(0 ${altura}) rotate(${giro}) scale(${escala})`;

export function cabezaDe(q) {
  const fig = figura(q);
  return `<g class="cabeza${fig.clase ? ` ${fig.clase}` : ''}" id="${fig.id}-cabeza" transform="${lugarCabeza(fig)}"><g class="cabeza-mueve">${cabeza(fig)}</g></g>`;
}

/** What to look at to see only a face: closer by itself, a bit further away with a wig, and with room for tall ears. */
export function marcoDeCara(q, { peluca, alto } = {}) {
  const { altura, escala } = FIGURA[q] ?? NUEVO;
  const [ancho, arriba, alta] = alto ? [300, -182, 272] : peluca ? [262, -132, 236] : [222, -104, 200];
  return [-ancho / 2, arriba, ancho, alta].map((v, i) => n(v * escala + (i === 1 ? altura : 0))).join(' ');
}

/** The long hair of a wig, that goes behind every head: '' for whoever has none. */
export function pelucaDetras(q) {
  const fig = figura(q);
  return fig.ropa?.pelo ? `<g id="${fig.id}-atras" transform="${lugarCabeza(fig)}"><g class="cabeza-mueve">${fig.ropa.pelo}</g></g>` : '';
}
/** What floats beside them, to be put at the water line. */
export const loQueFlota = (q) => figura(q).ropa?.flota ?? '';

/* ——— Who joins: what they chose, on a figure between the two of them ——— */

const vuelta = (n, dentro) => Array.from({ length: n }, (_, i) => `<g transform="rotate(${(360 / n) * i})">${dentro}</g>`).join('');

/** What each one can wear. `detras` goes under the chin, `puesto` on the face, and `extra` over the fur. */
const ROPA = {
  bufanda: { detras: cuello(`
<path class="tela-sombra" d="M-60 112L-24 124L-30 187L-66 180Z"/><path class="tela" d="M-60 112L-29 122L-37 184L-66 180Z"/>
<path class="tela-filo" d="M-64 181l-2 11M-56 183l-2 11M-47 184l-1 11M-38 186l-1 11"/><path class="tela-raya" d="M-62 146L-28 153M-64 162L-29 169"/>
<path class="tela" d="M-62 40C-56 84-38 96 0 96S56 84 62 40C76 50 88 66 86 82C80 118 42 133 0 133S-80 118-86 82C-88 66-76 50-62 40Z"/>
<path class="tela-sombra" d="M66 43C78 52 88 66 86 82C80 118 42 133 0 133C-30 133-60 125-77 104C-40 122 20 122 46 106C64 95 70 70 66 43Z"/>
<path class="tela-raya" d="M-44 98L-52 121M-14 106L-17 132M18 106L22 132M46 96L56 117M-66 80L-79 96M66 80L79 96"/>`) },
  panuelo: { detras: cuello(`
<path class="tela" d="M-60 44C-56 84-36 96 0 96S56 84 60 44C74 52 84 64 83 74C78 100 54 114 34 120L6 157Q0 163-6 157L-34 120C-54 114-78 100-83 74C-84 64-74 52-60 44Z"/>
<path class="tela-sombra" d="M64 47C76 54 84 64 83 74C78 100 54 114 34 120L6 157Q0 163-6 157L-9 153C8 138 18 124 24 112C50 104 68 84 64 47Z"/>
<path class="tela-raya" d="M-34 120Q0 128 34 120"/>
<path class="tela-punto" d="M-66 82h.1M-46 99h.1M-24 110h.1M0 114h.1M24 110h.1M46 99h.1M66 82h.1M-12 132h.1M11 132h.1M0 147h.1"/>`) },
  anteojos: { puesto: (() => {
    const aro = (x) => `M${x - 20} 11a20 20 0 1 0 40 0a20 20 0 1 0-40 0Z`;
    const patas = 'M-15 8Q0 3 15 8M-55 7L-66 3M55 7L66 3';
    return `<path class="lente" d="${aro(-35)}${aro(35)}"/><path class="armazon-borde" d="${aro(-35)}${aro(35)}${patas}"/><path class="armazon" d="${aro(-35)}${aro(35)}${patas}"/>
<path class="reflejo" d="M-48 5Q-46-2-39-4M22 5Q24-2 31-4"/>`;
  })() },
  lazo: { extra: `
<g class="lazo" transform="translate(-44 -60) rotate(-24)">
<path class="tela-sombra" d="M-3 5L-17 33L-6 29L-1 36L4 7ZM3 5L20 29L9 29L6 37L-2 7Z"/>
<path class="tela" d="M0 0C-12-22-40-30-47-19C-53-8-51 12-43 17C-32 22-12 14 0 0ZM0 0C12-22 40-30 47-19C53-8 51 12 43 17C32 22 12 14 0 0Z"/>
<path class="tela-sombra" d="M-43 17C-32 22-12 14 0 0C-16 6-34 8-49 2C-49 10-47 15-43 17ZM43 17C32 22 12 14 0 0C10-7 22-10 32-9C40-6 46-2 50 1C50 9 47 15 43 17Z"/>
<path class="tela-filo" d="M-12-3Q-24-10-33-10M-12 3Q-22 5-31 4M12-3Q24-10 33-10M12 3Q22 5 31 4"/>
<path class="tela" d="M-9-8Q0-12 9-8Q12 0 9 8Q0 12-9 8Q-12 0-9-8Z"/><path class="tela-sombra" d="M9-8Q12 0 9 8Q0 12-9 8Q4 6 5-9.500Z"/></g>` },
  aros: { orejas: `<path class="aro-mono" d="M-1 0A12 12 0 1 0 1 0"/><path class="aro-luz" d="M-9 7Q-13 13-9 19"/><circle class="tela" cy="26" r="6.500"/><path class="tela-sombra" d="M4.600 21.400A6.500 6.500 0 0 1-4.600 30.600Q3 29 4.600 21.400Z"/>` },
  flor: { extra: `
<g class="flor" transform="translate(-62 -50) rotate(-14)">
<path class="hoja-flor" d="M-10 12C-24 12-37 23-38 38C-23 39-10 30-5 17Z"/><path class="hoja-sombra" d="M-10 12C-19 20-29 29-38 38C-23 39-10 30-5 17Z"/>
${vuelta(9, '<path class="tela" d="M0-4C-8-10-9-26-4-31Q0-34 4-31C9-26 8-10 0-4Z"/><path class="tela-sombra" d="M0-4C8-10 9-26 4-31C6-22 4-11 0-4Z"/>')}
<circle class="yema" r="9"/><path class="yema-sombra" d="M6.400-6.400A9 9 0 0 1-6.400 6.400Q5 5 6.400-6.400Z"/></g>` },
};

/** Every thing there is, by its name: what they came with and what the shop has. */
export const PIEZAS = { vincha: { extra: vincha, caja: [-128, -76, 212, 100] }, 'flor-azul': { extra: flor, caja: [30, -82, 72, 82] }, ...ROPA, ...PRENDAS_DIBUJO, ...PRENDAS_MAS };
const CAJAS = { bufanda: [-92, 60, 184, 118], panuelo: [-84, 56, 168, 100], anteojos: [-74, -22, 148, 66], lazo: [-96, -96, 100, 76], aros: [-24, -10, 48, 54], flor: [-110, -94, 90, 88] };
for (const [id, caja] of Object.entries(CAJAS)) PIEZAS[id].caja = caja;

// arms hanging, for the clothes that have sleeves when nobody is in them
const COLGADA = [1, -1].map((s) => ({ puntos: [[s * 50, -128], [s * 84, -112], [s * 100, -84], [s * 104, -48]], grosor: [44, 26] }));
/** A thing of the shop, on its own. */
export function muestraDe(id) {
  const x = PIEZAS[id];
  if (x.flota) return x.flota;
  if (x.vuela) return x.vuela(1);
  return `<g class="${id === 'vincha' ? 'de-rojo' : 'de-verde'}">${x.espalda?.(0.9) ?? ''}${x.espalda && !x.manga ? '' : (x.torso?.(0.9) ?? '') + (x.falda?.(0.9) ?? '')}${x.manga ? COLGADA.map((brazo) => mangaEn(x.manga, brazo)).join('') : ''}${x.pecho ? `<g transform="translate(0 -222) scale(1.05)">${x.pecho}</g>` : ''}${x.atras ?? ''}${x.detras ?? ''}${x.puesto ?? ''}${x.extra ?? ''}${x.sobre?.(1) ?? ''}${typeof x.orejas === 'string' ? x.orejas : ''}</g>`;
}

/** The pieces of everything someone has on (by place), put together for a figure. `lado` is the side with room: 1 right, -1 left. */
function viste(puesto, { w, ancho }, lado) {
  const de = (lugar) => PIEZAS[puesto[lugar]] ?? {};
  const [peluca, cabezal, cara, abrigo, ropa, cerca] = ['peluca', 'cabeza', 'cara', 'cuello', 'cuerpo', 'lado'].map(de);
  const conPeluca = Boolean(peluca.extra);
  return {
    detras: (ropa.pecho ?? '') + (abrigo.detras ?? ''), puesto: cara.puesto, cuelga: cara.orejas,
    conPeluca, conTapa: puesto.cabeza === 'vincha' && !conPeluca,
    // over a wig the ears are drawn again: they always show
    extra: `${peluca.extra ?? ''}${cabezal.extra ?? ''}${conPeluca && puesto.cabeza === 'vincha' ? VINCHA_FIN : ''}${conPeluca ? orejas(ancho, cara.orejas) : ''}${cabezal.sobre?.(ancho) ?? ''}${cara.extra ?? ''}`,
    ropa: {
      detras: (cerca.vuela?.(lado) ?? '') + (ropa.espalda?.(w) ?? ''), torso: ropa.torso?.(w), falda: ropa.falda?.(w), manga: ropa.manga,
      pelo: peluca.atras, flota: cerca.flota,
    },
  };
}

/** One of the owners with something else on. Without changes it is only their name: the drawing of always. */
export function vestido(q, puesto, { id = `mono-${q}`, lado = 1 } = {}) {
  if (!puesto && id === `mono-${q}`) return q;
  const suyo = FIGURA[q];
  return { ...suyo, ...viste(llevaPuesto(q, null, puesto), suyo, lado), id, clase: q === 'a' ? 'de-rojo' : 'de-azul', brazos: BRAZOS[q] };
}

/* ——— Arms ——— */

/*
 * The arms go from rest to the hug through a point on the way: [rest, way, hug].
 * Each one: shoulder, elbow, forearm and wrist, and then the hand: x, y, turn.
 * `fuera` is the arm away from the other, that comes across the front;
 * `dentro` is the one next to the other, that goes behind their back.
 */
const BRAZOS = {
  a: {
    fuera: { grosor: [44, 34], mano: 1, poses: [
      [-54, -133, -88, -98, -74, -70, -40, -68, -28, -69, -98],
      [-56, -133, -104, -100, -80, -62, -34, -62, -26, -62, -92],
      [-54, -129, -88, -50, 20, -34, 116, -82, 131, -89, -114],
    ] },
    dentro: { grosor: [43, 33], mano: 1, poses: [
      [54, -133, 88, -96, 72, -64, 38, -62, 27, -62, 96],
      [56, -133, 104, -112, 126, -104, 144, -110, 156, -112, -90],
      [54, -129, 104, -132, 156, -130, 184, -104, 192, -98, 0],
    ] },
  },
  b: {
    fuera: { grosor: [38, 29], mano: 0.86, poses: [
      [46, -125, 76, -92, 62, -64, 32, -66, 23, -67, 98],
      [48, -125, 86, -86, 56, -50, -4, -62, -14, -64, 96],
      [46, -123, 76, -42, -10, -24, -102, -40, -116, -42, 96],
    ] },
    dentro: { grosor: [38, 29], mano: 0.86, poses: [
      [-46, -125, -76, -90, -62, -60, -32, -60, -23, -61, -96],
      [-48, -125, -90, -104, -112, -96, -128, -100, -138, -102, 88],
      [-46, -123, -98, -124, -152, -118, -180, -92, -188, -86, 0],
    ] },
  },
};

const espejo = (poses) => poses.map((p) => p.map((v, i) => (i % 2 === 0 ? -v : v)));

/** The same arms for the two sides: `der` sits to the right of the owners and hugs to the left, `izq` the other way round. */
const BRAZOS_DER = {
  fuera: [
    [50, -129, 82, -94, 67, -67, 35, -67, 25, -68, 98],
    [50, -129, 94, -92, 66, -54, 2, -62, -8, -64, 96],
    [48, -127, 78, -44, -8, -26, -94, -44, -108, -46, 96],
  ],
  dentro: [
    [-50, -129, -82, -92, -67, -62, -35, -61, -25, -62, -96],
    [-50, -129, -96, -108, -118, -100, -134, -104, -146, -106, 88],
    [-50, -127, -100, -128, -154, -124, -182, -98, -190, -92, 0],
  ],
};

/** The figure of someone who joined. `mono` is what they chose, `lado` where they sit. */
export function crearFigura({ id, mono, lado = 'der', puesto }) {
  const izq = lado === 'izq';
  const poses = (cual) => (izq ? espejo(BRAZOS_DER[cual]) : BRAZOS_DER[cual]);
  const talla = { w: 0.9, ancho: 0.92 };
  return {
    id, ...talla, luz: 3, copete: 1, k: 0.97, giro: izq ? 5 : -4, ...NUEVO,
    ojos: mono.ojos, clase: `pelo-${mono.pelo} de-${mono.color}`,
    ...viste(llevaPuesto(null, mono, puesto), talla, izq ? -1 : 1),
    brazos: Object.fromEntries(['fuera', 'dentro'].map((cual) => [cual, { grosor: [41, 31], mano: 0.92, poses: poses(cual) }])),
  };
}

/** One of them alone and whole, to be looked at up close. */
export const enteroDe = (fig) =>
  `<g class="mono ${fig.clase}"><g class="salto"><g class="cuerpo">${cuerpo(fig)}${brazoEn(fig, 'dentro', 0)}${brazoEn(fig, 'fuera', 0)}${encimaDelCuerpo(fig)}</g>${pelucaDetras(fig)}${cabezaDe(fig)}</g></g>`;

/** One arm at a moment of the hug, `p` from 0 (rest) to 1. `tapado`: its hand is out of sight. */
export function brazoEn(q, cual, p, tapado = false) {
  const { grosor, mano: talla, poses: [reposo, m, h] } = (BRAZOS[q] ?? q.brazos)[cual];
  const v = reposo.map((x, i) => (1 - p) ** 2 * x + 2 * p * (1 - p) * m[i] + p * p * h[i]);
  const { luz, ropa } = figura(q);
  // inside a sleeve the wrist is as thin as the hand, and the cuff closes round it
  const brazo = { puntos: [0, 2, 4, 6].map((i) => [v[i], v[i + 1]]), grosor: ropa?.manga ? [grosor[0], grosor[1] * 0.7] : grosor };
  const lista = cortes(brazo, 9);
  const { c, n: [nx, ny], h: medio } = lista.at(-1);
  const hacia = Math.atan2(-nx, ny);
  const punio = [-0.62, 0, 0.62].map((k) => mecha(c[0] + nx * medio * k, c[1] + ny * medio * k, hacia + k * 0.3, 7, medio * 0.9)).join('');
  const forma = manguito(lista) + (ropa?.manga ? '' : punio);
  const giro = (v[10] * Math.PI) / 180;
  return (tapado ? '' : mano(v[8] - Math.sin(giro) * 7, v[9] + Math.cos(giro) * 7, v[10], talla))
    + `<g transform="translate(0 3.500)">${tono(luz - 1, forma)}</g>${tono(luz, forma)}${ropa?.manga ? mangaEn(ropa.manga, brazo) : ''}`;
}

/** The hand that comes from behind and holds on to the other. In the coordinates of the one being hugged. */
export const MANO_ABRAZA = { a: [-78, -58], b: [78, -84] };
export const manoAbraza = { a: mano(...MANO_ABRAZA.a, -66, 0.86), b: mano(...MANO_ABRAZA.b, 66) };
