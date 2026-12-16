// La luz que el cuadro echa hacia adelante. El cuadro se mide como una grilla
// chica de emisores, cada uno con su color, y el piso junta lo que le llega de
// cada uno, con el labio del bisel que le tapa los de abajo al piso pegado al
// aparato. La geometría no cambia, así que los pesos se calculan una sola vez
// y cada cuadro es multiplicar y sumar. Todo en luz lineal. Puro, sin three:
// el modelo lo sube a una textura y a las luces del bisel.
import { G, GLYPHS, PALETTE, TONE, glyphAt, toneAt } from '../cells.js';

/** Los emisores: la grilla en la que se mide el cuadro (fila 0, arriba). */
export const EMIT = { cols: 12, rows: 8 };
/** El mapa del piso: columnas a lo ancho, filas del aparato hacia adelante. */
export const FLOOR = { cols: 48, rows: 32 };

const lin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const luma = (r, g, b) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

// cuánto de su celda pinta una letra: nada el espacio, poco la puntuación
const INK = new Float32Array(GLYPHS.length).fill(0.34);
INK[0] = 0;
for (const ch of '.,\'`:-~_"') INK[G[ch]] = 0.1;
for (const ch of '/\\|()!;^i+=') INK[G[ch]] = 0.2;

// la luz de un tono a cada brillo (el byte del buffer), con el fósforo que se
// satura hacia el blanco como en el renderer
const LEVELS = 256;
const TONES = 16;
const GLOWS = new Float32Array(TONES * LEVELS * 3);
for (const [name, id] of Object.entries(TONE)) {
  const tone = [1, 3, 5].map((i) => parseInt(PALETTE[name].slice(i, i + 2), 16) / 255);
  for (let b = 0; b < LEVELS; b++) {
    const v = b / 127.5;
    const hot = Math.max(v - 1, 0) * 0.4;
    for (let i = 0; i < 3; i++) GLOWS[(id * LEVELS + b) * 3 + i] = lin(Math.min(1, tone[i] * v + hot));
  }
}

const counts = new Uint32Array(EMIT.cols * EMIT.rows);

/**
 * Mide el cuadro en la grilla de celdas (en la CPU, sin leer la GPU): la luz
 * media de cada zona, [r, g, b] por emisor. El gris del vidrio no cuenta: no
 * ilumina. → out
 */
export function emitters(data, cols, rows, out) {
  out.fill(0);
  counts.fill(0);
  for (let r = 0; r < rows; r++) {
    const er = Math.floor((r * EMIT.rows) / rows) * EMIT.cols;
    for (let c = 0; c < cols; c++) {
      const e = er + Math.floor((c * EMIT.cols) / cols);
      counts[e]++;
      const k = (r * cols + c) * 4;
      const ink = INK[glyphAt(data, k)];
      if (!ink) continue;
      const g = (toneAt(data, k) * LEVELS + data[k + 1]) * 3;
      out[e * 3] += GLOWS[g] * ink;
      out[e * 3 + 1] += GLOWS[g + 1] * ink;
      out[e * 3 + 2] += GLOWS[g + 2] * ink;
    }
  }
  for (let e = 0; e < counts.length; e++) {
    const n = counts[e] || 1;
    out[e * 3] /= n;
    out[e * 3 + 1] /= n;
    out[e * 3 + 2] /= n;
  }
  return out;
}

/** La distancia al aparato de la fila v (0..1) del mapa: las filas se juntan cerca, donde está el borde de la sombra. */
export const floorDepth = (v, spanZ) => v * v * spanZ;

/**
 * Cuánto de cada emisor llega a cada punto del piso (emisor y piso mates).
 * `geo`, en unidades del modelo: halfW, halfH, y, z el cuadro; floorY el piso;
 * lipX, lipY, lipZ el labio del bisel (media boca, desde el centro del cuadro);
 * spanX, spanZ lo que mide el mapa, desde el centro hacia cada lado y desde el
 * frente hacia adelante.
 */
export function floorWeights({ halfW, halfH, y, z, floorY, lipX, lipY, lipZ, spanX, spanZ }) {
  const n = EMIT.cols * EMIT.rows;
  const out = new Float32Array(FLOOR.cols * FLOOR.rows * n);
  const area = (4 * halfW * halfH) / n;
  // la penumbra: cada emisor es un parche, no un punto
  const softX = halfW / EMIT.cols;
  const softY = halfH / EMIT.rows;
  for (let r = 0; r < FLOOR.rows; r++) {
    const dz = floorDepth((r + 0.5) / FLOOR.rows, spanZ) - z;
    const t = (lipZ - z) / dz; // dónde el rayo cruza el plano del labio
    for (let c = 0; c < FLOOR.cols; c++) {
      const px = (((c + 0.5) / FLOOR.cols) * 2 - 1) * spanX;
      const at = (r * FLOOR.cols + c) * n;
      for (let e = 0; e < n; e++) {
        const ex = ((((e % EMIT.cols) + 0.5) / EMIT.cols) * 2 - 1) * halfW;
        const ey = y + (1 - ((Math.floor(e / EMIT.cols) + 0.5) / EMIT.rows) * 2) * halfH;
        const dx = px - ex;
        const dy = ey - floorY;
        const r2 = dx * dx + dy * dy + dz * dz;
        const over = lipY - Math.abs(ey - dy * t - y);
        const beside = lipX - Math.abs(ex + dx * t);
        const open = smooth(-softY, softY, over) * smooth(-softX, softX, beside);
        out[at + e] = (open * dz * dy * area) / (Math.PI * r2 * r2);
      }
    }
  }
  return out;
}

/** La luz de los emisores sobre el piso: [r, g, b] por punto del mapa. → out */
export function shine(weights, e, out) {
  const texels = out.length / 3;
  for (let p = 0, w = 0; p < texels; p++) {
    let r = 0;
    let g = 0;
    let b = 0;
    for (let i = 0; i < e.length; i += 3, w++) {
      const k = weights[w];
      r += e[i] * k;
      g += e[i + 1] * k;
      b += e[i + 2] * k;
    }
    out[p * 3] = r;
    out[p * 3 + 1] = g;
    out[p * 3 + 2] = b;
  }
  return out;
}

const ADAPT = 0.82; // cuánto se acostumbra el ojo: 0, nada; 1, todo se ve igual
const DARK = 2e-4; // con menos que esto ya no se acostumbra más
const VIVID = 2; // cuánto se aviva un color lavado (las letras pálidas lo lavan al promediar); el que ya es vivo queda como está

/**
 * La exposición, en el lugar: agranda la luz del cuadro según lo que brilla
 * entero, así un canal oscuro se alcanza a ver y uno claro sigue siendo más
 * claro, y le aviva el color sin cambiar cuánto ilumina. → e
 */
export function expose(e) {
  let sum = 0;
  for (let i = 0; i < e.length; i += 3) sum += luma(e[i], e[i + 1], e[i + 2]);
  const gain = (sum / (e.length / 3) + DARK) ** -ADAPT;
  for (let i = 0; i < e.length; i += 3) {
    const l = luma(e[i], e[i + 1], e[i + 2]);
    // hasta donde el color da, sin que un canal quede negativo
    const min = Math.min(e[i], e[i + 1], e[i + 2]);
    const washed = min / (Math.max(e[i], e[i + 1], e[i + 2]) || 1);
    const k = l > min ? Math.min(1 + VIVID * washed * washed, l / (l - min)) : 1;
    for (let j = 0; j < 3; j++) e[i + j] = (l + (e[i + j] - l) * k) * gain;
  }
  return e;
}

const WHITE = [1, 0.98, 0.95]; // el de la raya y el punto, como en el vidrio
const FOCUS = 0.35; // la raya y el punto son más chicos que el cuadro, pero encandilan más

/**
 * Los emisores con el tubo a medio apagar o encender (powerCurve, signal.js):
 * la luz se junta donde está la imagen, se va al blanco y se apaga. → out
 */
export function collapse(e, { sx, sy, beam, white }, out) {
  out.fill(0);
  const k = beam * (sx * sy) ** FOCUS;
  if (k <= 0) return out;
  const { cols, rows } = EMIT;
  for (let r = 0; r < rows; r++) {
    const y = rows / 2 + (r + 0.5 - rows / 2) * sy - 0.5;
    const r0 = Math.floor(y);
    for (let c = 0; c < cols; c++) {
      const i = (r * cols + c) * 3;
      const x = cols / 2 + (c + 0.5 - cols / 2) * sx - 0.5;
      const c0 = Math.floor(x);
      const l = luma(e[i], e[i + 1], e[i + 2]);
      // lo que cae entre cuatro emisores se reparte
      for (let q = 0; q < 4; q++) {
        const tr = r0 + (q >> 1);
        const tc = c0 + (q & 1);
        const w = (1 - Math.abs(y - tr)) * (1 - Math.abs(x - tc)) * k;
        if (w <= 0) continue;
        const o = (tr * cols + tc) * 3;
        for (let j = 0; j < 3; j++) out[o + j] += (e[i + j] + (l * WHITE[j] - e[i + j]) * white) * w;
      }
    }
  }
  return out;
}

/** La luz media de una parte del cuadro: columnas y filas de emisores, sin la última. → [r, g, b] */
export function zone(e, c0, c1, r0, r1, out = [0, 0, 0]) {
  const n = (c1 - c0) * (r1 - r0);
  out.fill(0);
  for (let r = r0; r < r1; r++) {
    for (let c = c0; c < c1; c++) {
      for (let j = 0; j < 3; j++) out[j] += e[(r * EMIT.cols + c) * 3 + j] / n;
    }
  }
  return out;
}
