// The calculations, with no page around them.
// datos: { viaje, personas: { a, b }, plan: { a, b }, aportes, grupo? }. Months are 'YYYY-MM', so they compare as text.
// A newcomer gets the same shape with only themselves in it. The figures of the group come added up from the server.
import { desglose } from './partes.js';

const MAX_MESES = 60;
const PASO_EXTRA = 10;
const MAX_GRUPOS = 3;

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

export function crearCuentas({ viaje, personas, plan, aportes, grupo }, hoy) {
  // what the rest of the trip costs each one can depend on how many they are
  const resto = grupo?.resto ?? viaje.resto;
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

  /** What the trip of someone is made of. Only whoever joined can have the warm clothes already. */
  const suDesglose = (quien) => desglose({ viaje, resto, abrigo: !PERSONAS.includes(quien) && Boolean(personas[quien]?.abrigo) });

  function meta(quien) {
    return suDesglose(quien).meta + (personas[quien]?.compras || 0);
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

  /** A month of the plan with `extra` dollars more, in its own currency. */
  const conExtra = ({ v, c }, extra) => ({ v: extra ? Math.round(v + extra * (c === 'ARS' ? viaje.dolar : 1)) : v, c });

  /** What someone puts in each month still to come, with equal months in a row told together. */
  function porMes(quien, extra = 0) {
    const grupos = [];
    for (const mes of libres(quien)) {
      const entry = conExtra(plan[quien]?.[mes] ?? { v: 0, c: 'USD' }, extra);
      const last = grupos.at(-1);
      if (last && last.v === entry.v && last.c === entry.c) Object.assign(last, { hasta: mes, n: last.n + 1 });
      else grupos.push({ ...entry, usd: enUsd(entry), desde: mes, hasta: mes, n: 1 });
    }
    if (grupos.length <= MAX_GRUPOS) return grupos;
    // too many to read: the next ones as they are, and the rest from the lowest to the highest
    const resto = grupos.splice(MAX_GRUPOS - 1);
    const c = resto.every((g) => g.c === resto[0].c) ? resto[0].c : 'USD';
    const valores = resto.map((g) => (c === 'ARS' ? g.v : g.usd));
    const dolares = resto.map((g) => g.usd);
    grupos.push({
      varia: true, c, min: Math.min(...valores), max: Math.max(...valores), usdMin: Math.min(...dolares), usdMax: Math.max(...dolares),
      desde: resto[0].desde, hasta: resto.at(-1).hasta, n: resto.reduce((sum, g) => sum + g.n, 0),
    });
    return grupos;
  }

  /**
   * The sum of the trip, for one person or for a common fund (`quienes` as a list, `extra` by person).
   * In whole dollars that always add up: ya + pone = fin, fin - costo = queda.
   * For whoever joined, the money for the unexpected is told apart: fin - costo - imprevistos = queda.
   */
  function reparto(quienes, extra = 0) {
    const lista = [quienes].flat();
    const llegan = (con) => lista.reduce((sum, q) => sum + persona(q, con ? (extra[q] ?? extra) : 0).fin, 0);
    const fin = Math.round(llegan(true));
    const ya = Math.round(lista.reduce((sum, q) => sum + persona(q).ya, 0));
    const suyo = lista.length === 1 && !PERSONAS.includes(lista[0]) ? suDesglose(lista[0]) : null;
    const costo = Math.round(suyo ? suyo.cuesta : lista.length * (viaje.pasaje + resto));
    const deImprevistos = Math.round(suyo?.imprevistos ?? 0);
    const imprevistos = Math.min(deImprevistos, Math.max(0, fin - costo));
    const queda = fin - costo - imprevistos;
    // where the extra has to get to: the trip first, and then the unexpected
    const hasta = fin < costo ? costo : costo + deImprevistos;
    const hay = Math.max(0, queda);
    // what each one set aside comes first; the rest, in equal parts
    const aparte = lista.map((q) => personas[q]?.compras || 0);
    const apartes = aparte.reduce((sum, n) => sum + n, 0);
    const plata = aparte.map((n) => (hay >= apartes ? n + (hay - apartes) / lista.length : (hay * n) / apartes));
    const meses = lista.reduce((sum, q) => sum + libres(q).length, 0);
    return {
      fin, ya, pone: fin - ya, costo, queda,
      partes: Object.fromEntries(lista.map((q, i) => [q, Math.round(plata[i])])),
      apartado: apartes,
      faltaApartado: Math.max(0, Math.round(apartes - hay)),
      falta: Math.max(0, -queda),
      // the extra per month that closes it, counted from today's plan like the slider does
      alcanza: fin < hasta && meses ? Math.ceil((hasta - llegan(false)) / meses / PASO_EXTRA) * PASO_EXTRA : null,
      ...(suyo && { imprevistos, deImprevistos }),
    };
  }

  /** Way over what that month had planned: it looks like savings from before. */
  const pareceDeAntes = ({ quien, mes, usd }) => previsto(quien, mes) > 0 && usd > 2 * previsto(quien, mes);

  /** Tickets are paid: with one fund, between the two; otherwise each with their own. */
  const hayPasajes = (a, b) => (viaje.modo === 'com' ? a + b >= 2 * viaje.pasaje : a >= viaje.pasaje && b >= viaje.pasaje);

  return { resto, desglose: suDesglose, meses, lista, previsto, aportado, abierto, libres, sugerido, persona, conExtra, porMes, reparto, pareceDeAntes, hayPasajes };
}
