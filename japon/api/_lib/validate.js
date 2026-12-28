const ID = /^[a-f0-9]{16}$/;
const MES = /^\d{4}-(0[1-9]|1[0-2])$/;
const FECHA = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/;
const MAX_MONTO = 1e10;
const MAX_MESES = 60;
const MAX_APORTES = 2000;
const MAX_RECORDATORIOS = 100;
const PERSONAS = ['a', 'b'];

// how many moves are remembered, to undo them or to know a retry from a new one
const MAX_MOVIDOS = 50;

export class InvalidError extends Error {}
/** The request is fine, but what it talks about is not there any more. */
export class GoneError extends Error {}

const fail = (message) => {
  throw new InvalidError(message);
};

export const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);

const monto = (value, at) =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= MAX_MONTO ? value : fail(`${at} must be a positive number`);
const positivo = (value, at) => monto(value, at) || fail(`${at} must be more than zero`);
const mes = (value, at) => (typeof value === 'string' && MES.test(value) ? value : fail(`${at} must be a month, YYYY-MM`));
const unaDe = (list) => (value, at) => (list.includes(value) ? value : fail(`${at} must be one of ${list.join(', ')}`));
const nombre = (value, at) => {
  const text = typeof value === 'string' ? value.trim() : '';
  return text && text.length <= 24 ? text : fail(`${at} must have 1 to 24 characters`);
};

const quien = unaDe(PERSONAS);
const moneda = unaDe(['USD', 'ARS']);

const PERSONA = { nombre, inicial: monto, compras: monto };
const VIAJE = { inicio: mes, viaje: mes, limite: mes, modo: unaDe(['sep', 'com']), pasaje: positivo, resto: monto, dolar: positivo };

const pasos = (from, to) => (to.slice(0, 4) - from.slice(0, 4)) * 12 + (to.slice(5) - from.slice(5));

/** The named fields of `raw`, checked. `all` asks for every one of them. */
function campos(rules, raw, at, all = false) {
  if (!isObject(raw)) fail(`${at} must be an object`);
  const names = all ? Object.keys(rules) : Object.keys(raw);
  if (!names.length) fail(`${at} is empty`);
  return Object.fromEntries(
    names.map((name) => {
      if (!Object.hasOwn(rules, name)) fail(`${at}.${name} is not a field`);
      return [name, rules[name](raw[name], `${at}.${name}`)];
    }),
  );
}

function fechas(viaje) {
  const largo = pasos(viaje.inicio, viaje.viaje);
  if (largo < 1 || largo >= MAX_MESES) fail(`viaje.viaje must be 1 to ${MAX_MESES - 1} months after the start`);
  return viaje;
}

function plan(raw, at) {
  if (!isObject(raw)) fail(`${at} must be an object`);
  const entries = Object.entries(raw);
  if (entries.length > MAX_MESES * 2) fail(`${at} has too many months`);
  return Object.fromEntries(
    entries.map(([m, e]) => [mes(m, at), { v: monto(e?.v, `${at}.${m}.v`), c: moneda(e?.c, `${at}.${m}.c`) }]),
  );
}

const centavos = (n) => Math.round(n * 100) / 100;

/** Whose money, how much and in what currency. */
function plata(raw) {
  if (!isObject(raw)) fail('aporte must be an object');
  const out = {
    quien: quien(raw.quien, 'aporte.quien'),
    monto: positivo(raw.monto, 'aporte.monto'),
    moneda: moneda(raw.moneda, 'aporte.moneda'),
  };
  if (out.moneda === 'ARS') out.dolar = positivo(raw.dolar, 'aporte.dolar');
  // worked out here, so the amount and its dollars can never disagree
  out.usd = centavos(out.monto / (out.dolar ?? 1));
  return out;
}

function aporte(raw, viaje, creado) {
  const out = { ...plata(raw), mes: mes(raw.mes, 'aporte.mes') };
  if (out.mes < viaje.inicio || out.mes > viaje.viaje) fail('aporte.mes is out of the plan');
  if (raw.creado !== undefined && !(typeof raw.creado === 'string' && FECHA.test(raw.creado))) fail('aporte.creado must be an ISO date');
  out.creado = creado ?? raw.creado ?? new Date().toISOString();
  return out;
}

const id = (value) => (typeof value === 'string' && ID.test(value) ? value : fail('id must be 16 lowercase hex characters'));

/* ——— Reminders ——— */

const texto = (max) => (value, at) => {
  const limpio = typeof value === 'string' ? value.trim() : fail(`${at} must be text`);
  return limpio.length <= max ? limpio : fail(`${at} must have at most ${max} characters`);
};
const dia = (value, at) => {
  const [, m, d] = (typeof value === 'string' && value.match(/^(\d{4}-\d{2})-(\d{2})$/)) || [];
  const dias = m && MES.test(m) ? new Date(Date.UTC(m.slice(0, 4), m.slice(5), 0)).getUTCDate() : 0;
  return d >= 1 && d <= dias ? value : fail(`${at} must be a day, YYYY-MM-DD`);
};
const mesODia = (value, at) => (String(value).length === 7 ? mes(value, at) : dia(value, at));
const creadoEn = (value, at) => (typeof value === 'string' && FECHA.test(value) ? value : fail(`${at} must be an ISO date`));
const RECORDATORIO = { texto: texto(120), nota: texto(400), desde: mesODia, hasta: mesODia, hecho: dia, creado: creadoEn };

/** `previo`: the one it replaces. When it was made and whether it is done are never up to an edit. */
function recordatorio(raw, previo, at = 'recordatorio') {
  const { hecho, creado, ...out } = campos(RECORDATORIO, raw, at);
  if (!out.texto) fail(`${at}.texto is empty`);
  if (!out.desde) fail(`${at}.desde is missing`);
  // a month ends after any of its days
  if (out.hasta && out.hasta.padEnd(10, '-99') < out.desde.padEnd(10, '-01')) fail(`${at}.hasta is before desde`);
  if (out.hasta === out.desde) delete out.hasta;
  if (!out.nota) delete out.nota;
  const listo = previo ? previo.hecho : hecho;
  if (listo) out.hecho = listo;
  out.creado = previo?.creado ?? creado ?? new Date().toISOString();
  return out;
}

export function parseRecordatorios(raw) {
  if (!isObject(raw)) fail('recordatorios must be an object');
  const entries = Object.entries(raw);
  if (entries.length > MAX_RECORDATORIOS) fail('too many reminders');
  return Object.fromEntries(entries.map(([key, value]) => [id(key), recordatorio(value, null, `recordatorios.${key}`)]));
}

// the day it was ticked, where they live
const hoy = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Argentina/Buenos_Aires' }).format(new Date());

/** The whole document, for the first load. */
export function parseDatos(raw) {
  if (!isObject(raw)) fail('datos must be an object');
  const viaje = fechas(campos(VIAJE, raw.viaje, 'viaje', true));
  const aportes = raw.aportes ?? {};
  if (!isObject(aportes) || Object.keys(aportes).length > MAX_APORTES) fail('aportes must be an object');
  const cada = (fn) => Object.fromEntries(PERSONAS.map((q) => [q, fn(q)]));
  return {
    viaje,
    personas: cada((q) => campos(PERSONA, raw.personas?.[q], `personas.${q}`, true)),
    plan: cada((q) => plan(raw.plan?.[q], `plan.${q}`)),
    aportes: Object.fromEntries(Object.entries(aportes).map(([key, value]) => [id(key), aporte(value, viaje)])),
    ...(raw.recordatorios !== undefined && { recordatorios: parseRecordatorios(raw.recordatorios) }),
  };
}

/** Takes a moved contribution out of the starting balance again: exactly, or by its amount if the balance changed since. */
function saca(datos, { quien: q, usd, antes, despues }) {
  const persona = datos.personas[q];
  persona.inicial = persona.inicial === despues ? antes : Math.max(0, centavos(persona.inicial - usd));
}

/** Each operation is checked on arrival and gives back how it changes the document. */
const OPS = {
  aporte(body) {
    const key = id(body.id);
    if (body.aporte === undefined) fail('aporte is missing');
    return (datos) => {
      // it is in the starting balance now: whoever still had it on screen cannot count it twice
      if (datos.movidos?.[key]) throw new GoneError('That contribution was moved');
      if (body.aporte === null) {
        delete datos.aportes[key];
        return;
      }
      if (!datos.aportes[key] && Object.keys(datos.aportes).length >= MAX_APORTES) fail('too many contributions');
      datos.aportes[key] = aporte(body.aporte, datos.viaje, datos.aportes[key]?.creado);
    };
  },

  /**
   * A contribution that was really savings from before: out of its month and into the starting balance.
   * `aporte` brings edited values. A retry finds it moved already and leaves the same result.
   */
  mover(body) {
    const key = id(body.id);
    const editado = body.aporte === undefined ? null : plata(body.aporte);
    return (datos) => {
      const previo = datos.movidos?.[key];
      const original = previo?.aporte ?? datos.aportes[key];
      if (!original) throw new GoneError('That contribution is not there');
      if (previo && !editado) return;
      if (previo) saca(datos, previo);
      const { quien: q, usd } = editado ?? original;
      const antes = datos.personas[q].inicial;
      const despues = monto(centavos(antes + usd), 'inicial');
      datos.personas[q].inicial = despues;
      delete datos.aportes[key];
      const { [key]: _, ...otros } = datos.movidos ?? {};
      datos.movidos = Object.fromEntries([...Object.entries(otros), [key, { quien: q, usd, antes, despues, aporte: original }]].slice(-MAX_MOVIDOS));
    };
  },

  /** The undo of `mover`. */
  devolver(body) {
    const key = id(body.id);
    return (datos) => {
      const previo = datos.movidos?.[key];
      if (!previo) {
        if (datos.aportes[key]) return;
        throw new GoneError('That contribution is not there');
      }
      saca(datos, previo);
      datos.aportes[key] = previo.aporte;
      delete datos.movidos[key];
      if (!Object.keys(datos.movidos).length) delete datos.movidos;
    };
  },

  recordatorio(body) {
    const key = id(body.id);
    const nuevo = body.recordatorio === null ? null : recordatorio(body.recordatorio);
    return (datos) => {
      if (!nuevo) {
        delete datos.recordatorios?.[key];
        return;
      }
      datos.recordatorios ??= {};
      const previo = datos.recordatorios[key];
      if (!previo && Object.keys(datos.recordatorios).length >= MAX_RECORDATORIOS) fail('too many reminders');
      datos.recordatorios[key] = previo ? recordatorio(body.recordatorio, previo) : nuevo;
    };
  },

  /** Ticks or unticks one, and nothing else of it: the text may be changing on the other phone. */
  hecho(body) {
    const key = id(body.id);
    if (typeof body.hecho !== 'boolean') fail('hecho must be true or false');
    return (datos) => {
      const actual = datos.recordatorios?.[key];
      if (!actual) throw new GoneError('That reminder is not there');
      if (body.hecho) actual.hecho ??= hoy();
      else delete actual.hecho;
    };
  },

  /** Many at once, from the loading script. The ones already there are left as they are. */
  recordatorios(body) {
    const nuevos = parseRecordatorios(body.recordatorios);
    return (datos) => {
      datos.recordatorios = { ...nuevos, ...datos.recordatorios };
      if (Object.keys(datos.recordatorios).length > MAX_RECORDATORIOS) fail('too many reminders');
    };
  },

  plan(body) {
    if (!isObject(body.meses) || !Object.keys(body.meses).length) fail('meses must name someone');
    const nuevos = Object.entries(body.meses).map(([q, value]) => [quien(q, 'meses'), plan(value, `meses.${q}`)]);
    return (datos) => {
      for (const [q, value] of nuevos) Object.assign(datos.plan[q], value);
    };
  },

  persona(body) {
    const q = quien(body.quien, 'quien');
    const nuevos = campos(PERSONA, body.campos, 'campos');
    return (datos) => void Object.assign(datos.personas[q], nuevos);
  },

  viaje(body) {
    const nuevos = campos(VIAJE, body.campos, 'campos');
    return (datos) => void fechas(Object.assign(datos.viaje, nuevos));
  },
};

export function parseOp(body) {
  if (typeof body.type !== 'string' || !Object.hasOwn(OPS, body.type)) fail('Unknown type');
  return OPS[body.type](body);
}
