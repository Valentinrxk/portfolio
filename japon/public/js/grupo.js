// How to talk about the group, and what someone who joins needs to put in. No page in it.
import { crearCuentas, mesesEntre } from './cuentas.js';

const CUANTOS = ['', 'uno', 'dos', 'tres', 'cuatro'];
/** How many, in words. */
export const cuantos = (n) => CUANTOS[n] ?? String(n);
/** Names one after the other: "ana, bruno y carla". Before an i, "y" turns into "e". */
export function enFila(nombres) {
  if (nombres.length < 2) return nombres.join('');
  const ultimo = nombres.at(-1);
  return `${nombres.slice(0, -1).join(', ')} ${/^h?[ií](?![aeou])/i.test(ultimo) ? 'e' : 'y'} ${ultimo}`;
}

const enUsd = ({ monto, moneda }, dolar) => (moneda === 'ARS' ? monto / dolar : monto);
// a figure to remember, always a bit over what is needed
const redondo = (n, moneda) => {
  const paso = moneda === 'ARS' ? (n > 100_000 ? 5000 : 1000) : n > 100 ? 10 : 5;
  return Math.ceil(Math.round(n * 100) / 100 / paso) * paso;
};

/**
 * Where someone gets to by putting in the same every month from `hoy` until the trip.
 * `tiene` and `pone` are { monto, moneda }. `hace` is what it takes each month, in the currency of `pone`.
 */
export function pronostico({ viaje, tiene, pone, hoy }) {
  const desde = hoy < viaje.inicio ? viaje.inicio : hoy > viaje.viaje ? viaje.viaje : hoy;
  const meses = mesesEntre(desde, viaje.viaje);
  const inicial = enUsd(tiene, viaje.dolar);
  const cuentas = crearCuentas({
    viaje: { ...viaje, inicio: desde },
    personas: { yo: { inicial, compras: 0 } },
    plan: { yo: Object.fromEntries(meses.map((mes) => [mes, { v: pone.monto, c: pone.moneda }])) },
    aportes: {},
  }, desde);
  const { fin, meta, pas } = cuentas.persona('yo');
  const falta = Math.max(0, meta - inicial) / meses.length;
  return {
    inicial, fin, meta, meses: meses.length,
    llega: fin >= meta - 0.005,
    listo: inicial >= meta,
    pasaje: pas,
    tarde: Boolean(pas) && pas > viaje.limite,
    hace: redondo(pone.moneda === 'ARS' ? falta * viaje.dolar : falta, pone.moneda),
  };
}
