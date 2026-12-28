// The day everything gets its colour. Two canvases: one between the grey sky and the pool, the other in front of the
// monkeys. Every picture depends only on the clock, so it can pause, play again and be looked at one moment at a time.
import { ERUPCION, FIN, FUEGOS, SOL, SUELTA, alcanza } from './festejo.js';
import { azar } from './pelaje.js';

export const ORIGEN = [600, 392];      // the colour comes out of the pool, between the two of them
const HORIZONTE = 336;
const CUMBRE = [826, 106];
const CALMA = 60;                      // a moment with the show long gone
const VUELTA = 2.3;                    // seconds to go back to grey
const TAU = Math.PI * 2;

const PALETA = {
  light: {
    cielo: ['#35a0ae', '#63b9b0', '#a7d3b4', '#f8e2a8', '#fbbf74', '#f79461'],
    filo: 'rgba(255,255,255,.34)', nube: '#fff3da', nubeSombra: '#f6cf9c',
    rayo: 'rgba(255,248,222,.26)', sol: '#f0432e', solLuz: '#ff6a4a', halo: 'rgba(255,240,196,.5)',
    fuji: '#a8323a', fujiSombra: '#812741', bosque: '#3d5f6b', nieve: '#fff4e6', nieveSombra: '#f4c3bd',
    loma: '#4b9d86', loma2: '#2d7b74', tronco: '#5b3340', copa: ['#d9587f', '#f58ba6', '#ffc4cf'],
    petalo: ['#ff9db3', '#ffd3da', '#f2718f'], anillos: ['#f5583f', '#ffb648', '#fff0cc'],
    fuego: [['#f23d6d', '#fff7ee'], ['#ffd23c', '#f0432e'], ['#ffffff', '#ff7a59']],
  },
  dark: {
    cielo: ['#0d1546', '#181a62', '#2a1f7a', '#472686', '#6d2c82', '#96356f'],
    filo: 'rgba(190,180,255,.2)', nube: '#5b3a9a', nubeSombra: '#3c2a7e',
    rayo: 'rgba(178,150,255,.1)', sol: '#e2352f', solLuz: '#ff5f4a', halo: 'rgba(255,110,110,.2)',
    fuji: '#3c2c86', fujiSombra: '#2a1f66', bosque: '#1a2a63', nieve: '#e6dfff', nieveSombra: '#a99ce6',
    loma: '#234a80', loma2: '#17305f', tronco: '#1c1440', copa: ['#8f3a80', '#c75f9c', '#f09cc4'],
    petalo: ['#ff9cc4', '#ffd0e2', '#d9609b'], anillos: ['#b0283c', '#7a2f9a', '#2b2580'],
    fuego: [['#ff86ba', '#ffe6f1'], ['#ffc95c', '#fff2c6'], ['#74dcff', '#e4fbff']],
  },
};

const lerp = (a, b, t) => a + (b - a) * t;
const entre = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const tramo = (t, a, b) => entre((t - a) / (b - a));
const sale = (x) => 1 - (1 - x) ** 3;
const rebote = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : 1 + 2.7 * (x - 1) ** 3 + 1.7 * (x - 1) ** 2);
const n = (v) => Math.round(v * 10) / 10;

/** The edge of the colour at a radius: round, but wet. As a path, for the canvas and for the ground of the scene. */
export function borde(radio) {
  const r = Math.max(0, radio);
  const total = 30;
  const p = Array.from({ length: total }, (_, i) => {
    const a = (i / total) * TAU;
    const k = r * (1 + 0.045 * Math.sin(a * 3 + r / 130) + 0.03 * Math.sin(a * 7 - r / 80));
    return [ORIGEN[0] + Math.cos(a) * k, ORIGEN[1] + Math.sin(a) * k];
  });
  const medio = (i) => { const q = p[i % total]; const s = p[(i + 1) % total]; return `${n((q[0] + s[0]) / 2)} ${n((q[1] + s[1]) / 2)}`; };
  let d = `M${medio(total - 1)}`;
  for (let i = 0; i < total; i++) d += `Q${n(p[i][0])} ${n(p[i][1])} ${medio(i)}`;
  return `${d}Z`;
}
/** The three bands that go ahead of the colour. */
export const ANILLOS = [132, 86, 42];
export const ancho = (i, radio) => radio + ANILLOS[i] * entre(radio / 220);

/* ——— Shapes ——— */

const P = (d) => new Path2D(d);
const FUJI = P('M352 336C520 318 640 252 760 118Q774 104 790 108L806 102L824 108L842 101L862 107Q878 104 892 118C1012 252 1140 318 1320 336Z');
const FUJI_SOMBRA = P('M842 101L862 107Q878 104 892 118C1012 252 1140 318 1320 336H930Q948 292 910 252T888 190Q858 160 852 128Z');
const NIEVE = P('M760 118Q774 104 790 108L806 102L824 108L842 101L862 107Q878 104 892 118Q918 147 944 173L920 168L904 190L882 164L858 200L836 170L812 206L792 168L766 192L750 166L716 176Q738 145 760 118Z');
const NIEVE_SOMBRA = P('M842 101L862 107Q878 104 892 118Q918 147 944 173L920 168L904 190L882 164L870 182Q858 150 852 128Z');
const LOMAS = P('M-900 360L-700 300C-560 262 -380 300 -200 336C-60 268 60 256 190 290S420 326 560 314S860 292 1010 300S1230 270 1400 300S1700 320 2100 290V420H-900Z');
const LOMAS_2 = P('M-900 350C-700 330 -400 352 -200 330C-40 312 120 330 260 336S520 344 640 334S900 326 1020 318S1260 326 1400 318S1800 330 2100 320V420H-900Z');
const PETALO = P('M-8 1Q0-9 6 -4L9-5L8 0Q4 9-3 7Q-8 5-8 1Z');
const GRULLA = {
  cuerpo: P('M-30 2C-14-9 8-9 22-4C34-1 44-6 56-13L62-13C52-3 38 6 24 7C6 11-14 9-30 2Z'),
  negro: P('M30-2.500C40-4 48-8 56-13L60-13C52-5 42 2 32 3Z'),
  pico: P('M61-14.500L76-12L61-11Z'),
  roja: P('M55-15Q60-18 64-14L57-12.500Z'),
  ala: P('M-12 0C-18-26-30-46-54-62C-38-60-24-56-14-49C-7-54 0-52 4-44C11-30 13-14 11-2Z'),
  punta: P('M-54-62C-38-60-24-56-14-49L-20-37C-30-45-40-54-54-62Z'),
};
const KOI = {
  cuerpo: P('M50 0C42-15 14-20-10-13C-26-9-38-4-48 0C-38 4-26 9-10 13C14 19 42 14 50 0Z'),
  manchas: P('M42-7C34-15 22-17 14-16C12-6 20 4 32 5C38 3 42-2 42-7ZM2-15.500C-8-15-16-11-20-9C-20 0-12 8-2 7C4 2 6-8 2-15.500ZM-30-6C-36-4-42-2-46 0C-40 3-34 4-30 5Q-26 0-30-6Z'),
  cola: P('M-44 0C-58-15-70-19-82-17C-72-9-70-3-71 2C-71 9-76 15-84 20C-68 20-56 13-44 0Z'),
  aletas: P('M14-15C10-27 0-30-8-28C-4-23-2-18-1-14ZM12 15C8 27-2 30-10 28C-6 23-4 18-3 13Z'),
};
const FAROL = { papel: P('M-15-20Q0-26 15-20L18 15Q0 22-18 15Z'), luz: P('M-8-14Q0-17 8-14L10 11Q0 15-10 11Z'), base: P('M-18 15Q0 22 18 15L16 19Q0 26-16 19Z') };

/** A cherry tree: a bent trunk and round clouds of flowers in three tones, the light one up and to the left. */
function cerezo(seed) {
  const r = azar(seed);
  const copa = [new Path2D(), new Path2D(), new Path2D()];
  const bola = (i, x, y, radio) => { copa[i].moveTo(x + radio, y); copa[i].arc(x, y, radio, 0, TAU); };
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI + Math.PI;
    const x = Math.cos(a) * (30 + r() * 8);
    const y = -44 + Math.sin(a) * (20 + r() * 8);
    const radio = 12 + r() * 6;
    bola(0, x + 2, y + 4, radio);
    bola(1, x - 2, y - 1, radio * 0.86);
    if (x < 14) bola(2, x - 5, y - 5, radio * 0.48);
  }
  bola(0, 0, -42, 22); bola(1, -3, -46, 21); bola(2, -14, -54, 9); bola(2, 6, -62, 6);
  return copa;
}
const TRONCO = P('M-5 4C-2-10-6-20-14-32L-10-34C-5-27-1-24 1-22C3-30 8-36 14-40L17-37C9-30 6-20 6 4Z');
const CEREZOS = [[-250, 336, 1.1], [-130, 318, 0.9], [-62, 306, 1.2], [18, 284, 0.8], [74, 296, 1.15], [150, 292, 0.85], [212, 312, 1.25], [292, 318, 0.95], [366, 324, 0.8],
  [918, 316, 0.9], [984, 318, 1.2], [1052, 312, 0.85], [1120, 316, 1.1], [1200, 306, 0.9], [1290, 312, 1.2]]
  .map(([x, y, k], i) => ({ x, y, k, d: Math.hypot(x - ORIGEN[0], y - ORIGEN[1]), copa: cerezo(700 + i) }));

/** The edge of a band of sky, drawn once for the widest screen. */
const FRANJAS = Array.from({ length: 6 }, (_, i) => {
  const path = new Path2D();
  path.moveTo(-1400, 1400);
  for (let x = -1400; x <= 2600; x += 40) path.lineTo(x, Math.sin(x / 210 + i * 2.1) * 9 + Math.sin(x / 83 + i * 4) * 3.5);
  path.lineTo(2600, 1400);
  path.closePath();
  return path;
});
const BOSQUE = (() => {
  const r = azar(77);
  let d = 'M330 350V312';
  for (let x = 330; x < 1340; x += 11) d += `L${x + 5} ${n(282 + Math.sin(x / 60) * 7 + r() * 9)}L${x + 11} ${n(300 + Math.sin(x / 60) * 7)}`;
  return P(`${d}V350Z`);
})();

/** Long flat clouds, the way prints cut the sky: a few bars with round ends. [x, y, length, thickness] */
const NUBES = [
  { x: 470, k: 0.5, v: 5, barras: [[0, 0, 190, 15], [60, 15, 210, 15], [30, 29, 110, 12]] },
  { x: 60, k: 0.3, v: 3.4, barras: [[0, 0, 150, 13], [-50, 13, 170, 13]] },
  { x: 1010, k: 0.24, v: 4.2, barras: [[0, 0, 170, 14], [50, 14, 160, 14], [-20, 27, 100, 11]] },
];

const r0 = azar(2029);
/** Each petal of the eruption: up out of the summit, open like a fountain, and then down as snow. */
const VENTISCA = Array.from({ length: 190 }, (_, i) => ({
  t: ERUPCION + r0() ** 1.25 * 4.3, w: lerp(-1, 0.62, r0()), h: 0.3 + r0() * 0.7, cae: 78 + r0() * 74, viento: -14 - r0() * 40,
  va: 14 + r0() * 26, fase: r0() * TAU, giro: (r0() - 0.5) * 5, k: 0.75 + r0() * 0.7, tono: i % 3, frente: i % 5 === 0,
}));
/** The ones that keep falling afterwards. */
const QUEDAN = Array.from({ length: 22 }, (_, i) => ({
  x: r0(), y: r0(), cae: 24 + r0() * 20, viento: -8 - r0() * 12, va: 16 + r0() * 22, fase: r0() * TAU, giro: (r0() - 0.5) * 2.2, k: 0.7 + r0() * 0.6, tono: i % 3, frente: i % 6 === 0,
}));
const FAROLES = Array.from({ length: 15 }, (_, i) => ({ x: ((i * 0.381966) % 1), t: 6.2 + i * 0.32, v: 50 + r0() * 26, k: 0.62 + r0() * 0.75, fase: r0() * TAU }));
const SALTOS = [{ t: 6.3, x: 352, lado: -1, alto: 218, tono: 0 }, { t: 7.7, x: 846, lado: 1, alto: 236, tono: 1 }, { t: 9.2, x: 350, lado: 1, alto: 186, tono: 1 }];
const RAYOS = (() => { const r = azar(12); let a = 0; const lista = []; while (a < TAU - 0.2) { const w = 0.13 + r() * 0.15; lista.push([a, a + w]); a += w + 0.16 + r() * 0.16; } return lista; })();

/* ——— The pictures ——— */

function cielo(c, p, g, t) {
  c.fillStyle = p.cielo[0];
  c.fillRect(g.izq, g.top, g.der - g.izq, HORIZONTE + 90 - g.top);
  const cortes = [0, 0.2, 0.42, 0.62, 0.8, 0.93];
  for (let i = 1; i < 6; i++) {
    c.save();
    c.translate(Math.sin(t / 19 + i) * 26, lerp(g.top, HORIZONTE, cortes[i]));
    c.fillStyle = p.cielo[i];
    c.fill(FRANJAS[i]);
    c.restore();
  }
}

function nubes(c, p, g, t, cuales) {
  c.lineCap = 'round';
  for (const i of cuales) {
    const { x, k, v, barras } = NUBES[i];
    const largo = g.der - g.izq + 700;
    const cx = g.izq - 350 + ((((x + t * v - g.izq + 350) % largo) + largo) % largo);
    const cy = i === 0 ? 236 : lerp(g.top, HORIZONTE, k);
    if (g.textos.some(([a, b, x2, y2]) => cx + 280 > a && cx - 60 < x2 && cy + 40 > b && cy - 12 < y2)) continue;
    for (const [color, baja] of [[p.nubeSombra, 4], [p.nube, 0]]) {
      c.strokeStyle = color;
      for (const [bx, by, l, w] of barras) {
        c.lineWidth = w;
        c.beginPath();
        c.moveTo(cx + bx, cy + by + baja);
        c.lineTo(cx + bx + l, cy + by + baja);
        c.stroke();
      }
    }
  }
}

function sol(c, p, g, t) {
  const sube = sale(tramo(t, ...SOL));
  if (!sube) return;
  const [x, r] = [CUMBRE[0], g.sol.r];
  const y = lerp(HORIZONTE + r, g.sol.y, sube);
  const abre = sale(tramo(t, SOL[0] + 0.9, SOL[1] + 1));
  if (abre) {
    // few and uneven, in the tone of the sky: light through mist
    const giro = t * 0.035 + sale(tramo(t, SOL[0], SUELTA)) * 0.9;
    const largo = lerp(r, g.lejos, abre);
    c.fillStyle = p.rayo;
    c.beginPath();
    for (const [a, b] of RAYOS) {
      c.moveTo(x, y);
      c.lineTo(x + Math.cos(a + giro) * largo, y + Math.sin(a + giro) * largo);
      c.lineTo(x + Math.cos(b + giro) * largo, y + Math.sin(b + giro) * largo);
    }
    c.fill();
  }
  const late = 1 + Math.sin(t * 1.1) * 0.012;
  const disco = (radio, color, dx = 0) => { c.fillStyle = color; c.beginPath(); c.arc(x + dx, y + dx, radio, 0, TAU); c.fill(); };
  disco(r * lerp(1, 1.24, abre) * late, p.halo);
  disco(r, p.solLuz);
  c.save();
  c.beginPath();
  c.arc(x, y, r, 0, TAU);
  c.clip();
  disco(r, p.sol, r * 0.035);
  c.restore();
}

function monte(c, p) {
  c.fillStyle = p.fuji;
  c.fill(FUJI);
  c.fillStyle = p.fujiSombra;
  c.fill(FUJI_SOMBRA);
  c.save();
  c.clip(FUJI);
  c.fillStyle = p.bosque;
  c.fill(BOSQUE);
  c.restore();
  c.fillStyle = p.nieve;
  c.fill(NIEVE);
  c.fillStyle = p.nieveSombra;
  c.fill(NIEVE_SOMBRA);
}

function lomas(c, p, g, t, radio) {
  c.fillStyle = p.loma;
  c.fill(LOMAS);
  for (const { x, y, k, d, copa } of CEREZOS) {
    // each one blooms a moment after the colour gets there
    const florece = t >= FIN ? 1 : tramo(t, 3 + d / 420, 3.9 + d / 420);
    // no tree behind what is written
    if (radio < d || g.textos.some(([a, b, x2, y2]) => x + 52 * k > a && x - 52 * k < x2 && y > b && y - 82 * k < y2)) continue;
    c.save();
    c.translate(x, y);
    c.scale(k, k);
    c.fillStyle = p.tronco;
    c.fill(TRONCO);
    if (florece) {
      const s = rebote(florece);
      c.translate(0, -30);
      c.rotate(Math.sin(t * 0.8 + x) * 0.02);
      c.scale(s, s);
      c.translate(0, 30);
      for (let i = 0; i < 3; i++) { c.fillStyle = p.copa[i]; c.fill(copa[i]); }
    }
    c.restore();
  }
  c.fillStyle = p.loma2;
  c.fill(LOMAS_2);
}

/** 1 in the open, less towards what is written: by night a bright thing behind light letters would eat them. */
const libre = (g, x, y, piso = g.noche ? 0.06 : 0.34) => {
  let cerca = 1;
  for (const [a, b, x2, y2] of g.textos) cerca = Math.min(cerca, (Math.hypot(Math.max(a - x, 0, x - x2), Math.max(b - y, 0, y - y2)) - 8) / 44);
  cerca = Math.max(0, cerca);
  return piso + (1 - piso) * cerca;
};

/** Where each one opens. On a phone, the two clear patches: next to the number, and between the form and the monkeys. */
function lugar(g, i, { x, y, r }) {
  if (!g.alto) return [lerp(...g.fuegos.x, x), lerp(...g.fuegos.y, y), g.fuegos.r * r];
  if (i === FUEGOS.length - 1) return [500, 58, 140];
  return i % 2 ? [lerp(g.der - 210, g.der - 70, x), g.top * 0.66 + y * 40, 96 * r] : [lerp(455, 610, x), 66 + y * 44, 84 * r];
}

function fuegos(c, p, g, t, noche) {
  c.lineCap = 'round';
  for (const [i, fuego] of FUEGOS.entries()) {
    const { t: t0, r, tipo, tono } = fuego;
    const dura = tipo === 'sauce' ? 2.7 : 1.7;
    const q = (t - t0) / dura;
    const [cx, cy, radio] = lugar(g, i, fuego);
    const [color, claro] = p.fuego[tono];
    if (q < 0) {
      // the spark that goes up
      const s = tramo(t, t0 - 0.75, t0);
      if (!s) continue;
      const de = lerp(300, cy, sale(Math.max(0, s - 0.16)));
      const a = lerp(300, cy, sale(s));
      c.strokeStyle = claro;
      c.globalAlpha = libre(g, cx, a);
      c.lineWidth = 3.4;
      c.beginPath();
      c.moveTo(cx, de);
      c.lineTo(cx, a);
      c.stroke();
      c.globalAlpha = 1;
      continue;
    }
    if (q >= 1) continue;
    const e = 1 - (1 - q) ** 3.4;
    const cae = 34 * r * q * q;
    const vive = 1 - tramo(q, 0.5, 1) ** 1.5;
    if (noche) {
      c.globalCompositeOperation = 'lighter';
      c.globalAlpha = 0.34 * vive * tramo(q, 0, 0.16) * lerp(0.3, 1, libre(g, cx, cy));
      const d = radio * 2.7;
      c.drawImage(brillo(color), cx - d / 2, cy - d / 2, d, d);
      c.globalCompositeOperation = 'source-over';
    }
    const trazos = (cuantos, desde, hasta, forma, tinta, grueso, gira = 0) => {
      c.strokeStyle = tinta;
      c.lineWidth = Math.max(0.6, grueso * (0.35 + 0.65 * vive));
      const tandas = [[], [], [], []];
      for (let j = 0; j < cuantos; j++) {
        const a = (j / cuantos) * TAU + gira + i;
        const k = radio * forma(a - i);
        const [x1, y1, x2, y2] = [cx + Math.cos(a) * k * desde, cy + Math.sin(a) * k * desde + cae * desde, cx + Math.cos(a) * k * hasta, cy + Math.sin(a) * k * hasta + cae * hasta];
        tandas[Math.round(Math.min(libre(g, x2, y2), libre(g, x1, y1)) * 3)].push(x1, y1, x2, y2);
      }
      for (const [nivel, puntos] of tandas.entries()) {
        if (!puntos.length) continue;
        c.globalAlpha = vive * [g.noche ? 0.07 : 0.34, 0.4, 0.7, 1][nivel];
        c.beginPath();
        for (let j = 0; j < puntos.length; j += 4) { c.moveTo(puntos[j], puntos[j + 1]); c.lineTo(puntos[j + 2], puntos[j + 3]); }
        c.stroke();
      }
    };
    const redondo = () => 1;
    if (tipo === 'flor') {
      // five petals with their notch: a cherry blossom
      const flor = (a) => { const u = Math.abs((((a / TAU) * 5 + 0.25) % 1) * 2 - 1); return 0.56 + 0.44 * Math.sqrt(1 - u * u) - 0.13 * Math.max(0, 1 - u * 5); };
      trazos(60, e * (0.3 + 0.52 * q), e * 0.97, flor, color, 4.2);
      trazos(60, e * 0.995, e, flor, claro, 6.4);
      trazos(15, e * 0.1, e * 0.3, redondo, claro, 3.4);
    } else if (tipo === 'bola') {
      trazos(28, e * (0.45 + 0.42 * q), e * 0.95, redondo, color, 4);
      trazos(28, e, e * 1.002, redondo, claro, 8);
      trazos(18, e * 0.6, e * 0.602, redondo, claro, 6.4, 0.1);
      trazos(10, e * 0.3, e * 0.302, redondo, color, 5.6, 0.2);
    } else {
      c.strokeStyle = color;
      c.globalAlpha = vive;
      c.lineWidth = 3.6 * (0.4 + 0.6 * vive);
      const punto = (a, s) => [cx + Math.cos(a) * radio * s * 0.86, cy + Math.sin(a) * radio * s * 0.62 + radio * 0.78 * s * s * q];
      for (let j = 0; j < 34; j++) {
        const a = (j / 34) * TAU;
        c.globalAlpha = vive * libre(g, ...punto(a, e * 0.7));
        c.beginPath();
        for (let s = 0; s <= 6; s++) {
          const [px, py] = punto(a, e * lerp(0.2 + q * 0.3, 1, s / 6));
          if (s) c.lineTo(px, py); else c.moveTo(px, py);
        }
        c.stroke();
      }
      c.fillStyle = claro;
      c.beginPath();
      for (let j = 0; j < 34; j++) {
        const [px, py] = punto((j / 34) * TAU, e);
        if (libre(g, px, py) > 0.7) { c.moveTo(px + 4, py); c.arc(px, py, 4 * vive + 0.4, 0, TAU); }
      }
      c.fill();
    }
    c.globalAlpha = 1;
  }
}

/** A soft round light, drawn once for each colour. */
const luces = new Map();
function brillo(color) {
  if (luces.has(color)) return luces.get(color);
  const lienzo = document.createElement('canvas');
  lienzo.width = lienzo.height = 128;
  const c = lienzo.getContext('2d');
  const luz = c.createRadialGradient(64, 64, 0, 64, 64, 64);
  luz.addColorStop(0, `${color}ff`);
  luz.addColorStop(0.35, `${color}66`);
  luz.addColorStop(1, `${color}00`);
  c.fillStyle = luz;
  c.fillRect(0, 0, 128, 128);
  luces.set(color, lienzo);
  return lienzo;
}

function faroles(c, g, t) {
  const calma = t > FIN + 12;
  const llegan = calma ? tramo(t, FIN + 12, FIN + 16) : 1;
  for (const [i, { x, t: t0, v, k, fase }] of FAROLES.entries()) {
    let y;
    if (calma) {
      if (i >= 6) break;
      const alto = 380 - g.top;
      y = 350 - ((t * v * 0.32 + i * (alto / 6)) % alto);
    } else {
      if (t < t0) continue;
      y = 350 - (t - t0) * v * (g.alto ? 1.5 : 1);
    }
    if (y < g.top - 40) continue;
    const px = lerp(g.fuegos.x[0] - (g.alto ? 0 : 200), g.der, x) + Math.sin(t * 0.7 + fase) * 12;
    c.save();
    c.translate(px, y);
    c.globalAlpha = libre(g, px, y) * llegan;
    c.globalCompositeOperation = 'lighter';
    c.drawImage(brillo('#ff9a3c'), -52 * k, -48 * k, 104 * k, 104 * k);
    c.globalCompositeOperation = 'source-over';
    c.rotate(Math.sin(t * 0.9 + fase) * 0.09);
    c.scale(k, k);
    c.fillStyle = '#f2683a'; c.fill(FAROL.papel);
    c.fillStyle = '#ffd27a'; c.fill(FAROL.luz);
    c.fillStyle = '#7c2442'; c.fill(FAROL.base);
    c.restore();
  }
}

function grullas(c, g, t) {
  // once in the show, and then every now and then
  const q = t < FIN + 12 ? (t - 7.4) / 5.4 : ((t - 70) % 48) / 11;
  if (q < 0 || q > 1.25) return;
  for (const [i, [dx, dy]] of [[0, 0], [84, -30], [92, 38], [176, -56], [190, 78]].entries()) {
    const x = lerp(g.der + 60, g.izq - 320, q) + dx * g.grulla;
    const y = lerp(...g.vuelo, q) + dy * g.grulla + Math.sin(t * 1.4 + i) * 5;
    const bate = Math.sin(t * 5.4 - i * 0.9);
    c.save();
    c.translate(x, y - bate * 3);
    c.globalAlpha = libre(g, x, y, 0.06);
    c.scale(-g.grulla * 0.92, g.grulla * 0.92);
    c.rotate(-0.12);
    const ala = (lejos) => {
      c.save();
      c.translate(lejos ? 9 : 0, -3);
      c.scale(1, lerp(-0.45, 1, (bate + 1) / 2) * (lejos ? 0.9 : 1));
      c.fillStyle = lejos ? '#ead3cc' : '#fffaf2'; c.fill(GRULLA.ala);
      c.fillStyle = '#2b2430'; c.fill(GRULLA.punta);
      c.restore();
    };
    c.strokeStyle = '#2b2430'; c.lineWidth = 2.4; c.lineCap = 'round';
    c.beginPath(); c.moveTo(-26, 2); c.lineTo(-62, 9); c.moveTo(-26, 4); c.lineTo(-60, 13); c.stroke();
    ala(true);
    c.fillStyle = '#fffaf2'; c.fill(GRULLA.cuerpo);
    c.fillStyle = '#2b2430'; c.fill(GRULLA.negro); c.fill(GRULLA.pico);
    c.fillStyle = '#e10600'; c.fill(GRULLA.roja);
    ala(false);
    c.restore();
  }
}

function petalos(c, p, g, t, frente, cuantos, escala) {
  const uno = (x, y, giro, vuelta, k, tono, alfa) => {
    if (y > 650 || y < g.top - 20 || x < g.izq - 20 || x > g.der + 20) return;
    // never in front of their faces
    if (frente) alfa *= tramo(Math.hypot((x - 600) / (265 + g.pileta), (y - 318) / 135), 0.95, 1.2);
    if (alfa <= 0.02) return;
    const m = g.dpr * g.s;
    const a = m * k * Math.cos(giro);
    const b = m * k * Math.sin(giro);
    const v = 0.3 + 0.7 * Math.abs(Math.cos(vuelta));
    c.setTransform(a, b, -b * v, a * v, g.dpr * (g.x + x * g.s), g.dpr * (g.y + y * g.s));
    c.globalAlpha = alfa * libre(g, x, y);
    c.fillStyle = p.petalo[tono];
    c.fill(PETALO);
  };
  if (t > ERUPCION && t < ERUPCION + 22) {
    for (let i = 0; i < cuantos; i++) {
      const q = VENTISCA[i];
      if (q.frente !== frente) continue;
      const s = t - q.t;
      if (s < 0) continue;
      const abre = 1 - Math.exp(-1.7 * s);
      const x = CUMBRE[0] + q.w * g.abre * abre + q.viento * s + Math.sin(s * 1.7 + q.fase) * q.va * abre;
      const y = CUMBRE[1] - q.h * g.chorro * abre + q.cae * s * tramo(s, 0.2, 1.5);
      uno(x, y, q.fase + q.giro * s, q.fase + s * 3.1, q.k * escala, q.tono, tramo(s, 0, 0.15));
    }
  }
  const llegan = tramo(t, 9, 13);
  if (llegan) {
    const alto = 720 - g.top;
    const largo = g.der - g.izq + 60;
    for (let i = 0; i < (g.alto ? 14 : 22); i++) {
      const q = QUEDAN[i];
      if (q.frente !== frente) continue;
      const y = g.top - 30 + ((q.y * alto + q.cae * t) % alto);
      const x = g.izq - 30 + ((((q.x * largo + q.viento * t) % largo) + largo) % largo) + Math.sin(t * 0.9 + q.fase) * q.va;
      uno(x, y, q.fase + q.giro * t, q.fase + t * 1.6, q.k * escala, q.tono, llegan);
    }
  }
  c.globalAlpha = 1;
}

function carpas(c, g, t) {
  for (const { t: t0, x, lado, alto, tono } of SALTOS) {
    const q = (t - t0) / 1.45;
    if (q < 0 || q > 1.35) continue;
    const en = (s) => [x + Math.sign(x - 600) * g.pileta + lado * (s - 0.5) * 62, 418 - alto * 4 * s * (1 - s)];
    c.save();
    c.beginPath();
    c.rect(200 - g.pileta, -400, 800 + 2 * g.pileta, 795);
    c.clip();
    if (q < 1) {
      const [px, py] = en(q);
      const [ax, ay] = en(q + 0.02);
      c.translate(px, py);
      c.rotate(Math.atan2(ay - py, ax - px));
      c.scale(0.94, 0.94 * lado);
      const cola = Math.sin(t * 15) * 0.28;
      const [base, mancha, aleta] = tono ? ['#ffb23e', '#f0432e', '#ffd99a'] : ['#fff7ec', '#e8341f', '#ffd3c4'];
      c.save(); c.translate(-40, 0); c.rotate(cola); c.translate(40, 0); c.fillStyle = aleta; c.fill(KOI.cola); c.restore();
      c.fillStyle = aleta; c.fill(KOI.aletas);
      c.fillStyle = base; c.fill(KOI.cuerpo);
      c.fillStyle = mancha; c.fill(KOI.manchas);
      c.fillStyle = '#26161a'; c.beginPath(); c.arc(38, -5, 2.6, 0, TAU); c.arc(38, 6, 2.6, 0, TAU); c.fill();
    }
    c.restore();
    // drops, on the way out and on the way in
    c.fillStyle = '#e9fdff';
    for (const [de, cx] of [[0.02, en(0)[0]], [0.95, en(1)[0]]]) {
      const s = (q - de) * 1.45;
      if (s < 0 || s > 0.75) continue;
      c.beginPath();
      for (let i = 0; i < 9; i++) {
        const gx = cx + (i - 4) * 17 * s * 2.2;
        const gy = 390 - (150 + ((i * 37) % 80)) * s * 1.5 + 420 * s * s;
        const r = 5.4 * (1 - s) * (0.6 + ((i * 7) % 5) / 6);
        if (gy < 394) { c.moveTo(gx + r, gy); c.arc(gx, gy, r, 0, TAU); }
      }
      c.fill();
    }
  }
}

/* ——— The clock ——— */

/**
 * `al.alcance(radio, todo)`: how far the colour got, for the pool and the ground. `al.suelta()`: the hug can end.
 * `al.fin()`: the show is over. `al.gris()`: back in grey, all cleaned up.
 */
export function crearColor({ portada, escena, atras, delante, textos, al, abre = () => 0 }) {
  const quieto = matchMedia('(prefers-reduced-motion: reduce)');
  const lienzos = [atras, delante];
  const [ca, cd] = lienzos.map((x) => x.getContext('2d'));
  let fase = 'nada';                    // nada, show, calma, vuelta
  let t = 0;
  let parte = 0;                        // how much is in colour
  let dura = VUELTA;
  let despues = null;                   // what to do once it is grey again
  let g = null;
  let cuadro = 0;
  let antes = 0;
  let pintado = 0;
  let medido = 0;
  let aLaVista = true;
  let timer = 0;
  let ausente = 0;

  function mide() {
    const caja = portada.getBoundingClientRect();
    const m = escena.getScreenCTM();
    if (!m || !caja.width) return;
    const dpr = Math.min(2, devicePixelRatio || 1);
    const [w, h] = [Math.round(caja.width), Math.round(caja.height)];
    const s = m.a;
    const [x, y] = [m.e - caja.left, m.f - caja.top];
    const top = -y / s;
    const alto = top < -150;            // the text is above the scene: the sky goes up behind it
    g = {
      w, h, dpr, s, x, y, top, alto, izq: -x / s - 4, der: (w - x) / s + 4,
      sol: alto ? { y: 118, r: 158 } : { y: 176, r: 146 },
      fuegos: { x: [alto ? -x / s + 30 : 250, (w - x) / s - 30], y: [58, 206], r: 92 },
      vuelo: alto ? [-10, top * 0.6] : [150, 34],
      grulla: alto ? 1.05 : 0.86,
      abre: alto ? 640 : 760,
      pileta: abre(),                   // how much wider the pool is, for more than two
      chorro: alto ? Math.min(620, 160 - top * 0.8) : 210,
    };
    g.lejos = Math.hypot(Math.max(CUMBRE[0] - g.izq, g.der - CUMBRE[0]), g.sol.y - top) * 1.1;
    g.maximo = Math.hypot(Math.max(ORIGEN[0] - g.izq, g.der - ORIGEN[0]), Math.max(ORIGEN[1] - top, 640 - ORIGEN[1])) * 1.09 + 10;
    g.textos = textos().map((r) => [(r.left - caja.left - 8 - x) / s, (r.top - caja.top - 5 - y) / s, (r.right - caja.left + 8 - x) / s, (r.bottom - caja.top + 5 - y) / s]);
    for (const lienzo of lienzos) {
      if (lienzo.width !== w * dpr || lienzo.height !== h * dpr) [lienzo.width, lienzo.height] = [w * dpr, h * dpr];
    }
  }

  function pinta() {
    if (!g) return;
    const noche = document.documentElement.dataset.theme === 'dark';
    const p = PALETA[noche ? 'dark' : 'light'];
    g.noche = noche;
    const radio = parte * g.maximo;
    const recorta = parte < 1;
    const limpia = (c) => {
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.clearRect(0, 0, c.canvas.width, c.canvas.height);
      c.setTransform(g.dpr * g.s, 0, 0, g.dpr * g.s, g.dpr * g.x, g.dpr * g.y);
    };
    limpia(cd);
    if (recorta) limpia(ca); else ca.setTransform(g.dpr * g.s, 0, 0, g.dpr * g.s, g.dpr * g.x, g.dpr * g.y);
    if (parte > 0) {
      const llega = recorta && new Path2D(borde(radio));
      for (const c of [ca, cd]) c.save();
      if (recorta) {
        for (const i of [0, 1, 2]) { ca.fillStyle = p.anillos[i]; ca.fill(new Path2D(borde(ancho(i, radio)))); }
        ca.clip(llega);
        cd.clip(llega);
      }
      const chico = g.w < 700;
      const cuantos = chico ? 90 : 190;
      cielo(ca, p, g, t);
      nubes(ca, p, g, t, [1, 2]);
      sol(ca, p, g, t);
      fuegos(ca, p, g, t, noche);
      monte(ca, p);
      nubes(ca, p, g, t, [0]);
      if (noche) faroles(ca, g, t); else grullas(ca, g, t);
      lomas(ca, p, g, t, recorta ? radio : Infinity);
      petalos(ca, p, g, t, false, cuantos, chico ? 1.35 : 1);
      carpas(cd, g, t);
      petalos(cd, p, g, t, true, cuantos, chico ? 1.7 : 1.25);
      for (const c of [ca, cd]) c.restore();
    }
    al.alcance(radio, !recorta);
  }

  const corre = () => { if (!cuadro && fase !== 'nada') { antes = 0; cuadro = requestAnimationFrame(paso); } };
  const para = () => { cancelAnimationFrame(cuadro); cuadro = 0; };

  function paso(ahora) {
    cuadro = 0;
    if (fase === 'nada' || !aLaVista || document.hidden) return;
    cuadro = requestAnimationFrame(paso);
    // calm needs half the frames
    if (fase === 'calma' && t > FIN + 9 && ahora - pintado < 31) return;
    const dt = antes ? Math.min(0.1, (ahora - antes) / 1000) : 0;
    antes = pintado = ahora;
    const t0 = t;
    t += dt;
    if (fase === 'show') {
      parte = alcanza(t);
      if (t0 < SUELTA && t >= SUELTA) al.suelta();
      if (t >= FIN) { fase = 'calma'; al.fin(); }
    }
    if (fase === 'vuelta') {
      parte = Math.max(0, parte - dt / dura);
      if (!parte) return termina();
    }
    if (ahora - medido > 700) { medido = ahora; mide(); }
    pinta();
  }

  /** Nobody is looking: no show for an empty room. Straight to how it has to end. */
  function nadieMira() {
    if (fase === 'vuelta') return termina();
    if (fase !== 'show' || quieto.matches) return;
    al.suelta();
    fase = 'calma';
    parte = 1;
    t = CALMA;
    pinta();
    al.fin();
  }

  /** Everything off, and the memory of the canvases given back. */
  function termina() {
    para();
    clearTimeout(timer);
    fase = 'nada';
    parte = 0;
    al.alcance(0, false);
    for (const lienzo of lienzos) { lienzo.width = lienzo.height = 0; lienzo.classList.remove('visible'); }
    g = null;
    al.gris();
    const sigue = despues;
    despues = null;
    sigue?.();
  }

  function prepara() {
    clearTimeout(timer);
    for (const lienzo of lienzos) lienzo.classList.add('visible');
    mide();
  }

  function pon() {
    despues = null;
    fase = 'calma';
    parte = 1;
    t = CALMA;
    prepara();
    pinta();
    if (!quieto.matches) corre();
  }

  function arranca() {
    al.empieza();
    if (quieto.matches) {
      pon();
      fase = 'show';
      timer = setTimeout(() => { al.suelta(); timer = setTimeout(() => { fase = 'calma'; al.fin(); }, 1400); }, 6500);
      return;
    }
    fase = 'show';
    t = parte = 0;
    prepara();
    corre();
  }

  function vuelve(rapido = false, sigue = null) {
    despues = sigue;
    if (fase === 'nada' || !aLaVista) return termina();
    clearTimeout(timer);
    if (quieto.matches) {
      fase = 'vuelta';
      for (const lienzo of lienzos) lienzo.classList.remove('visible');
      al.alcance(0, false);
      timer = setTimeout(termina, 1300);
      return;
    }
    dura = rapido ? 1.2 : VUELTA;
    fase = 'vuelta';
    corre();
  }

  new IntersectionObserver(([x]) => {
    aLaVista = x.isIntersecting;
    clearTimeout(ausente);
    if (aLaVista) corre();
    else { para(); ausente = setTimeout(nadieMira, 4000); }
  }).observe(portada);
  document.addEventListener('visibilitychange', () => (document.hidden ? para() : corre()));
  new ResizeObserver(() => { if (fase !== 'nada') { mide(); pinta(); } }).observe(portada);
  new MutationObserver(() => { if (fase !== 'nada' && parte) pinta(); }).observe(document.documentElement, { attributeFilter: ['data-theme'] });

  return {
    empieza: () => (parte ? vuelve(true, arranca) : arranca()),
    pon,
    vuelve: () => vuelve(),
    corta: () => { despues = null; termina(); },
    /** The pool was drawn again: it gets its colour back. */
    repinta() { if (fase !== 'nada') { mide(); pinta(); } },
    /** For looking at one moment. */
    ve(segundo) { para(); fase = 'show'; prepara(); t = segundo; parte = alcanza(t); pinta(); },
    get jugando() { return fase === 'show' || Boolean(despues); },
  };
}
