// La caída: arrancada, la hoja deja de ser una malla blanda y pasa a ser una
// hoja. El papel no se estira ni se arruga: se dobla para un solo lado a la
// vez. Así que se mueve como un cuerpo rígido que además se arquea, con los
// dobleces marcados. Se va para atrás, planea, y va y viene de costado:
// en las puntas frena e inclina, por el medio pasa rápido.

const TEAR_S = 0.16; // lo que tarda el corte en cruzar el ancho
const TEAR_ROLL = 0.06; // rad: mientras tanto cuelga de la última esquina
const SETTLE = 0.065; // s: lo que tarda en pasar de como estaba a hoja rígida
const CREASE = 0.13; // rad: cuánto se abre cada panel en el zigzag
const FLAT = 1.46; // rad: qué tan acostada planea
const FLOAT_S = 2.6; // s hasta salir de cuadro

const smoothMax = (a, b, k) => (a + b + Math.sqrt((a - b) ** 2 + k * k)) / 2;

/**
 * createFall({ pos, cols, rows, h, w, l, fed, folds, side, drop, random }) → step(dt)
 * Mueve `pos` desde como esté. `fed`: px que asomaban; `side`: por dónde se
 * empezó a cortar (1, izquierda); `drop`: px desde la ranura hasta salir de cuadro.
 */
export function createFall({ pos, cols, rows, h, w, l, fed, folds, side = 1, drop = 900, random = Math.random }) {
  const vary = (min, max) => min + (max - min) * random();
  const swing = w * vary(0.12, 0.17); // cuánto se va para cada lado
  const pace = (Math.PI * 2) / vary(1.4, 1.75); // rad/s del vaivén
  const lean = vary(0.24, 0.34); // rad: cuánto se inclina en las puntas
  const rock = vary(0.6, 0.72); // rad: cuánto cabecea; ahí muestra el dorso
  const rockAt = vary(-0.5, 0.5);
  const turn = vary(0.1, 0.34) * (random() < 0.5 ? -1 : 1); // rad/s, girando
  const arch = vary(0.5, 0.8); // rad: cuánto la arquea el aire

  const panel = l / folds;
  const ribs = new Float32Array(rows * 2); // el perfil de la hoja: y, z de cada fila
  const start = new Float32Array(pos.length);
  const goal = new Float32Array(pos.length);

  const c = [0, 0, 0]; // el centro de lo que asomaba
  let seen = 0;
  for (let j = 0; j < rows && (j === 0 || j * h <= fed + 1e-6); j++) {
    for (let i = 0; i < cols; i++) {
      const a = (j * cols + i) * 3;
      for (let e = 0; e < 3; e++) c[e] += pos[a + e];
      seen++;
    }
  }
  for (let e = 0; e < 3; e++) c[e] /= seen;
  const z0 = c[2];
  const from = [c[0], c[1]];
  const pivot = [(side * w) / 2, 0];
  // va a salir cuando el centro baje todo esto
  const fallSpeed = (drop + c[1] + Math.min(fed * 0.3, 160) + w * 0.06) / (FLOAT_S - 0.25);

  let t = 0;
  let phase = 0;
  let pitch = 0;
  let pitchV = 0;
  let roll = 0;
  let rollV = 0;
  let yaw = 0;
  let bend = 0;
  let vx = 0;
  let vy = 0;

  const place = () => {
    // el perfil: cada fila sigue a la anterior con su ángulo
    let y = 0;
    let z = 0;
    let my = 0;
    let mz = 0;
    let n = 0;
    for (let j = 0; j < rows; j++) {
      ribs[j * 2] = y;
      ribs[j * 2 + 1] = z;
      if (j * h <= fed + 1e-6) {
        my += y;
        mz += z;
        n++;
      }
      const s = (j + 0.5) * h;
      const angle = bend * (s / fed - 0.5) + CREASE * (Math.round(s / panel - 0.5) % 2 ? 1 : -1);
      y += Math.cos(angle) * h;
      z += Math.sin(angle) * h;
    }
    const [cp, sp, cw, sw, cr, sr] = [pitch, yaw, roll].flatMap((a) => [Math.cos(a), Math.sin(a)]);
    let low = Infinity;
    for (let j = 0; j < rows; j++) {
      const py = ribs[j * 2] - my / n;
      const pz = ribs[j * 2 + 1] - mz / n;
      const ay = py * cp + pz * sp;
      const az = -py * sp + pz * cp;
      for (let i = 0; i < cols; i++) {
        const px = -w / 2 + (w * i) / (cols - 1);
        const bx = px * cw + az * sw;
        const bz = -px * sw + az * cw;
        const a = (j * cols + i) * 3;
        goal[a] = c[0] + bx * cr - ay * sr;
        goal[a + 1] = c[1] + bx * sr + ay * cr;
        goal[a + 2] = bz;
        if (bz < low && j * h <= fed + h) low = bz;
      }
    }
    // acostada ocupa lugar para atrás: se despega de la página lo que haga falta
    const lift = smoothMax(z0, -low - 24, 40);
    for (let a = 2; a < goal.length; a += 3) goal[a] += lift;
  };

  place();
  for (let a = 0; a < pos.length; a++) start[a] = pos[a] - goal[a];

  return (dt) => {
    t += dt;
    if (t < TEAR_S) {
      // todavía cuelga de una esquina
      const u = t / TEAR_S;
      roll = side * TEAR_ROLL * u * u;
      rollV = (side * 2 * TEAR_ROLL * u) / TEAR_S;
      const dx = from[0] - pivot[0];
      const dy = from[1] - pivot[1];
      const x = pivot[0] + dx * Math.cos(roll) - dy * Math.sin(roll);
      const y = pivot[1] + dx * Math.sin(roll) + dy * Math.cos(roll);
      vx = (x - c[0]) / dt;
      vy = Math.max(-260, (y - c[1]) / dt);
      c[0] = x;
      c[1] = y;
      pitchV = 1.6 * u;
      pitch += pitchV * dt;
    } else {
      const since = t - TEAR_S;
      const wake = 1 - Math.exp(-since * 2.4);
      phase += pace * dt;
      const ease = 1 - Math.exp(-5 * dt);
      vx += (side * swing * pace * Math.cos(phase) * wake - vx) * ease;
      vy += (-fallSpeed * wake * (0.6 + 0.8 * Math.cos(phase) ** 2) - vy) * ease;
      c[0] += vx * dt;
      c[1] += vy * dt;
      rollV += ((side * lean * Math.sin(phase) * wake - roll) * 48 - rollV * 11) * dt;
      roll += rollV * dt;
      pitchV += ((FLAT + rock * Math.sin(2 * phase + rockAt) * wake - pitch) * 40 - pitchV * 7.6) * dt;
      pitch += pitchV * dt;
      yaw += turn * wake * dt;
      // la arquea el aire que le pega de plano, y aletea
      const load = Math.sin(pitch) * Math.min(1.3, -vy / fallSpeed);
      bend += (arch * load + 0.14 * Math.sin(t * 17) * wake - bend) * (1 - Math.exp(-9 * dt));
    }
    place();
    const left = (1 + t / SETTLE) * Math.exp(-t / SETTLE);
    for (let a = 0; a < pos.length; a++) pos[a] = goal[a] + start[a] * left;
  };
}
