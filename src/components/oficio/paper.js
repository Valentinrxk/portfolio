import { createFall } from './fall.js';

// La física del papel continuo, sin three: una grilla de puntos que no se
// estira, que sale de una ranura, recuerda sus dobleces, siente el aire y se
// puede arrancar. Las unidades son px de página: x a la derecha, y hacia
// arriba, z hacia quien mira. El origen es el centro de la ranura.
//
// La fila 0 es el borde de abajo (lo primero que sale) y la ny, el de arriba.
// `fed` es cuánto papel salió: las filas que todavía no salieron viajan rígidas
// por adentro de la impresora y, al cruzar la ranura, quedan sueltas.

const GRAVITY = 2600; // px/s²; más lento que el real, para que se vea caer
const AIR_FACE = 3.4; // cuánto lo frena el aire de cara, por segundo
const AIR_EDGE = 0.5; // y de canto: por eso planea
const ITERATIONS = 16;
const EXIT = 0.62; // rad: sale inclinado hacia adelante
const FOLD = 0.17; // cuánto sale cada doblez, en paneles
const FOLD_STIFF = 0.25;
const FOLD_PASSES = 3;
const BEND_PASSES = 6;
const BACK = -38; // la página está un poco más atrás que la ranura
const SHEET_STIFF = 0.16;
const SHEAR_STIFF = 0.5;
const GRIP_STIFF = 0.5; // agarrado se tensa
const TAUT = 0.22; // qué tan rápido se pone tiesa
const DT_MAX = 1 / 60;

// El ritmo de la impresora: cada renglón avanza de un tirón y espera al cabezal
export const LINE = 26; // px
export const LINE_S = 0.085;
const LINE_MOVE = 0.7; // la parte del renglón en que el papel avanza

/** Cuánto papel salió a los t segundos de imprimir `l` px, desde `from`. */
export function feedAt(t, l, from = 0) {
  const n = Math.floor(t / LINE_S);
  const p = Math.min(1, (t / LINE_S - n) / LINE_MOVE);
  return Math.min(l, from + (n + p * p * (3 - 2 * p)) * LINE);
}

/** Lo que tarda en imprimirse. */
export const feedTime = (l, from = 0) => Math.ceil((l - from) / LINE) * LINE_S;

/**
 * createPaper({ w, l, nx, ny, folds }) → la hoja.
 * w × l en px, nx × ny celdas, `folds` paneles. `pos` son los puntos (x, y, z)
 * en el orden de index(i, j). `wind` es la velocidad del aire, en px/s.
 */
export function createPaper({ w, l, nx = 18, ny = 40, folds = 3 }) {
  const cols = nx + 1;
  const rows = ny + 1;
  const count = cols * rows;
  const h = l / ny;
  const cw = w / nx;
  const pos = new Float32Array(count * 3);
  const prev = new Float32Array(count * 3);
  const vel = new Float32Array(count * 3);
  const free = new Uint8Array(count); // 1: suelta; 0: todavía adentro
  const normal = new Float32Array(count * 3);
  const index = (i, j) => j * cols + i;
  const slotX = (i) => -w / 2 + i * cw;

  // los vínculos, de arriba hacia abajo: así la tensión baja en una pasada
  const links = [];
  for (let j = ny; j >= 0; j--) {
    for (let i = 0; i < cols; i++) {
      if (i < nx) links.push([index(i, j), index(i + 1, j), cw, 1]);
      if (j === 0) continue;
      links.push([index(i, j), index(i, j - 1), h, 1]);
      if (i < nx) {
        const d = Math.hypot(cw, h);
        links.push([index(i, j), index(i + 1, j - 1), d, SHEAR_STIFF]);
        links.push([index(i + 1, j), index(i, j - 1), d, SHEAR_STIFF]);
      }
    }
  }

  const links32 = Int32Array.from(links.flatMap(([a, b]) => [a, b]));
  const rests = Float32Array.from(links.flatMap(([, , rest, k]) => [rest, k]));

  // la memoria de los dobleces: un valle, una cresta, un valle… Cada doblez se
  // sostiene contra los dos vecinos, no contra la fila de al lado: con ese
  // brazo el zigzag aguanta el peso de lo que cuelga y la hoja igual se hamaca
  const creases = [];
  for (let n = 1; n < folds; n++) {
    const j = Math.round((ny * n) / folds);
    const arm = Math.round(ny / folds);
    creases.push({ j, lo: Math.max(0, j - arm), hi: Math.min(ny, j + arm), o: ((folds - n) % 2 ? 1 : -1) * (l / folds) * FOLD });
  }

  let fed = 0;
  let fall = null; // arrancado: la caída, de fall.js
  let held = null; // { j, x, y, x0, y0 }
  let grip = 0; // 0 → 1: agarrado
  const taut = { roll: 0, tilt: 0 }; // cómo se inclina hacia la mano

  const inside = (j) => j * h >= fed - 1e-6;

  // las filas que no salieron, en su lugar dentro de la impresora
  const placeInside = () => {
    for (let j = 0; j < rows; j++) {
      const rigid = inside(j);
      const back = j * h - fed;
      for (let i = 0; i < cols; i++) {
        const k = index(i, j);
        if (!rigid) {
          free[k] = 1;
          continue;
        }
        free[k] = 0;
        pos[k * 3] = slotX(i);
        pos[k * 3 + 1] = back * Math.cos(EXIT);
        pos[k * 3 + 2] = -Math.min(back, 40) * Math.sin(EXIT);
      }
    }
  };

  const computeNormals = () => {
    for (let j = 0; j < rows; j++) {
      const down = Math.max(0, j - 1);
      const up = Math.min(ny, j + 1);
      for (let i = 0; i < cols; i++) {
        const a = index(Math.max(0, i - 1), j) * 3;
        const b = index(Math.min(nx, i + 1), j) * 3;
        const c = index(i, down) * 3;
        const d = index(i, up) * 3;
        const ux = pos[b] - pos[a];
        const uy = pos[b + 1] - pos[a + 1];
        const uz = pos[b + 2] - pos[a + 2];
        const tx = pos[d] - pos[c];
        const ty = pos[d + 1] - pos[c + 1];
        const tz = pos[d + 2] - pos[c + 2];
        const x = uy * tz - uz * ty;
        const y = uz * tx - ux * tz;
        const z = ux * ty - uy * tx;
        const len = Math.hypot(x, y, z) || 1;
        const n = index(i, j) * 3;
        normal[n] = x / len;
        normal[n + 1] = y / len;
        normal[n + 2] = z / len;
      }
    }
  };

  // lo más lejos que un punto puede estar de su lugar en la ranura
  const reach = (j) => fed - j * h;

  const tether = (i, j) => {
    const k = index(i, j) * 3;
    const r = reach(j);
    const dx = pos[k] - slotX(i);
    const d = Math.hypot(dx, pos[k + 1], pos[k + 2]);
    if (d <= r || d === 0) return;
    const f = r / d;
    pos[k] = slotX(i) + dx * f;
    pos[k + 1] *= f;
    pos[k + 2] *= f;
  };

  // qué tan plano (o doblado) quiere quedar el punto b entre a y c
  const bend = (a, b, c, offset, k) => {
    const A = a * 3;
    const B = b * 3;
    const C = c * 3;
    const wa = free[a];
    const wb = free[b];
    const wc = free[c];
    for (let e = 0; e < 3; e++) {
      const want = (pos[A + e] + pos[C + e]) / 2 + offset * normal[B + e];
      const d = (want - pos[B + e]) * k;
      if (wb) pos[B + e] += d * 0.5;
      if (wa) pos[A + e] -= d * 0.25;
      if (wc) pos[C + e] -= d * 0.25;
    }
  };

  // agarrada es una plancha: se inclina entera hacia la mano, desde la ranura,
  // y apenas se ladea; no se arruga ni se estira
  const tauten = () => {
    for (let j = 0; j < rows && !inside(j); j++) {
      const s = reach(j);
      const r = taut.roll * Math.min(1, s / (fed * 0.6));
      const out = Math.min(s, 60) * Math.sin(EXIT) * (1 - s / fed);
      for (let i = 0; i < cols; i++) {
        const a = index(i, j) * 3;
        const x = slotX(i);
        const k = TAUT * grip;
        pos[a] += (x + s * Math.sin(taut.roll) - pos[a]) * k;
        pos[a + 1] += (x * Math.sin(r) - s * Math.cos(taut.tilt) - pos[a + 1]) * k;
        pos[a + 2] += (s * Math.sin(taut.tilt) + out - pos[a + 2]) * k;
      }
    }
  };

  const solve = (n) => {
    if (held && n < 4) tauten();
    // los dobleces empujan al principio; las últimas vueltas son del largo
    if (n < FOLD_PASSES) for (const { j, lo, hi, o } of creases) {
      if (inside(j)) continue;
      for (let i = 0; i < cols; i++) bend(index(i, lo), index(i, j), index(i, hi), o * (1 - grip), FOLD_STIFF);
    }
    if (n < BEND_PASSES) {
      const k = SHEET_STIFF + (GRIP_STIFF - SHEET_STIFF) * grip;
      for (let j = 1; j < ny; j++) {
        // el doblez es bisagra, salvo que lo estiren
        const stiff = creases.some((c) => c.j === j) ? GRIP_STIFF * grip : k;
        if (stiff < 0.01) continue;
        for (let i = 0; i < cols; i++) bend(index(i, j - 1), index(i, j), index(i, j + 1), 0, stiff);
      }
      for (let j = 0; j < rows; j++) {
        for (let i = 1; i < nx; i++) bend(index(i - 1, j), index(i, j), index(i + 1, j), 0, k);
      }
    }
    for (let m = 0; m < links32.length; m += 2) {
      const a = links32[m];
      const b = links32[m + 1];
      const rest = rests[m];
      const k = rests[m + 1] + (1 - rests[m + 1]) * grip; // agarrado no cede en diagonal
      const wa = free[a];
      const wb = free[b];
      if (!wa && !wb) continue;
      const A = a * 3;
      const B = b * 3;
      const dx = pos[B] - pos[A];
      const dy = pos[B + 1] - pos[A + 1];
      const dz = pos[B + 2] - pos[A + 2];
      const d = Math.hypot(dx, dy, dz) || 1e-6;
      const f = (((d - rest) / d) * k) / (wa + wb);
      if (wa) {
        pos[A] += dx * f;
        pos[A + 1] += dy * f;
        pos[A + 2] += dz * f;
      }
      if (wb) {
        pos[B] -= dx * f;
        pos[B + 1] -= dy * f;
        pos[B + 2] -= dz * f;
      }
    }
    for (let j = 0; j < rows && !inside(j); j++) {
      for (let i = 0; i < cols; i++) tether(i, j);
    }
    // la página está atrás: el papel no la atraviesa
    for (let k = 0; k < count; k++) {
      if (free[k] && pos[k * 3 + 2] < BACK) pos[k * 3 + 2] = BACK;
    }
  };

  const paper = {
    nx,
    ny,
    h,
    count,
    cols,
    rows,
    pos,
    index,
    wind: [0, 0, 0],

    get fed() {
      return fed;
    },

    get torn() {
      return !!fall;
    },

    /** Cuánto papel salió, en px. */
    setFed(next) {
      if (fall) return;
      fed = Math.max(0, Math.min(l, next));
    },

    /** Ya colgada, con `px` afuera. */
    hang(px) {
      fed = Math.min(l, px);
      for (let k = 0; k < count; k++) {
        const j = Math.floor(k / cols);
        pos[k * 3] = slotX(k % cols);
        pos[k * 3 + 1] = -Math.max(0, reach(j));
        pos[k * 3 + 2] = Math.min(30, Math.max(0, reach(j)) * 0.4);
      }
      vel.fill(0);
      placeInside();
    },

    step(dt) {
      const t = Math.min(dt, DT_MAX);
      if (fall) {
        fall(t);
        return;
      }
      grip += ((held ? 1 : 0) - grip) * (1 - Math.exp(-10 * t));
      if (held) {
        const s = Math.max(1, reach(held.j));
        const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
        const ease = 1 - Math.exp(-16 * t);
        taut.roll += (clamp((held.x - held.x0) / s, -0.07, 0.07) - taut.roll) * ease;
        taut.tilt += (0.12 + clamp(Math.acos(clamp(held.y / held.y0, 0, 1)), 0, 0.8) - taut.tilt) * ease;
      }
      prev.set(pos);
      placeInside();
      computeNormals();
      const [wx, wy, wz] = paper.wind;
      for (let k = 0; k < count; k++) {
        if (!free[k]) continue;
        const a = k * 3;
        const rx = wx - vel[a];
        const ry = wy - vel[a + 1];
        const rz = wz - vel[a + 2];
        const face = (rx * normal[a] + ry * normal[a + 1] + rz * normal[a + 2]) * (AIR_FACE - AIR_EDGE);
        vel[a] += (rx * AIR_EDGE + face * normal[a]) * t;
        vel[a + 1] += (ry * AIR_EDGE + face * normal[a + 1] - GRAVITY) * t;
        vel[a + 2] += (rz * AIR_EDGE + face * normal[a + 2]) * t;
        pos[a] += vel[a] * t;
        pos[a + 1] += vel[a + 1] * t;
        pos[a + 2] += vel[a + 2] * t;
      }
      for (let n = 0; n < ITERATIONS; n++) solve(n);
      for (let a = 0; a < vel.length; a++) vel[a] = (pos[a] - prev[a]) / t;
    },

    /** Un soplo en (x, y): velocidad (vx, vy, vz) que se apaga hacia el radio. */
    push(x, y, radius, vx, vy, vz) {
      for (let k = 0; k < count; k++) {
        const a = k * 3;
        const d = Math.hypot(pos[a] - x, pos[a + 1] - y) / radius;
        if (!free[k] || d >= 1) continue;
        const f = (1 - d * d) ** 2;
        vel[a] += vx * f;
        vel[a + 1] += vy * f;
        vel[a + 2] += vz * f;
      }
    },

    /** Agarra el papel del punto más cercano a (x, y). */
    grab(x, y) {
      let best = -1;
      let at = Infinity;
      for (let k = 0; k < count; k++) {
        if (!free[k]) continue;
        const d = Math.hypot(pos[k * 3] - x, pos[k * 3 + 1] - y);
        if (d < at) {
          at = d;
          best = k;
        }
      }
      if (best < 0) return false;
      held = { j: Math.floor(best / cols), x, y, x0: x, y0: Math.min(-1, y) };
      taut.roll = 0;
      taut.tilt = 0.1;
      return true;
    },

    drag(x, y) {
      if (held) Object.assign(held, { x, y });
    },

    release() {
      held = null;
    },

    /** Cuánto tira la mano, en px: de costado o para abajo. */
    pull() {
      if (!held || fall) return 0;
      return Math.hypot(held.x - held.x0, Math.max(0, held.y0 - held.y));
    },

    /**
     * Se arranca y cae. `side`: por dónde se corta primero (1, izquierda);
     * `drop`: px desde la ranura hasta salir de cuadro; `random`: para que
     * cada caída sea distinta.
     */
    tear({ side = 1, drop, random } = {}) {
      if (fall) return;
      held = null;
      fall = createFall({ pos, cols, rows, h, w, l, fed, folds, side, drop, random });
    },

    /** Velocidad media de lo que ya salió, en px/s. */
    speed() {
      let sum = 0;
      let n = 0;
      for (let k = 0; k < count; k++) {
        if (!free[k]) continue;
        sum += vel[k * 3] ** 2 + vel[k * 3 + 1] ** 2 + vel[k * 3 + 2] ** 2;
        n++;
      }
      return n ? Math.sqrt(sum / n) : 0;
    },

    /** El centro de lo que salió. */
    center() {
      const c = [0, 0, 0];
      let n = 0;
      for (let j = 0; j < rows && (j === 0 || !inside(j)); j++) {
        for (let i = 0; i < cols; i += nx) {
          const a = index(i, j) * 3;
          for (let e = 0; e < 3; e++) c[e] += pos[a + e];
          n++;
        }
      }
      return c.map((v) => v / n);
    },

    /** Lo más alto del papel: para saber cuándo terminó de caer. */
    top() {
      let y = -Infinity;
      for (let j = 0; j < rows && (j === 0 || !inside(j)); j++) {
        for (let i = 0; i < cols; i++) y = Math.max(y, pos[index(i, j) * 3 + 1]);
      }
      return y;
    },
  };

  placeInside();
  return paper;
}
