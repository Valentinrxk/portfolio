// Fur, drawn clump by clump. Each clump is a small curved petal; what makes it
// read as fur is the order (the top ones lie over the ones below, like roof
// tiles), the direction and the light, which always comes from the upper left.

export const TONOS = 6;
const LUZ = [-0.55, -0.835];

/** Repeatable randomness: the same monkey on every visit. */
export function azar(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const f = (n) => Math.round(n * 10) / 10;
const lerp = (a, b, t) => a + (b - a) * t;

/** One clump: rooted at x,y, pointing along `ang`, bent by `curva`. Thin at both ends, so no root shows. */
function mechon(x, y, ang, largo, ancho, curva) {
  const dx = Math.cos(ang);
  const dy = Math.sin(ang);
  const w = ancho / 2;
  const px = x + dx * largo - dy * curva;
  const py = y + dy * largo + dx * curva;
  const rx = x - dx * largo * 0.3;
  const ry = y - dy * largo * 0.3;
  const mx = x + dx * largo * 0.22;
  const my = y + dy * largo * 0.22;
  return (
    `M${f(rx)} ${f(ry)}` +
    `Q${f(mx - dy * w * 2)} ${f(my + dx * w * 2)} ${f(px)} ${f(py)}` +
    `Q${f(mx + dy * w * 1.8)} ${f(my - dx * w * 1.8)} ${f(rx)} ${f(ry)}Z`
  );
}

const luzDe = (nx, ny) => nx * LUZ[0] + ny * LUZ[1];

/** A closed shape under the fur, so nothing shows between clumps. */
const fondo = (puntos, tono) => `<path class="f${tono}" d="M${puntos.map(([x, y]) => `${f(x)} ${f(y)}`).join('L')}Z"/>`;

/** Layers of clumps turned into a few paths, one per tone and layer. */
function capas() {
  const lista = [];
  return {
    capa: () => lista.push(Array.from({ length: TONOS }, () => '')),
    pone(tono, d) {
      const i = Math.max(0, Math.min(TONOS - 1, Math.round(tono * (TONOS - 1))));
      lista.at(-1)[i] += d;
    },
    svg: () => lista.map((tonos) => tonos.map((d, i) => (d ? `<path class="f${i}" d="${d}"/>` : '')).join('')).join(''),
  };
}

/** Fur around a face: rings that open outwards, the inner ones on top. `hasta` and `desde` give the radius by angle. */
export function melena({ seed, cx, cy, desde, hasta, anillos = 9, largo = 24, ancho = 7, claro = 0, caida = 0.18, arco = [0, Math.PI * 2], base = 0 }) {
  const r = azar(seed);
  const c = capas();
  for (let k = 0; k < anillos; k++) {
    c.capa();
    const t = 1 - k / (anillos - 1);
    const n = Math.round((lerp(46, 74, t) * (9 / ancho) * (arco[1] - arco[0])) / (Math.PI * 2));
    for (let i = 0; i < n; i++) {
      const a = arco[0] + ((i + r() * 0.8 + (k % 2) / 2) / n) * (arco[1] - arco[0]);
      const radio = lerp(desde(a), hasta(a) - largo * 0.55, t) + (r() - 0.5) * 5;
      const nx = Math.cos(a);
      const ny = Math.sin(a);
      // it falls a little at the sides, as hair does
      const ang = a + Math.cos(a) * caida * (1 + t) + (r() - 0.5) * 0.34;
      const tono = 0.47 + claro + luzDe(nx, ny) * 0.33 - t * t * 0.24 + (r() - 0.5) * 0.34;
      c.pone(tono, mechon(cx + nx * radio, cy + ny * radio, ang, largo * (0.8 + r() * 0.5), ancho * (0.75 + r() * 0.5), (r() - 0.5) * 9));
    }
  }
  const orilla = (a) => (hasta(a) - largo * 0.6) * (base ? 1 : 0);
  return (base ? fondo(Array.from({ length: 48 }, (_, i) => [cx + Math.cos((i / 48) * Math.PI * 2) * orilla((i / 48) * Math.PI * 2), cy + Math.sin((i / 48) * Math.PI * 2) * orilla((i / 48) * Math.PI * 2)]), base) : '') + c.svg();
}

/** Fur hanging over a body: rows from the bottom up. `ancho(t)` is the half width, t from 0 (top) to 1. */
export function manto({ seed, cx, arriba, abajo, medio, filas = 14, paso = 8, largo = 26, claro = 0, pecho = 0.2, abre = 0.55 }) {
  const r = azar(seed);
  const c = capas();
  for (let k = filas; k >= 0; k--) {
    c.capa();
    const t = k / filas;
    const half = medio(t);
    const n = Math.max(4, Math.round((half * 2) / paso));
    for (let i = 0; i <= n; i++) {
      const u = Math.max(-1, Math.min(1, ((i + (k % 2) / 2) / n) * 2 - 1 + (r() - 0.5) * 0.12));
      const y = lerp(arriba, abajo, t) + (r() - 0.5) * 8 - (1 - u * u) * 6;
      const ang = Math.PI / 2 - u * abre + (r() - 0.5) * 0.3;
      const centro = Math.max(0, 1 - Math.abs(u) * 2.1);
      const tono = 0.42 + claro + luzDe(u, -0.35) * 0.4 + centro * pecho - t * 0.1 + (r() - 0.5) * 0.3;
      c.pone(tono, mechon(cx + u * (half - 6), y, ang, largo * (0.8 + r() * 0.5), 8 * (0.75 + r() * 0.5), (r() - 0.5) * 8));
    }
  }
  const lado = (s) => Array.from({ length: 13 }, (_, i) => [cx + s * (medio(i / 12) - 8), lerp(arriba, abajo, i / 12)]);
  return fondo([...lado(1), ...lado(-1).reverse()], 1) + c.svg();
}

/** Fur along a limb: from the wrist up to the shoulder, always pointing at the hand. */
export function brazo({ seed, puntos: [p0, p1, p2, p3], grosor: [g0, g1], filas = 13, largo = 22, claro = 0 }) {
  const r = azar(seed);
  const c = capas();
  const at = (t) => [0, 1].map((i) => (1 - t) ** 3 * p0[i] + 3 * (1 - t) ** 2 * t * p1[i] + 3 * (1 - t) * t * t * p2[i] + t ** 3 * p3[i]);
  for (let k = filas; k >= 0; k--) {
    c.capa();
    const t = k / filas;
    const [x, y] = at(t);
    const [x2, y2] = at(Math.min(1, t + 0.02));
    const [x1, y1] = at(Math.max(0, t - 0.02));
    const dir = Math.atan2(y2 - y1, x2 - x1);
    const half = lerp(g0, g1, t) / 2;
    const n = Math.round(half / 2.8);
    for (let i = 0; i <= n; i++) {
      const u = (i / n) * 2 - 1 + (r() - 0.5) * 0.2;
      const nx = -Math.sin(dir) * u;
      const ny = Math.cos(dir) * u;
      const tono = 0.47 + claro + luzDe(nx, ny) * 0.4 + (r() - 0.5) * 0.3;
      c.pone(tono, mechon(x + nx * (half - 3), y + ny * (half - 3), dir + u * 0.42 + (r() - 0.5) * 0.25, largo * (0.8 + r() * 0.45), 7.5 * (0.75 + r() * 0.5), (r() - 0.5) * 6));
    }
  }
  const lado = (s) =>
    Array.from({ length: 11 }, (_, i) => {
      const t = i / 10;
      const [x1, y1] = at(Math.max(0, t - 0.02));
      const [x2, y2] = at(Math.min(1, t + 0.02));
      const [x, y] = at(t);
      const d = Math.hypot(x2 - x1, y2 - y1) || 1;
      const half = (lerp(g0, g1, t) / 2 - 3) * s;
      return [x - ((y2 - y1) / d) * half, y + ((x2 - x1) / d) * half];
    });
  return fondo([...lado(1), ...lado(-1).reverse()], 1) + c.svg();
}
