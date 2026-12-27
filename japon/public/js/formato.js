const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const NBSP = '\u00a0';

export const numero = (n, decimales = 0) => (Number(n) || 0).toLocaleString('es-AR', { maximumFractionDigits: decimales, useGrouping: 'always' });
export const usd = (n) => `usd${NBSP}${numero(Math.round(n))}`;
export const pesos = (n) => `$${NBSP}${numero(Math.round(n))}`;
export const nombreMes = (mes) => MESES[mes.slice(5) - 1];
export const mesLargo = (mes) => `${nombreMes(mes)} de ${mes.slice(0, 4)}`;
export const seguro = (text) => String(text ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
