// The things of the shop, drawn. Head, face and neck have the centre of the head at the origin; clothes, the place
// where they sit; and what goes beside them, the water line. Light from the upper left, like everything else.
//
// Pieces of each thing: `atras` (behind every head, for long hair), `detras` (under the chin), `puesto` (on the face),
// `extra` (over the fur), and for the body `espalda`, `torso(w)`, `falda(w)` and `manga`. `flota` goes on the water and
// `vuela` in the air, behind. `caja` is what to look at when it is shown alone.

import { cortes, manguito, orilla, suave } from './pelaje.js';

export const p = (fill, d, mas = '') => `<path fill="${fill}" d="${d}"${mas && ` ${mas}`}/>`;
export const l = (stroke, ancho, d, mas = '') => `<path fill="none" stroke="${stroke}" stroke-width="${ancho}" stroke-linecap="round" stroke-linejoin="round" d="${d}"${mas && ` ${mas}`}/>`;
export const o = (fill, cx, cy, r, ry = r) => `<ellipse fill="${fill}" cx="${cx}" cy="${cy}" rx="${r}" ry="${ry}"/>`;
export const en = (x, y, dentro, giro = 0, s = 1) => `<g transform="translate(${x} ${y})${giro ? ` rotate(${giro})` : ''}${s === 1 ? '' : ` scale(${s})`}">${dentro}</g>`;
export const espejo = (dentro) => `<g transform="scale(-1 1)">${dentro}</g>`;
export const n = (v) => Math.round(v * 10) / 10;
export const TINTA = '#3a2430';

export const CORAZON = 'M0 15C-7 9-17 3-17-6C-17-13-12-17-7-17C-3-17-1-15 0-12C1-15 3-17 7-17C12-17 17-13 17-6C17 3 7 9 0 15Z';
/** A star with soft tips: straight sides, and a line of the same colour that rounds them. */
export const estrella = (color, r, borde) => {
  const punta = (i) => { const a = -Math.PI / 2 + (i * Math.PI) / 5; const k = i % 2 ? r * 0.52 : r; return `${n(Math.cos(a) * k)} ${n(Math.sin(a) * k)}`; };
  return `<path fill="${color}" stroke="${color}" stroke-width="${borde}" stroke-linejoin="round" d="M${Array.from({ length: 10 }, (_, i) => punta(i)).join('L')}Z"/>`;
};

/* ——— Wigs ——— */

const COLETA = 'M60-92C92-122 128-104 134-52C139-4 126 58 140 128C128 124 121 114 117 100C115 128 108 146 98 160C90 120 99 58 91 8C86-28 74-54 60-92Z';
const casco = (base, sombra, luz) => `
${p(base, 'M-101-14C-116-70-66-111 0-111S116-70 101-14C93-24 84-29 74-28L66-24C68-6 66 20 60 44C54 26 53-4 54-30C52-34 50-37 47-40Q44-30 35-23Q34-34 27-42Q20-30 8-24Q9-35 3-43Q-6-30-20-24Q-17-35-22-42Q-30-32-42-24Q-43-33-47-40C-50-37-52-34-54-30C-53-4-54 26-60 44C-66 20-68-6-66-24L-74-28C-84-29-93-24-101-14Z')}
${p(sombra, 'M101-14C116-70 66-111 0-111C50-98 84-66 74-28C84-29 93-24 101-14ZM54-30C62-8 64 14 60 44C54 26 53-4 54-30Z', 'opacity=".55"')}
${l(sombra, 2.6, 'M0-109C-2-86-1-64 3-46M-26-105C-34-84-34-62-24-44M27-105C35-84 34-62 28-45M-56-90C-68-72-66-54-52-40M57-90C69-72 66-54 52-41', 'opacity=".75"')}
${l(luz, 6, 'M-70-66C-62-80-48-89-34-93M-20-97Q-10-99-2-99', 'opacity=".85"')}`;

const coletas = {
  atras: [1, -1].map((s) => {
    const una = p('#2fc0c0', COLETA) + p('#148b95', 'M134-52C139-4 126 58 140 128C128 124 121 114 117 100C115 128 108 146 98 160C112 118 116 60 114 4C113-34 118-60 104-104C120-100 131-80 134-52Z', 'opacity=".6"')
      + l('#148b95', 2.6, 'M84-88C104-62 108-10 105 34S104 100 106 122M112-84C122-58 121-8 119 30', 'opacity=".7"') + l('#a4f0e8', 5.5, 'M84-70C93-52 97-30 98-8M99 14Q100 26 99 38', 'opacity=".9"');
    return `<g class="coleta${s < 0 ? ' coleta-2' : ''}">${s < 0 ? espejo(una) : una}</g>`;
  }).join(''),
  extra: casco('#2fc0c0', '#148b95', '#a4f0e8') + [1, -1].map((s) => en(s * 77, -81, `${p('#ff6fa5', 'M-13-8Q-15-13-9-15L10-15Q15-13 13-8L13 8Q15 13 9 15L-10 15Q-15 13-13 8Z')}${p('#c93d78', 'M4-15H10Q15-13 13-8L13 8Q15 13 9 15H0Q8 6 4-15Z', 'opacity=".55"')}${l('#ffc2da', 3, 'M-7-9V7')}`, s * 42)).join(''),
  orejas: true, caja: [-150, -126, 300, 300],
};

const rodete = `${o('#ff93b8', 0, 0, 32)}${p('#d95587', 'M25-20A32 32 0 0 1-24 21C2 26 26 10 25-20Z', 'opacity=".55"')}${l('#d95587', 2.8, 'M-2 4C6 4 8-7-1-9C-14-11-18 6-8 13C4 21 21 11 20-5C19-18 6-24-6-23', 'opacity=".75"')}${l('#ffd3e2', 5, 'M-22-7Q-18-19-8-23')}`;
const rodetes = {
  extra: `${en(-62, -98, rodete, -20)}${en(62, -98, rodete, 24)}${casco('#ff93b8', '#d95587', '#ffd3e2')}`,
  orejas: true, caja: [-112, -136, 224, 196],
};

const melenita = {
  extra: `
${p('#b79af0', 'M-112 38C-124-20-114-111 0-111S124-20 112 38C111 62 96 76 66 72C76 56 74 24 66-2C63-14 61-24 58-34L55-27Q0-19-55-27L-58-34C-61-24-63-14-66-2C-74 24-76 56-66 72C-96 76-111 62-112 38Z')}
${p('#7d5cc4', 'M112 38C124-20 114-111 0-111C62-98 92-50 92 4C92 34 88 60 66 72C96 76 111 62 112 38Z', 'opacity=".5"')}
${p('#7d5cc4', 'M-66 72C-76 56-74 24-66-2C-78 22-86 52-78 73Z', 'opacity=".45"')}
${l('#7d5cc4', 2.6, 'M0-109V-28M-22-106C-26-84-26-56-24-29M22-106C26-84 26-56 24-29M-44-98C-50-78-48-52-44-32M44-98C50-78 48-52 44-32M-98-34C-104-2-102 34-92 62M98-34C104-2 102 34 92 62', 'opacity=".6"')}
${l('#e6daff', 6, 'M-76-58C-68-76-54-87-38-93M-25-97Q-14-99-6-99', 'opacity=".9"')}`,
  orejas: true, caja: [-124, -122, 248, 206],
};

const RIZOS = [[-94, 58, 19], [94, 58, 19], [-101, 28, 22], [101, 28, 22], [-99, -6, 24], [99, -6, 24], [-88, -42, 28], [88, -42, 28], [-62, -76, 30], [62, -76, 30], [-24, -96, 30], [24, -96, 30], [-56, -38, 18], [56, -38, 18], [-34, -50, 20], [34, -50, 20], [-1, -52, 22]];
const rulos = {
  extra: p('#e9b750', 'M-94-8C-104-66-62-100 0-102S104-66 94-8C84-20 76-34 64-46Q0-74-64-46C-76-34-84-20-94-8Z') + RIZOS.map(([x, y, r]) => en(x, y, `${o('#d59a34', 0.8, 1.5, r)}${o('#fbd97c', 0, 0, r - 0.5)}${p('#d59a34', `M${n(r * 0.8)} ${n(-r * 0.55)}A${r} ${r} 0 0 1 ${n(-r * 0.7)} ${n(r * 0.68)}C${n(r * 0.1)} ${n(r * 0.75)} ${n(r * 0.85)} ${n(r * 0.3)} ${n(r * 0.8)} ${n(-r * 0.55)}Z`, 'opacity=".38"')}${l('#d59a34', 2.8, `M${n(-r * 0.3)} ${n(r * 0.1)}C${n(-r * 0.25)} ${n(-r * 0.45)} ${n(r * 0.5)} ${n(-r * 0.3)} ${n(r * 0.32)} ${n(r * 0.2)}`, 'opacity=".6"')}${l('#fff4cb', 4, `M${n(-r * 0.66)} ${n(-r * 0.25)}Q${n(-r * 0.5)} ${n(-r * 0.64)} ${n(-r * 0.12)} ${n(-r * 0.72)}`)}`)).join(''),
  orejas: true, caja: [-128, -132, 256, 214],
};

/* ——— On the head ——— */

export const diadema = (color, sombra) => l(sombra, 11, 'M-73-50C-58-86-30-97 0-97S58-86 73-50') + l(color, 7.5, 'M-73-51C-58-87-30-98 0-98S58-87 73-51');
const orejaConejo = p('#fdf6f2', 'M-13 6C-24-26-22-66-4-74C15-78 21-34 14 6Z') + p('#d9c5c6', 'M14 6C21-34 15-78-4-74C6-58 8-22 2 7Z', 'opacity=".6"') + p('#ffb3c8', 'M-7-2C-13-28-12-54-3-60C7-60 10-28 7-1Z');
const conejo = {
  extra: `${en(-31, -92, orejaConejo, -13)}
${en(32, -92, `${p('#fdf6f2', 'M-14 6C-20-20-14-46 4-50C22-52 44-34 47-10C48 4 34 4 28-6C22-16 16-20 13 6Z')}${p('#ffb3c8', 'M-6 0C-10-18-4-38 6-41C18-40 26-30 29-22C20-28 10-24 7 0Z')}${p('#d9c5c6', 'M6-41C22-42 38-28 40 2C46 2 48-2 47-10C44-34 22-52 4-50C-2-49-7-45-10-39C-5-42 0-42 6-41Z', 'opacity=".6"')}`, 8)}
${diadema('#ffb3c8', '#d9809c')}`, caja: [-84, -178, 168, 142],
};
const orejaGato = p('#4a4350', 'M-27 12C-26-14-16-36-8-42Q-3-45 2-40C14-28 25-8 28 14Z') + p('#2d2833', 'M28 14C25-8 14-28 2-40C8-22 11-4 10 13Z', 'opacity=".7"') + p('#ff9dbb', 'M-15 9C-14-8-9-22-5-27C4-18 12-4 14 11Z');
const gato = { extra: `${en(-50, -86, orejaGato, -22)}${espejo(en(-50, -86, orejaGato, -22))}${diadema('#4a4350', '#2d2833')}`, caja: [-92, -138, 184, 108] };

const monio = {
  extra: en(0, -90, `
${p('#cf4f82', 'M-6 8L-30 40L-14 37L-8 48L4 10ZM6 8L30 40L14 37L8 48L-4 10Z')}
${p('#ff8db4', 'M0 0C-14-34-52-48-66-34C-76-20-74 16-64 26C-48 36-14 18 0 0ZM0 0C14-34 52-48 66-34C76-20 74 16 64 26C48 36 14 18 0 0Z')}
${p('#cf4f82', 'M-64 26C-48 36-14 18 0 0C-22 10-48 14-70 4C-70 14-68 22-64 26ZM64 26C48 36 14 18 0 0C14-18 34-22 48-20C60-14 68-4 71 2C71 14 68 22 64 26Z', 'opacity=".5"')}
${l('#cf4f82', 3, 'M-15-5Q-32-17-48-17M-15 3Q-32 8-46 7M15-5Q32-17 48-17M15 3Q32 8 46 7', 'opacity=".8"')}${l('#ffd0e0', 5, 'M-60-26Q-53-34-42-33')}
${p('#ff8db4', 'M-13-12Q0-18 13-12Q17 0 13 12Q0 18-13 12Q-17 0-13-12Z')}${p('#cf4f82', 'M13-12Q17 0 13 12Q0 18-13 12Q6 9 6-14Z', 'opacity=".5"')}`), caja: [-80, -138, 160, 112],
};

const frutilla = {
  extra: en(-58, -60, `
${p('#ef4d5f', 'M-3-13C-18-16-25-4-20 9C-16 21-5 29 3 28C14 26 24 12 23-1C22-13 9-17-3-13Z')}${p('#b32542', 'M23-1C22-13 9-17 2-14C14-6 14 14-4 26Q0 28 3 28C14 26 24 12 23-1Z', 'opacity=".5"')}
${l('#ffe3a8', 3.4, 'M-11 1v2M0 3v2M10-1v2M-6 12v2M5 14v2M-1 22v1M15 8v1')}
${p('#57a85a', 'M-2-9C-12-8-20-12-23-19C-15-22-8-21-4-17C-4-24 0-30 6-32C9-25 8-20 6-17C12-21 19-21 25-17C21-10 12-7 5-9C3-5-1-5-2-9Z')}${p('#2f7a42', 'M-2-9C2-13 6-14 25-17C21-10 12-7 5-9C3-5-1-5-2-9Z', 'opacity=".6"')}`, -10, 1.12), caja: [-100, -106, 80, 86],
};

const brote = {
  extra: `<g class="brote">${en(2, -88, `
${l('#3f8f4a', 6, 'M0 4C-1-8 1-18 0-30')}
${p('#7ccf6b', 'M0-28C-6-46-24-54-42-50C-40-34-22-22 0-28Z')}${p('#3f8f4a', 'M0-28C-14-34-26-42-42-50C-40-34-22-22 0-28Z', 'opacity=".5"')}
${p('#8fdc78', 'M0-28C4-50 24-60 46-56C45-36 24-22 0-28Z')}${p('#3f8f4a', 'M0-28C16-34 32-44 46-56C45-36 24-22 0-28Z', 'opacity=".5"')}
${l('#dcf7c4', 3, 'M-32-45Q-24-43-18-39M14-43Q22-50 32-51')}`, 0, 1.08)}</g>`, caja: [-56, -156, 112, 78],
};

const pollito = {
  extra: en(3, -95, `${o('#8a5a10', 0, 9, 33, 8).replace('/>', ' opacity=".4"/>')}<g class="duerme">${l('#c98618', 5, 'M-35-6C-38-24-24-44 0-45S37-26 36-7C35 8 20 13 0 13S-34 8-35-6Z')}
${p('#ffd95e', 'M-35-6C-38-24-24-44 0-45S37-26 36-7C35 8 20 13 0 13S-34 8-35-6Z')}
${p('#dc9a1d', 'M36-7C35 8 20 13 0 13C-16 13-28 11-33 3C-8 10 20 2 25-32C33-26 37-17 36-7Z', 'opacity=".45"')}
${l('#ffd95e', 5, 'M-3-44Q-8-54-2-57M2-44Q8-52 9-52')}
${p('#f2b52c', 'M-35-10C-44-10-46 1-39 5C-31 8-24 2-24-4ZM35-10C44-10 46 1 39 5C31 8 24 2 24-4Z')}
${l(TINTA, 3, 'M-18-17q5 5 10 0M8-17q5 5 10 0')}${p('#f08a2c', 'M-6-13Q0-17 6-13Q4-5 0-4Q-4-5-6-13Z')}
${l('#fff3c0', 4.5, 'M-24-26Q-19-35-11-38')}</g>`, 0, 1.05), caja: [-54, -160, 114, 86],
};

/* ——— On the face ——— */

const MARCO = 'transform="scale(1.4 1.36)"';
const lente = (x) => en(x, 12, `<path fill="#ffd3e2" opacity=".22" d="${CORAZON}" ${MARCO}/>${l('#c23a70', 5.4, CORAZON, MARCO)}${l('#ff77a8', 3, CORAZON, MARCO)}`);
const PATAS = 'M-11 4Q0 0 11 4M-59 4L-68 0M59 4L68 0';
const corazones = { puesto: `${l('#c23a70', 7, PATAS)}${l('#ff77a8', 4, PATAS)}${lente(-35)}${lente(35)}`, caja: [-74, -20, 148, 62] };
const estrellita = { extra: en(-53, 36, `${estrella('#fff', 15, 13)}${estrella('#ffcf3f', 14, 5)}${p('#e0a010', 'M0 0L13-4L6 3L9 13L0 7Z', 'opacity=".45"')}`, -10, 0.9), caja: [-76, 14, 46, 44] };

/* ——— Round the neck ——— */

/** Under the big heads there is little neck: what goes there is a bit smaller. */
export const cuello = (dentro) => `<g transform="translate(0 14) scale(.86)">${dentro}</g>`;

const babero = {
  detras: cuello(`
${p('#dcaebd', 'M-60 66C-60 96-56 138-42 148Q-34 158-22 152Q-12 162 0 155Q12 162 22 152Q34 158 42 148C56 138 60 96 60 66C40 100-40 100-60 66Z')}
${p('#fff7ef', 'M-56 66C-56 94-52 130-39 141Q-32 150-21 145Q-11 154 0 148Q11 154 21 145Q32 150 39 141C52 130 56 94 56 66C38 98-38 98-56 66Z')}
${p('#d7bdb4', 'M56 66C56 94 52 130 39 141Q32 150 21 145Q11 154 0 148C30 142 44 116 45 82Q52 76 56 66Z', 'opacity=".45"')}
${en(-1, 121, `${p('#ff7fa9', CORAZON)}${p('#cf4478', 'M17-6C17 3 7 9 0 15Q-3 13-6 10C4 6 11-3 9-17C14-16 17-12 17-6Z', 'opacity=".5"')}`, -6, 0.9)}`), caja: [-58, 74, 116, 80],
};
const cascabel = {
  detras: cuello(`
${l('#b03a66', 19, 'M-72 62C-46 112 46 112 72 62')}${l('#f5779f', 14, 'M-72 61C-46 111 46 111 72 61')}${l('#ffd0de', 3, 'M-56 82Q-44 95-28 99')}
${p('#f5779f', 'M0 100C-10 84-36 82-42 90C-46 98-44 112-38 116C-28 121-8 114 0 100ZM0 100C10 84 36 82 42 90C46 98 44 112 38 116C28 121 8 114 0 100Z')}${p('#b03a66', 'M-38 116C-28 121-8 114 0 100C-14 108-30 110-44 104Q-43 112-38 116ZM38 116C28 121 8 114 0 100C14 108 30 110 44 104Q43 112 38 116Z', 'opacity=".5"')}
${en(0, 124, `${o('#f7c945', 0, 0, 22)}${p('#b67c12', 'M17-14A22 22 0 0 1-16 15C5 17 18 5 17-14Z', 'opacity=".5"')}${l('#8a5a0c', 3.4, 'M-21-2Q0 4 21-2')}${o('#6b430a', 0, 8, 4.2)}${l('#6b430a', 3.4, 'M0 10V19')}${l('#fff3bd', 5, 'M-13-9Q-8-15-1-16')}`)}`), caja: [-68, 60, 136, 82],
};

/* ——— Clothes ——— */

/** A top as wide as the body and a bit more, open below for the legs. */
export const chaleco = (w) => `M${n(-54 * w)}-152C${n(-82 * w)}-134 ${n(-98 * w)}-84 ${n(-93 * w)}-46Q${n(-92 * w)}-30 ${n(-78 * w)}-27Q0-14 ${n(78 * w)}-27Q${n(92 * w)}-30 ${n(93 * w)}-46C${n(98 * w)}-84 ${n(82 * w)}-134 ${n(54 * w)}-152Z`;
export const chalecoSombra = (w) => `M${n(54 * w)}-152C${n(82 * w)}-134 ${n(98 * w)}-84 ${n(93 * w)}-46Q${n(92 * w)}-30 ${n(78 * w)}-27Q${n(56 * w)}-22 ${n(30 * w)}-20C${n(62 * w)}-60 ${n(66 * w)}-110 ${n(54 * w)}-152Z`;
export const ruedo = (w) => `M${n(-80 * w)}-30Q0-16 ${n(80 * w)}-30`;

const corazon = (x, y, s, giro = 0) => en(x, y, `${p('#fff6ee', CORAZON)}${p('#e4b9b9', 'M17-6C17 3 7 9 0 15Q-3 13-6 10C4 6 11-3 9-17C14-16 17-12 17-6Z', 'opacity=".5"')}`, giro, s);
const pulover = {
  torso: (w) => `${p('#f7a9bf', chaleco(w))}${p('#c65f82', chalecoSombra(w), 'opacity=".45"')}${l('#fff1ea', 9, ruedo(w))}${corazon(0, -86, 0.95, -4)}`,
  manga: { color: '#f7a9bf', sombra: '#c65f82', punio: '#fff1ea', hasta: 0.97, motivo: corazon(0, 0, 0.45), donde: [0.42] }, caja: [-122, -164, 244, 158],
};
const semilla = (x, y, giro = 0) => en(n(x), y, p('#ffe3a8', 'M0-5C4-1 4 5 0 5S-4-1 0-5Z'), giro);
const frutillita = {
  torso: (w) => `${p('#ee5061', chaleco(w))}${p('#a92340', chalecoSombra(w), 'opacity=".45"')}
${[[0, -82], [-34, -74], [34, -74], [-18, -52], [18, -52], [-54, -48], [54, -48], [0, -30]].map(([x, y]) => semilla(x * w, y, x / 6)).join('')}
${p('#5fb35c', `M${n(-62 * w)}-150` + [-48, -24, 0, 24, 48].map((x) => `L${n((x - 13) * w)}-126Q${n((x - 10) * w)}-106 ${n(x * w)}-${x ? 100 : 94}Q${n((x + 10) * w)}-106 ${n((x + 13) * w)}-126`).join('') + `L${n(62 * w)}-150Z`)}`,
  manga: { color: '#ee5061', sombra: '#a92340', punio: '#5fb35c', hasta: 0.97, motivo: semilla(0, 0), donde: [0.26, 0.44, 0.62] }, caja: [-122, -164, 244, 158],
};
export const pierna = (x, color, sombra, punio) => p(color, `M${x - 35}-32C${x - 36}-58 ${x - 18}-66 ${x}-66S${x + 36}-58 ${x + 35}-32Q${x + 35}-18 ${x + 28}-16H${x - 28}Q${x - 35}-18 ${x - 35}-32Z`)
  + p(sombra, `M${x + 35}-32C${x + 36}-52 ${x + 26}-62 ${x + 12}-65C${x + 26}-46 ${x + 20}-26 ${x + 2}-16H${x + 28}Q${x + 35}-18 ${x + 35}-32Z`, 'opacity=".45"') + l(punio, 8, `M${x - 27}-18Q${x}-13 ${x + 27}-18`);
// over a striped shirt, that is most of what the arms leave in sight
const ARENA = ['#ffc06b', '#c47a22', '#ffe6b8'];
const jardinero = {
  torso: (w) => {
    const tiras = `M${n(-46 * w)}-150L${n(-34 * w)}-98M${n(46 * w)}-150L${n(34 * w)}-98`;
    return `${p('#fffaf0', chaleco(w))}${l('#8ccfc0', 8, [-128, -108, -88].map((y) => `M${n(-88 * w)}${y}Q0${y + 8} ${n(88 * w)}${y}`).join(''))}
${p(ARENA[0], `M${n(-90 * w)}-66Q0-58 ${n(90 * w)}-66C${n(98 * w)}-10 ${n(56 * w)} 5 0 5S${n(-98 * w)}-10 ${n(-90 * w)}-66Z`)}${p(ARENA[1], `M${n(90 * w)}-66C${n(98 * w)}-10 ${n(56 * w)} 5 ${n(20 * w)} 5C${n(52 * w)}-8 ${n(66 * w)}-34 ${n(62 * w)}-64Z`, 'opacity=".4"')}
${l(ARENA[1], 16, tiras)}${l(ARENA[0], 12, tiras)}${p(ARENA[0], `M${n(-46 * w)}-104Q0-110 ${n(46 * w)}-104L${n(58 * w)}-56H${n(-58 * w)}Z`)}${o('#fff8ea', n(-34 * w), -95, 6)}${o('#fff8ea', n(34 * w), -95, 6)}`;
  },
  falda: (w) => `${pierna(n(-53 * w), ...ARENA)}${pierna(n(53 * w), ...ARENA)}
${p(ARENA[2], 'M-21-55Q0-51 21-55L19-28Q0-16-19-28Z')}${l(ARENA[1], 2.2, 'M-16-49Q0-46 16-49L15-31Q0-22-15-31Z', 'stroke-dasharray="4 4" opacity=".7"')}${en(0, -38, p('#f2788f', CORAZON), 0, 0.5)}`,
  manga: { color: '#fffaf0', sombra: '#b9a79a', punio: '#8ccfc0', hasta: 0.97, rayas: ['#8ccfc0', [0.24, 0.42, 0.6, 0.78]] },
  caja: [-122, -164, 244, 172],
};
const ala = `<g class="ala">${p('#c3bfdc', 'M44-134C66-186 122-214 150-202C158-190 154-176 147-168C152-158 146-146 137-141C139-130 130-121 120-119C117-108 104-103 94-106C78-104 56-112 44-134Z')}
${p('#fffdfb', 'M44-138C66-188 120-214 147-203C153-192 149-180 141-173C146-162 139-151 130-147C131-137 122-129 113-128C109-117 98-113 89-116C74-114 54-120 44-138Z')}
${l('#d3cfe6', 3, 'M141-173C126-172 108-164 96-152M130-147C116-148 102-144 90-136M113-128C102-130 92-128 82-124')}</g>`;
// low on the back, where the big head leaves them in sight
const ALAS = [1, -1].map((s) => `<g transform="translate(${s * 26} 48) scale(${s} 1)">${ala}</g>`).join('');
const alitas = { espalda: () => ALAS, torso: (w) => l('#e9e4f5', 7, `M${n(-44 * w)}-148Q${n(-50 * w)}-112 ${n(-80 * w)}-90M${n(44 * w)}-148Q${n(50 * w)}-112 ${n(80 * w)}-90`), caja: [-190, -166, 380, 118] };

/* ——— Beside them ——— */

const patito = {
  flota: `
${p('#ffd23f', 'M-34-14C-40-24-38-32-33-34C-27-26-18-23-8-24C-12-30-14-36-13-42C-11-57 1-64 14-62C28-60 35-48 32-36C31-31 29-28 26-25C36-20 38-6 30 3C22 11-20 11-28 3C-33-2-35-8-34-14Z')}
${p('#d68f10', 'M30 3C22 11-20 11-28 3C-31 0-33-4-34-8C-10 2 14-2 20-20C28-32 26-48 18-61C30-58 35-47 32-36C31-31 29-28 26-25C36-20 38-6 30 3Z', 'opacity=".45"')}
${p('#eda621', 'M-20-13C-10-20 6-18 11-8C6 2-12 3-20-13Z')}${o(TINTA, 14, -45, 3.8)}${o('#fff', 12.8, -46.5, 1.3)}
${p('#f57b28', 'M27-45C35-47 43-44 45-40C42-34 33-32 26-35Q23-40 27-45Z')}${l('#b94e10', 2, 'M28-39Q36-38 43-40')}${l('#fff4c2', 4, 'M-5-46Q-3-53 4-56')}`, caja: [-46, -72, 98, 86],
};
const peluche = {
  flota: `
${p('#fbf1ea', 'M-17-54C-27-74-26-96-16-98C-5-98-3-76-4-58ZM8-58C6-78 12-97 22-95C32-91 28-70 19-54Z')}${p('#ffb3c8', 'M-15-62C-20-76-20-88-15-90C-9-89-8-76-9-62ZM13-62C12-76 16-87 21-86C25-83 22-72 17-60Z')}
${p('#fbf1ea', 'M-24-6C-26-22-18-28 0-28S26-22 24-6Z')}
${p('#fbf1ea', 'M-30-42C-31-59-18-66 1-66S32-58 31-41C30-27 17-21 0-21S-29-28-30-42Z')}${p('#cbb1ad', 'M31-41C30-27 17-21 0-21C-8-21-15-22-20-25C4-24 20-38 18-63C27-59 31-51 31-41Z', 'opacity=".45"')}
${o(TINTA, -11, -44, 3.4)}${o(TINTA, 13, -44, 3.4)}${p('#ee7fa0', 'M-3-39Q1-41 5-39Q3-35 1-35Q-1-35-3-39Z')}${l(TINTA, 2, 'M1-35V-33M-5-32Q-2-29 1-33Q4-29 7-32')}
${p('#ffd0dd', 'M-42-6C-42-18-24-22 0-22S42-18 42-6S24 10 0 10S-42 6-42-6ZM-20-10C-20-5-12-3 0-3S20-5 20-10S12-15 0-15S-20-14-20-10Z', 'fill-rule="evenodd"')}
${p('#ff9cba', 'M-40-11C-33-17-25-19-18-20L-15-14Q-20-12-20-9L-41 0Q-43-6-40-11ZM40-11C33-17 25-19 18-20L15-14Q20-12 20-9L41 0Q43-6 40-11ZM-12-4Q0-2 12-4L15 9Q0 11-15 9Z')}
${p('#bd5f80', 'M42-6C42 6 24 10 0 10C-20 10-36 7-41 0C-14 6 24 6 36-13Q42-10 42-6Z', 'opacity=".35"')}${p('#fbf1ea', 'M-27-17C-31-22-25-29-19-26C-13-22-14-12-19-10C-24-9-26-13-27-17ZM27-17C31-22 25-29 19-26C13-22 14-12 19-10C24-9 26-13 27-17Z')}`, caja: [-50, -104, 100, 120],
};
const globo = {
  vuela: (s) => `${l('#8d7480', 2.4, `M${s * 62}-150C${s * 104}-172 ${s * 100}-256 ${s * 100}-332`)}
<g class="globo">${en(s * 100, -368, `${p('#ff6f91', 'M0 40C-16 27-42 14-42-12C-42-29-30-39-17-39C-8-39-2-34 0-27C2-34 8-39 17-39C30-39 42-29 42-12C42 14 16 27 0 40Z')}${p('#b72a57', 'M42-12C42 14 16 27 0 40Q-7 34-14 29C12 20 30-4 24-38C35-35 42-26 42-12Z', 'opacity=".45"')}${p('#d9446d', 'M-5 45L0 38L5 45Z')}${l('#ffd4de', 6.5, 'M-31-12Q-31-25-21-29')}`, s * 6, 0.9)}</g>`, caja: [52, -412, 96, 98],
};
const nube = {
  vuela: (s) => `<g class="nubecita">${en(s * 104, -376, `
${l('#8ccbf0', 6, 'M-24 36v6M0 41v8M24 36v6', 'class="llovizna"')}
${p('#a9b7d8', 'M-36 30C-60 30-62-2-41-6C-43-32-14-42-2-26C10-42 38-32 36-6C60-4 60 30 36 30Z')}${p('#fff', 'M-37 26C-58 26-60-2-40-6C-42-31-14-40-2-25C10-40 37-31 35-7C56-5 56 26 34 26Z')}${p('#b9c6e6', 'M34 26H-37C-46 26-51 21-53 14C-22 20 24 16 30-22Q36-16 35-7C56-5 56 26 34 26Z', 'opacity=".5"')}
${o(TINTA, -15, 1, 4.2, 4.8)}${o(TINTA, 13, 1, 4.2, 4.8)}${l(TINTA, 2.6, 'M-6 8q2.500 3.500 5 0q2.500 3.500 5 0')}`)}</g>`, caja: [42, -422, 124, 100],
};

export const PRENDAS_DIBUJO = { coletas, rodetes, melenita, rulos, frutilla, brote, monio, gato, conejo, pollito, estrellita, corazones, babero, cascabel, pulover, jardinero, frutillita, alitas, patito, globo, peluche, nube };

/** A sleeve along an arm: the same curve, a bit wider than the fur, so it follows it all the way to the hug. */
export function mangaEn({ color, sombra, punio, hasta, motivo, donde = [], rayas: [raya, lugares] = ['', []] }, brazo) {
  const tela = cortes(brazo, 9, hasta);
  const franja = cortes(brazo, 4, hasta, hasta - 0.13);
  // the side away from the light
  const [nx, ny] = tela[4].n;
  const abajo = nx * 0.55 + ny * 0.835 > 0 ? 1 : -1;
  const banda = (a, b) => `M${a[0].map(n).join(' ')}${suave(a)}L${b[0].map(n).join(' ')}${suave(b)}Z`;
  return p(color, manguito(tela, 5), `stroke="${sombra}" stroke-opacity=".45" stroke-width="3" paint-order="stroke" stroke-linejoin="round"`)
    + (raya && p(raya, lugares.map((t) => { const x = cortes(brazo, 3, t + 0.045, t - 0.045); return banda(orilla(x, 1, 4.5), orilla(x, -1, 4.5).reverse()); }).join('')))
    + p(sombra, banda(orilla(tela, abajo, 5), orilla(tela, abajo * 0.3, 5).reverse()), 'opacity=".42"')
    + donde.map((t) => en(...cortes(brazo, 2, t)[1].c.map(n), motivo)).join('')
    // the cuff is a ring of its own that goes round the wrist, not a line across it
    + p(punio, banda(orilla(franja, 1, 4), orilla(franja, -1, 4).reverse()), `stroke="${punio}" stroke-width="5" stroke-linejoin="round"`)
    + p(sombra, banda(orilla(franja, abajo, 6), orilla(franja, abajo * 0.35, 6).reverse()), 'opacity=".25"');
}
