import { jumpTo } from '../../hooks/useSmoothScroll';

const GLIDE_S = 1.1;
let stop = null;

/**
 * Lleva `el` hasta que su borde de arriba quede a `to` px del de la ventana,
 * mirando en cada cuadro dónde está de verdad: aunque la página se achique más
 * arriba en el camino, no salta. La rueda o el dedo la interrumpen, y arrancar
 * otra también.
 */
export function glide(el, to) {
  stop?.();
  const from = el.getBoundingClientRect().top;
  const t0 = performance.now();
  let raf = 0;
  const end = () => {
    cancelAnimationFrame(raf);
    for (const type of ['wheel', 'touchmove', 'keydown']) window.removeEventListener(type, end);
    if (stop === end) stop = null;
  };
  stop = end;
  for (const type of ['wheel', 'touchmove', 'keydown']) window.addEventListener(type, end, { passive: true });
  const step = (now) => {
    const p = Math.min(1, Math.max(0, (now - t0) / 1000 / GLIDE_S));
    const want = from + (to - from) * p * p * (3 - 2 * p);
    const off = el.getBoundingClientRect().top - want;
    if (Math.abs(off) > 0.5) jumpTo(window.scrollY + off);
    if (p < 1) raf = requestAnimationFrame(step);
    else end();
  };
  raf = requestAnimationFrame(step);
}
