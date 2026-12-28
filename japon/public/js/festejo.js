// The day the whole goal is reached: when its show starts, stays, plays again or goes back. No drawing here.

/** Seconds of the show. The colour spreads, it peaks, and the last part is calm. */
export const OLA = [0.9, 4.2];        // the wave of colour, from the pool outwards
export const SOL = [2.7, 5.6];        // the sun behind the mountain
export const ERUPCION = 4.9;          // petals out of the summit
export const SUELTA = 11.6;           // the hug ends
export const FIN = 13;

/** Fireworks: when, where (0 to 1 of the free sky), how big and which kind. Never more than 3 in a second. */
export const FUEGOS = [
  { t: 5.3, x: 0.32, y: 0.4, r: 0.8, tipo: 'flor', tono: 0 },
  { t: 5.8, x: 0.62, y: 0.3, r: 0.7, tipo: 'bola', tono: 1 },
  { t: 6.4, x: 0.12, y: 0.58, r: 0.75, tipo: 'bola', tono: 2 },
  { t: 6.9, x: 0.47, y: 0.34, r: 1.15, tipo: 'flor', tono: 1 },
  { t: 7.5, x: 0.9, y: 0.34, r: 0.8, tipo: 'bola', tono: 0 },
  { t: 8, x: 0.24, y: 0.3, r: 0.95, tipo: 'bola', tono: 1 },
  { t: 8.5, x: 0.68, y: 0.42, r: 0.9, tipo: 'flor', tono: 0 },
  { t: 9.1, x: 0.1, y: 0.36, r: 0.75, tipo: 'flor', tono: 2 },
  { t: 9.5, x: 0.45, y: 0.3, r: 1.5, tipo: 'sauce', tono: 1 },
];

/** How much of the scene has its colour, from 0 to 1. */
export function alcanza(t) {
  const x = Math.min(1, Math.max(0, (t - OLA[0]) / (OLA[1] - OLA[0])));
  return x < 0.5 ? 2 * x * x : 1 - (2 - 2 * x) ** 2 / 2;
}

/**
 * The states: `gris`, `espia` (playing, then back to grey), `llega` (playing, then stays) and `color`.
 * Events: `datos` {listo, visto}, `pide` {listo}, `fin` and `sale`.
 * Actions for the scene: `empieza`, `pon` (colour at once), `vuelve` (back to grey) and `corta` (grey at once).
 */
export function siguiente(estado, { tipo, listo, visto }) {
  const queda = { estado, accion: null };
  if (tipo === 'sale') return estado === 'gris' ? queda : { estado: 'gris', accion: 'corta' };
  const jugando = estado === 'espia' || estado === 'llega';
  if (tipo === 'fin') {
    if (estado === 'espia') return { estado: 'gris', accion: 'vuelve' };
    return estado === 'llega' ? { estado: 'color', accion: null } : queda;
  }
  if (tipo === 'pide') return jugando ? queda : { estado: listo ? 'llega' : 'espia', accion: 'empieza' };
  if (!listo) return estado === 'llega' || estado === 'color' ? { estado: 'gris', accion: 'vuelve' } : queda;
  if (estado === 'espia') return { estado: 'llega', accion: null };
  if (estado === 'gris') return visto ? { estado: 'color', accion: 'pon' } : { estado: 'llega', accion: 'empieza' };
  return queda;
}
