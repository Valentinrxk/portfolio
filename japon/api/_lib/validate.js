const ID = /^[a-f0-9]{16}$/;
const MES = /^\d{4}-(0[1-9]|1[0-2])$/;
const FECHA = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/;
const MAX_MONTO = 1e10;
const MAX_MESES = 60;
const MAX_APORTES = 2000;
const PERSONAS = ['a', 'b'];

export class InvalidError extends Error {}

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

function aporte(raw, viaje, creado) {
  if (!isObject(raw)) fail('aporte must be an object');
  const out = {
    quien: quien(raw.quien, 'aporte.quien'),
    mes: mes(raw.mes, 'aporte.mes'),
    monto: positivo(raw.monto, 'aporte.monto'),
    moneda: moneda(raw.moneda, 'aporte.moneda'),
  };
  if (out.mes < viaje.inicio || out.mes > viaje.viaje) fail('aporte.mes is out of the plan');
  if (out.moneda === 'ARS') out.dolar = positivo(raw.dolar, 'aporte.dolar');
  if (raw.creado !== undefined && !(typeof raw.creado === 'string' && FECHA.test(raw.creado))) fail('aporte.creado must be an ISO date');
  // worked out here, so the amount and its dollars can never disagree
  out.usd = Math.round((out.monto / (out.dolar ?? 1)) * 100) / 100;
  out.creado = creado ?? raw.creado ?? new Date().toISOString();
  return out;
}

const id = (value) => (typeof value === 'string' && ID.test(value) ? value : fail('id must be 16 lowercase hex characters'));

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
  };
}

/** Each operation is checked on arrival and gives back how it changes the document. */
const OPS = {
  aporte(body) {
    const key = id(body.id);
    if (body.aporte === undefined) fail('aporte is missing');
    return (datos) => {
      if (body.aporte === null) {
        delete datos.aportes[key];
        return;
      }
      if (!datos.aportes[key] && Object.keys(datos.aportes).length >= MAX_APORTES) fail('too many contributions');
      datos.aportes[key] = aporte(body.aporte, datos.viaje, datos.aportes[key]?.creado);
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
