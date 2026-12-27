// The calculations, with no page around them.
// datos: { viaje, personas: { a, b }, plan: { a, b }, aportes }. Months are 'YYYY-MM', so they compare as text.

const MAX_MESES = 60;
// Argentine customs: 500 dollars per person free, half of the rest on top
const FRANQUICIA = 500;
const RECARGO = 0.5;

export const PERSONAS = ['a', 'b'];

export function sumarMes(mes, n) {
  const [year, month] = mes.split('-').map(Number);
  const total = year * 12 + month - 1 + n;
  return `${Math.floor(total / 12)}-${String((total % 12) + 1).padStart(2, '0')}`;
}

/** Months from `desde` to `hasta`, both included: the last contribution goes in before leaving. */
export function mesesEntre(desde, hasta) {
  const meses = [];
  for (let mes = desde; mes <= hasta && meses.length < MAX_MESES; mes = sumarMes(mes, 1)) meses.push(mes);
  return meses;
}

export const mesDe = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;

/** What is left to buy things with, once customs took its part. */
export const enCompras = (sobra) => (sobra <= FRANQUICIA ? Math.max(0, sobra) : FRANQUICIA + (sobra - FRANQUICIA) / (1 + RECARGO));

/** A starting balance with more savings in it (or less, to undo), in dollars and cents. */
export const sumarInicial = (inicial, { monto, moneda, dolar }) =>
  Math.max(0, Math.round((inicial + (moneda === 'ARS' ? monto / dolar : monto)) * 100) / 100);

/** Reads a number as written here: 300.000 or 1.234,56. NaN when there is none. */
export function leerNumero(text) {
  let clean = String(text).replace(/[^\d.,]/g, '');
  if (clean.includes(',')) clean = clean.replace(/\./g, '').replace(',', '.');
  else if (/^\d{1,3}(\.\d{3})+$/.test(clean)) clean = clean.replace(/\./g, '');
  return clean === '' ? NaN : Number(clean);
}

export function crearCuentas({ viaje, personas, plan, aportes }, hoy) {
  const meses = mesesEntre(viaje.inicio, viaje.viaje);
  const lista = Object.entries(aportes)
    .map(([id, aporte]) => ({ ...aporte, id }))
    .sort((x, y) => (x.creado < y.creado ? -1 : 1));

  const enUsd = (entry) => (entry ? (entry.c === 'ARS' ? entry.v / (viaje.dolar || 1) : entry.v) : 0);
  const previsto = (quien, mes) => enUsd(plan[quien]?.[mes]);
  const aportado = (quien, mes) => lista.filter((x) => x.quien === quien && x.mes === mes).reduce((sum, x) => sum + x.usd, 0);
  const abierto = (mes) => mes >= hoy;
  /** Months still to be saved for: open and with nothing logged. */
  const libres = (quien) => meses.filter((mes) => abierto(mes) && !aportado(quien, mes));

  /** The month a new contribution most likely belongs to. */
  const sugerido = (quien) => libres(quien)[0] ?? meses.find(abierto) ?? meses.at(-1);

  function meta(quien) {
    const compras = personas[quien]?.compras || 0;
    return viaje.pasaje + viaje.resto + compras + Math.max(0, (compras - FRANQUICIA) * RECARGO);
  }

  /** Where someone stands, and where they get to with `extra` dollars more each free month. */
  function persona(quien, extra = 0) {
    const inicial = personas[quien]?.inicial || 0;
    const ya = inicial + lista.filter((x) => x.quien === quien).reduce((sum, x) => sum + x.usd, 0);
    let total = inicial;
    let dif = 0;
    let pas = total >= viaje.pasaje ? viaje.inicio : null;
    const ac = {};
    for (const mes of meses) {
      const real = aportado(quien, mes);
      const prev = previsto(quien, mes);
      if (!abierto(mes)) dif += real - prev;
      else if (real) dif += Math.max(0, real - prev);
      total += abierto(mes) ? Math.max(real, prev + (real ? 0 : extra)) : real;
      ac[mes] = total;
      if (!pas && total >= viaje.pasaje) pas = mes;
    }
    return { ya, fin: total, dif, pas, ac, meta: meta(quien), sobra: total - meta(quien) };
  }

  /** Tickets are paid: with one fund, between the two; otherwise each with their own. */
  const hayPasajes = (a, b) => (viaje.modo === 'com' ? a + b >= 2 * viaje.pasaje : a >= viaje.pasaje && b >= viaje.pasaje);

  return { meses, lista, previsto, aportado, abierto, libres, sugerido, persona, hayPasajes };
}
