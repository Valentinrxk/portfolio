const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const NBSP = '\u00a0';

export const numero = (n, decimales = 0) => (Number(n) || 0).toLocaleString('es-AR', { maximumFractionDigits: decimales, useGrouping: 'always' });
export const usd = (n) => `usd${NBSP}${numero(Math.round(n))}`;
export const pesos = (n) => `$${NBSP}${numero(Math.round(n))}`;
export const nombreMes = (mes) => MESES[mes.slice(5) - 1];
export const mesLargo = (mes) => `${nombreMes(mes)} de ${mes.slice(0, 4)}`;
/** When a group of months of a plan happens, in words. The year only shows when it is not the first one's. */
export function cuando({ desde, hasta, n }, grupos) {
  const anio = (mes) => mes.slice(0, 4);
  const con = (mes, base = anio(grupos[0].desde)) => (anio(mes) === base ? nombreMes(mes) : mesLargo(mes));
  if (n === 1) return `en ${con(desde)}`;
  if (n === 2) return `en ${nombreMes(desde)} y ${con(hasta)}`;
  if (grupos.length === 1) return 'por mes';
  if (hasta === grupos.at(-1).hasta) return `por mes desde ${con(desde)}`;
  return `por mes de ${anio(desde) === anio(hasta) ? nombreMes(desde) : con(desde)} a ${con(hasta)}`;
}
export const seguro = (text) => String(text ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
