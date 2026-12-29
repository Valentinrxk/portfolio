// Soft fur: big round shapes with a few tufts on the edge, in three tones that hardly differ. The light comes from
// the upper left. The page gives each tone a thick line of its own colour, which is what rounds the tips.

const TAU = Math.PI * 2;

/** Repeatable randomness: the same drawing on every visit. */
export function azar(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const n = (v) => Math.round(v * 10) / 10;
const xy = ([x, y]) => `${n(x)} ${n(y)}`;

/** Something of one tone, 0 the darkest. Everything goes in one path and turns the same way, so nothing cuts holes. */
export const tono = (k, d) => `<path class="f${Math.max(0, Math.min(5, k))}" d="${d}"/>`;

/** One tuft: rooted at x,y, wide there, pointing along `ang`. `curva` bends its tip. */
export function mecha(x, y, ang, largo, ancho, curva = 0) {
  const c = Math.cos(ang);
  const s = Math.sin(ang);
  const w = ancho / 2;
  const q = (u, v) => xy([x + c * u - s * v, y + s * u + c * v]);
  return `M${q(-w, -w * 0.9)}L${q(0, -w)}Q${q(largo * 0.62, -w * 0.72 + curva * 0.5)} ${q(largo, curva)}Q${q(largo * 0.42, w * 0.72 + curva * 0.5)} ${q(0, w)}L${q(-w, w * 0.9)}Z`;
}

/** A closed soft line. `radio` gives how far it is from the centre by angle (0 right, π/2 down). */
export function redondo(radio, cx = 0, cy = 0, pasos = 20) {
  const punto = (i) => [cx + Math.cos((i / pasos) * TAU) * radio((i / pasos) * TAU), cy + Math.sin((i / pasos) * TAU) * radio((i / pasos) * TAU)];
  const medio = (i) => { const [a, b] = [punto(i), punto(i + 1)]; return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; };
  let d = `M${xy(medio(-1))}`;
  for (let i = 0; i < pasos; i++) d += `Q${xy(punto(i))} ${xy(medio(i))}`;
  return `${d}Z`;
}

/** A tuft on the edge of a round shape. */
export const enBorde = (radio, a, ang, largo, ancho, curva = 0) => mecha(Math.cos(a) * (radio(a) - 4), Math.sin(a) * (radio(a) - 4), ang, largo, ancho, curva);

/** Cuts across a limb that follows a curve: the centre, the way out and half the width, from 0 to `hasta`. */
export function cortes({ puntos: [p0, p1, p2, p3], grosor: [g0, g1] }, veces, hasta = 1, desde = 0) {
  const en = (t) => [0, 1].map((i) => (1 - t) ** 3 * p0[i] + 3 * (1 - t) ** 2 * t * p1[i] + 3 * (1 - t) * t * t * p2[i] + t ** 3 * p3[i]);
  return Array.from({ length: veces }, (_, i) => {
    const t = desde + (i / (veces - 1)) * (hasta - desde);
    const [x1, y1] = en(Math.max(0, t - 0.03));
    const [x2, y2] = en(Math.min(1, t + 0.03));
    const largo = Math.hypot(x2 - x1, y2 - y1) || 1;
    return { c: en(t), n: [-(y2 - y1) / largo, (x2 - x1) / largo], h: (g0 + (g1 - g0) * t) / 2 };
  });
}
/** One side of those cuts, `aire` further out than the fur: `lado` 1 or -1, or a fraction to stay inside. */
export const orilla = (lista, lado, aire = 0) => lista.map(({ c, n: [x, y], h }) => [c[0] + x * (h + aire) * lado, c[1] + y * (h + aire) * lado]);
/** The same points as a soft line, going on from the first one. */
export const suave = (puntos) => puntos.slice(1, -1).map((a, i) => {
  const b = puntos[i + 2];
  return `Q${xy(a)} ${xy(i === puntos.length - 3 ? b : [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2])}`;
}).join('');
/** A limb: both sides, and a round shoulder. */
export function manguito(lista, aire = 0) {
  const [ida, vuelta] = [orilla(lista, -1, aire), orilla(lista, 1, aire).reverse()];
  const r = n(lista[0].h + aire);
  return `M${xy(ida[0])}${suave(ida)}L${xy(vuelta[0])}${suave(vuelta)}A${r} ${r} 0 0 1 ${xy(ida[0])}Z`;
}

/** The body, sitting: a soft pear with its feet at 0. `aire`: how much wider. */
export function silueta(w, aire = 0) {
  const x = (v) => n(v * w + Math.sign(v) * aire);
  return `M${x(46)}-150C${x(72)}-134 ${x(90)}-84 ${x(86)}-42C${x(83)}-10 ${x(48)} ${aire} 0 ${aire}S${x(-83)}-10 ${x(-86)}-42C${x(-90)}-84 ${x(-72)}-134 ${x(-46)}-150Z`;
}
