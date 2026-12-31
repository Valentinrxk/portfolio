import { GRATIS, LUGARES_ROPA, NADA, PRENDAS, deFabrica, monedero, prendaDe } from '../../public/js/monedas.js';
import { LUGARES } from './grupo.js';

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
/** It exists, and it is not theirs to do. */
export class ForbiddenError extends Error {}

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

/** Whose something is: always one of `propios`, those the session can write for. */
const quien = (propios) => (value, at) => {
  if (propios !== PERSONAS && [...PERSONAS, ...LUGARES].includes(value) && !propios.includes(value)) throw new ForbiddenError('Not yours to change');
  return unaDe(propios)(value, at);
};
const moneda = unaDe(['USD', 'ARS']);

const PERSONA = { nombre, inicial: monto, compras: monto };
// how a newcomer drew their monkey. Red and blue are taken, by the headband and the flower of the owners
export const MONO = {
  pelo: ['plata', 'canela', 'miel', 'humo'],
  ojos: ['simples', 'pestanas', 'dormilones'],
  lleva: ['bufanda', 'anteojos', 'panuelo', 'lazo', 'aros', 'flor'],
  color: ['verde', 'mostaza', 'violeta', 'rosa', 'petroleo'],
};
const MONO_REGLAS = Object.fromEntries(Object.entries(MONO).map(([parte, valores]) => [parte, unaDe(valores)]));
const mono = (value, at) => completo(MONO_REGLAS, [], value, at);
const siONo = (value, at) => (typeof value === 'boolean' ? value : fail(`${at} must be true or false`));
// they have the warm clothes already. Only for whoever joins: the goal of the owners is what they say it is
const PERSONA_INVITADO = { ...PERSONA, mono, abrigo: siONo };
const VIAJE = { inicio: mes, viaje: mes, limite: mes, modo: unaDe(['sep', 'com']), pasaje: positivo, resto: monto, dolar: positivo };
// what the rest costs when they are more than two, if it is not the same. Null takes it out
const opcional = (value, at) => (value === null ? null : monto(value, at));
const VIAJE_GRUPO = { resto3: opcional, resto4: opcional, partes: (value) => (value === null ? null : parsePartes(value)) };
const sinNulos = (value) => {
  for (const name of Object.keys(value)) if (value[name] === null) delete value[name];
  return value;
};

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
function plata(raw, propios = PERSONAS) {
  if (!isObject(raw)) fail('aporte must be an object');
  const out = {
    quien: quien(propios)(raw.quien, 'aporte.quien'),
    monto: positivo(raw.monto, 'aporte.monto'),
    moneda: moneda(raw.moneda, 'aporte.moneda'),
  };
  if (out.moneda === 'ARS') out.dolar = positivo(raw.dolar, 'aporte.dolar');
  // worked out here, so the amount and its dollars can never disagree
  out.usd = centavos(out.monto / (out.dolar ?? 1));
  return out;
}

function aporte(raw, viaje, creado, propios) {
  const out = { ...plata(raw, propios), mes: mes(raw.mes, 'aporte.mes') };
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

/* ——— The route: the stops of the trip, their days, and the trains in between ——— */

/** What the image of the map covers, in degrees. The same as MAPA in public/js/recorrido.js. */
export const MARCO = { oeste: 134.95, este: 140.75, sur: 34.15, norte: 37.35 };
const PARADA_ID = /^[a-z0-9-]{1,40}$/;
const ARCHIVO = /^[a-z0-9]{1,40}$/;

/** Every field of `rules` has to be there but the `opcionales`, and nothing else. */
function completo(rules, opcionales, raw, at) {
  const out = campos(rules, raw, at);
  for (const name of Object.keys(rules)) if (out[name] === undefined && !opcionales.includes(name)) fail(`${at}.${name} is missing`);
  return out;
}
const lista = (de, min, max) => (value, at) => {
  if (!Array.isArray(value) || value.length < min || value.length > max) fail(`${at} must be a list of ${min} to ${max}`);
  return value.map((item, i) => de(item, `${at}[${i}]`));
};
const conTexto = (max) => (value, at) => texto(max)(value, at) || fail(`${at} is empty`);
const conForma = (forma) => (value, at) => (typeof value === 'string' && forma.test(value) ? value : fail(`${at} has characters it cannot have`));
const direccion = (value, at) => {
  const url = typeof value === 'string' && value.length <= 500 && /^https:\/\/\S+$/.test(value) && URL.canParse(value);
  return url ? value : fail(`${at} must be an https address`);
};
const coordenadas = (value, at) => {
  const [lat, lon] = Array.isArray(value) && value.length === 2 && value.every(Number.isFinite) ? value : fail(`${at} must be [lat, lon]`);
  return lat >= MARCO.sur && lat <= MARCO.norte && lon >= MARCO.oeste && lon <= MARCO.este ? [lat, lon] : fail(`${at} is out of the map`);
};
const cuantas = (value, at) => (Number.isInteger(value) && value >= 0 && value <= 99 ? value : fail(`${at} must be a whole number`));

/* ——— What the rest of the trip is made of, in the order it gets covered ——— */

const PARTE = { nombre: conTexto(60), usd: positivo, abrigo: (value, at) => value === true || fail(`${at} can only be true`) };
export function parsePartes(raw) {
  const out = lista((item, at) => completo(PARTE, ['abrigo'], item, at), 1, 12)(raw, 'partes');
  if (out.filter((p) => p.abrigo).length > 1) fail('partes can have a single one with abrigo');
  return out;
}

const ENLACE = { texto: conTexto(120), url: direccion };
const FOTO = { archivo: conForma(ARCHIVO), alt: conTexto(200), autor: conTexto(120), url: direccion, cuando: conTexto(160), licencia: conTexto(40), licenciaUrl: direccion };
const enlaces = lista((raw, at) => completo(ENLACE, [], raw, at), 0, 8);
const foto = (raw, at) => completo(FOTO, ['licenciaUrl'], raw, at);

/** A link is a piece of one of the texts next to it: if it is in none, it would never be seen. */
function conSusEnlaces(out, textos, at) {
  for (const { texto: pieza } of out.enlaces ?? []) if (!textos.some((t) => t?.includes(pieza))) fail(`${at}.enlaces: "${pieza}" is not in the text`);
  return out;
}
const COSA = { nombre: conTexto(80), texto: conTexto(700), dato: conTexto(500), enlaces, foto };
const cosa = (raw, at) => {
  const out = completo(COSA, ['dato', 'enlaces', 'foto'], raw, at);
  return conSusEnlaces(out, [out.texto, out.dato], at);
};
const DIA = { fecha: dia, titulo: conTexto(120), nota: conTexto(700), enlaces, cosas: lista(cosa, 0, 20) };
const unDia = (raw, at) => {
  const out = completo(DIA, ['nota', 'enlaces'], raw, at);
  return conSusEnlaces(out, [out.nota], at);
};
const PARADA = {
  id: conForma(PARADA_ID), nombre: conTexto(60), en: coordenadas, desde: dia, hasta: dia, noches: cuantas,
  resumen: conTexto(400), salida: conForma(PARADA_ID), dias: lista(unDia, 1, 40),
};
const parada = (raw, at) => {
  const out = completo(PARADA, ['salida'], raw, at);
  if (out.hasta < out.desde) fail(`${at}.hasta is before desde`);
  const fechas = out.dias.map((d) => d.fecha);
  if (fechas.some((fecha) => fecha < out.desde || fecha > out.hasta)) fail(`${at}.dias has a day out of the stay`);
  if (new Set(fechas).size !== fechas.length) fail(`${at}.dias has a day twice`);
  return out;
};
const TRAMO = { de: conForma(PARADA_ID), a: conForma(PARADA_ID), fecha: dia, dura: conTexto(60), como: conTexto(300), via: lista(coordenadas, 2, 100) };
const RECORRIDO = { paradas: lista(parada, 1, 30), tramos: lista((raw, at) => completo(TRAMO, [], raw, at), 0, 30) };

export function parseRecorrido(raw) {
  const out = completo(RECORRIDO, [], raw, 'recorrido');
  const porId = new Map(out.paradas.map((p) => [p.id, p]));
  if (porId.size !== out.paradas.length) fail('recorrido.paradas has an id twice');
  for (const { id: suyo, salida } of out.paradas) {
    if (salida !== undefined && (!porId.has(salida) || porId.get(salida).salida !== undefined)) fail(`recorrido: ${suyo} has to leave from a stay`);
  }
  const estadias = out.paradas.filter((p) => p.salida === undefined).sort((x, y) => (x.desde < y.desde ? -1 : x.desde > y.desde ? 1 : 0));
  if (!estadias.length) fail('recorrido has no stay');
  const pares = new Set();
  for (const { de, a } of out.tramos) {
    const i = estadias.findIndex((p) => p.id === de);
    if (i < 0 || estadias[i + 1]?.id !== a || pares.has(de)) fail(`recorrido: the train from ${de} to ${a} has to join a stay with the next one, once`);
    pares.add(de);
  }
  return out;
}

/* ——— The places of the trip, to find them once there ——— */

const MAX_LUGARES = 250;
const ZONA = { id: conForma(PARADA_ID), nombre: conTexto(60), ciudad: conTexto(60) };
// what may be missing, and what may be there without being sure of it
const DATOS_LUGAR = {
  japones: conTexto(80), direccion: conTexto(200), estacion: conTexto(120), salida: conTexto(120), llegar: conTexto(700),
  piso: conTexto(80), horario: conTexto(300), cierra: conTexto(160), nota: conTexto(700),
};
const LUGAR = {
  id: conForma(PARADA_ID), nombre: conTexto(80), zona: conForma(PARADA_ID), categoria: conTexto(40), que: conTexto(400), mapa: direccion, dias: lista(dia, 0, 40),
  ...DATOS_LUGAR, opcional: (value, at) => value === true || fail(`${at} can only be true`), sinConfirmar: lista(unaDe(Object.keys(DATOS_LUGAR)), 0, Object.keys(DATOS_LUGAR).length), fuente: direccion,
};
const sinRepetir = (values, at) => (new Set(values).size === values.length ? values : fail(`${at} has something twice`));
const unLugar = (raw, at) => {
  const out = completo(LUGAR, [...Object.keys(DATOS_LUGAR), 'opcional', 'sinConfirmar', 'fuente'], raw, at);
  sinRepetir(out.dias, `${at}.dias`);
  for (const name of sinRepetir(out.sinConfirmar ?? [], `${at}.sinConfirmar`)) if (out[name] === undefined) fail(`${at}.sinConfirmar: there is no ${name}`);
  return out;
};
const LISTADO = { zonas: lista((raw, at) => completo(ZONA, [], raw, at), 1, 40), categorias: lista(conTexto(40), 1, 12), lugares: lista(unLugar, 1, MAX_LUGARES) };

export function parseLugares(raw) {
  const out = completo(LISTADO, [], raw, 'lugares');
  const zonas = sinRepetir(out.zonas.map((z) => z.id), 'lugares.zonas');
  sinRepetir(out.categorias, 'lugares.categorias');
  sinRepetir(out.lugares.map((l) => l.id), 'lugares.lugares');
  for (const { id: suyo, zona, categoria } of out.lugares) {
    if (!zonas.includes(zona)) fail(`lugares: ${suyo} is in a zone that is not there`);
    if (!out.categorias.includes(categoria)) fail(`lugares: ${suyo} is in a category that is not there`);
  }
  return out;
}

// the day it was ticked, where they live
const hoy = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Argentina/Buenos_Aires' }).format(new Date());

/* ——— The shop: what each one owns and wears. The coins are never stored, see public/js/monedas.js ——— */

const unaPrenda = (lista) => (value, at) => (typeof value === 'string' && Object.hasOwn(lista, value) ? value : fail(`${at} is not a thing of the shop`));
const enVenta = unaPrenda(PRENDAS);
const lugarRopa = unaDe(LUGARES_ROPA);
const ropaDe = (lugar, value, at) => (unaPrenda({ ...PRENDAS, ...GRATIS })(value, at) && prendaDe(value).lugar === lugar ? value : fail(`${at} does not go there`));

function parseRopero(raw, at) {
  const { tiene, puesto } = completo({
    tiene: lista(enVenta, 0, Object.keys(PRENDAS).length),
    puesto: (value, en) => (isObject(value) ? Object.fromEntries(Object.entries(value).map(([lugar, x]) => [lugarRopa(lugar, en), x === NADA ? x : ropaDe(lugar, x, `${en}.${lugar}`)])) : fail(`${en} must be an object`)),
  }, [], raw, at);
  if (new Set(tiene).size !== tiene.length) fail(`${at}.tiene has a thing twice`);
  if (Object.values(puesto).some((x) => Object.hasOwn(PRENDAS, x) && !tiene.includes(x))) fail(`${at}.puesto has something that is not theirs`);
  return { tiene, puesto };
}

/** Changes the clothes of someone. What they came with is not written down, so whoever changes nothing has nothing stored. */
function cambiaRopero(persona, q, cambia) {
  const ropero = { tiene: [...(persona.ropero?.tiene ?? [])], puesto: { ...persona.ropero?.puesto } };
  cambia(ropero);
  const suyo = deFabrica(q, persona.mono);
  for (const [donde, x] of Object.entries(ropero.puesto)) {
    if (x === suyo || (x === NADA && prendaDe(suyo)?.lugar !== donde)) delete ropero.puesto[donde];
  }
  if (ropero.tiene.length || Object.keys(ropero.puesto).length) persona.ropero = ropero;
  else delete persona.ropero;
}

/** The whole document, for the first load. */
export function parseDatos(raw) {
  if (!isObject(raw)) fail('datos must be an object');
  // whoever joined comes in by their link, never in a file. Better to stop than to lose them without a word
  if (raw.invitados !== undefined) fail('datos.invitados cannot be loaded');
  if (!isObject(raw.viaje)) fail('viaje must be an object');
  const { resto3, resto4, partes, ...viajeBase } = raw.viaje;
  const viaje = fechas({
    ...campos(VIAJE, viajeBase, 'viaje', true),
    ...(resto3 !== undefined && { resto3: monto(resto3, 'viaje.resto3') }),
    ...(resto4 !== undefined && { resto4: monto(resto4, 'viaje.resto4') }),
    ...(partes !== undefined && { partes: parsePartes(partes) }),
  });
  const aportes = raw.aportes ?? {};
  if (!isObject(aportes) || Object.keys(aportes).length > MAX_APORTES) fail('aportes must be an object');
  const cada = (fn) => Object.fromEntries(PERSONAS.map((q) => [q, fn(q)]));
  return {
    viaje,
    personas: cada((q) => ({
      ...campos(PERSONA, raw.personas?.[q], `personas.${q}`, true),
      ...(raw.personas[q].ropero !== undefined && { ropero: parseRopero(raw.personas[q].ropero, `personas.${q}.ropero`) }),
    })),
    plan: cada((q) => plan(raw.plan?.[q], `plan.${q}`)),
    aportes: Object.fromEntries(Object.entries(aportes).map(([key, value]) => [id(key), aporte(value, viaje)])),
    ...(raw.recordatorios !== undefined && { recordatorios: parseRecordatorios(raw.recordatorios) }),
    ...(raw.recorrido !== undefined && { recorrido: parseRecorrido(raw.recorrido) }),
    ...(raw.lugares !== undefined && { lugares: parseLugares(raw.lugares) }),
  };
}

/** Takes a moved contribution out of the starting balance again: exactly, or by its amount if the balance changed since. */
function saca(datos, { quien: q, usd, antes, despues }) {
  const persona = datos.personas[q];
  persona.inicial = persona.inicial === despues ? antes : Math.max(0, centavos(persona.inicial - usd));
}

const REF = /^[a-f0-9]{8}$/;
const lugar = (value) => unaDe(LUGARES)(value, 'lugar');

/** Each operation is checked on arrival and gives back how it changes the document. `propios`: who the session can write for. */
const OPS = {
  aporte(body, propios) {
    const key = id(body.id);
    if (body.aporte === undefined) fail('aporte is missing');
    if (body.aporte !== null) plata(body.aporte, propios);
    return (datos) => {
      // it is in the starting balance now: whoever still had it on screen cannot count it twice
      if (datos.movidos?.[key]) throw new GoneError('That contribution was moved');
      if (body.aporte === null) {
        delete datos.aportes[key];
        return;
      }
      if (!datos.aportes[key] && Object.keys(datos.aportes).length >= MAX_APORTES) fail('too many contributions');
      datos.aportes[key] = aporte(body.aporte, datos.viaje, datos.aportes[key]?.creado, propios);
    };
  },

  /**
   * A contribution that was really savings from before: out of its month and into the starting balance.
   * `aporte` brings edited values. A retry finds it moved already and leaves the same result.
   */
  mover(body, propios) {
    const key = id(body.id);
    const editado = body.aporte === undefined ? null : plata(body.aporte, propios);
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

  /** The whole route at once, from the loading script. */
  recorrido(body) {
    const nuevo = body.recorrido === null ? null : parseRecorrido(body.recorrido);
    return (datos) => {
      if (nuevo) datos.recorrido = nuevo;
      else delete datos.recorrido;
    };
  },

  /** The whole list of places at once, from the loading script. */
  lugares(body) {
    const nuevos = body.lugares === null ? null : parseLugares(body.lugares);
    return (datos) => {
      if (nuevos) datos.lugares = nuevos;
      else delete datos.lugares;
    };
  },

  plan(body, propios) {
    if (!isObject(body.meses) || !Object.keys(body.meses).length) fail('meses must name someone');
    const nuevos = Object.entries(body.meses).map(([q, value]) => [quien(propios)(q, 'meses'), plan(value, `meses.${q}`)]);
    return (datos) => {
      for (const [q, value] of nuevos) Object.assign(datos.plan[q], value);
    };
  },

  persona(body, propios) {
    const q = quien(propios)(body.quien, 'quien');
    const nuevos = campos(propios === PERSONAS ? PERSONA : PERSONA_INVITADO, body.campos, 'campos');
    return (datos) => {
      const persona = datos.personas[q];
      const llevaba = persona.mono?.lleva;
      Object.assign(persona, nuevos);
      if (nuevos.abrigo === false) delete persona.abrigo;
      // what they just chose for their monkey shows, whatever was in its place
      if (persona.ropero && nuevos.mono && nuevos.mono.lleva !== llevaba) cambiaRopero(persona, q, ({ puesto }) => { delete puesto[prendaDe(nuevos.mono.lleva).lugar]; });
    };
  },

  /** Buys a thing and puts it on. Whoever has it already is not charged again, so a retry is safe. */
  comprar(body, propios) {
    const q = quien(propios)(body.quien, 'quien');
    const prenda = enVenta(body.prenda, 'prenda');
    return (datos) => {
      const persona = datos.personas[q];
      if (persona.ropero?.tiene.includes(prenda)) return;
      if (monedero(datos, q, hoy().slice(0, 7)).saldo < PRENDAS[prenda].precio) throw new GoneError('Not enough coins');
      cambiaRopero(persona, q, ({ tiene, puesto }) => {
        tiene.push(prenda);
        puesto[PRENDAS[prenda].lugar] = prenda;
      });
    };
  },

  /** Gives a thing back for all it cost, and takes it off. */
  regresar(body, propios) {
    const q = quien(propios)(body.quien, 'quien');
    const prenda = enVenta(body.prenda, 'prenda');
    return (datos) => {
      if (!datos.personas[q].ropero?.tiene.includes(prenda)) return;
      cambiaRopero(datos.personas[q], q, (ropero) => {
        ropero.tiene = ropero.tiene.filter((x) => x !== prenda);
        if (ropero.puesto[PRENDAS[prenda].lugar] === prenda) delete ropero.puesto[PRENDAS[prenda].lugar];
      });
    };
  },

  /** Puts something on in its place, or with null leaves that place empty. */
  vestir(body, propios) {
    const q = quien(propios)(body.quien, 'quien');
    const donde = lugarRopa(body.lugar, 'lugar');
    const prenda = body.prenda === null ? NADA : ropaDe(donde, body.prenda, 'prenda');
    return (datos) => {
      const persona = datos.personas[q];
      if (Object.hasOwn(PRENDAS, prenda) && !persona.ropero?.tiene.includes(prenda)) throw new GoneError('That is not theirs any more');
      cambiaRopero(persona, q, ({ puesto }) => { puesto[donde] = prenda; });
    };
  },

  viaje(body) {
    const nuevos = campos({ ...VIAJE, ...VIAJE_GRUPO }, body.campos, 'campos');
    return (datos) => void fechas(sinNulos(Object.assign(datos.viaje, nuevos)));
  },

  /**
   * A place for someone new, or with `lugar` a new link for whoever has it: the old one and its sessions stop working.
   * `llave` comes from the server: { ref, hash }. Gives back the place.
   */
  invitar(body, _, llave) {
    const pedido = body.lugar === undefined ? null : lugar(body.lugar);
    return (datos) => {
      if (pedido) {
        const actual = datos.invitados?.[pedido];
        if (!actual || actual.ref !== body.ref) throw new GoneError('That place changed');
        actual.hash = llave.hash;
        return pedido;
      }
      const libre = LUGARES.find((q) => !datos.invitados?.[q]);
      if (!libre) throw new GoneError('There is no place left');
      datos.invitados = { ...datos.invitados, [libre]: { ref: llave.ref, hash: llave.hash } };
      return libre;
    };
  },

  /** Takes someone out with all that is theirs, or cancels an invitation. `dentro` says which of the two was meant. */
  sacar(body) {
    const q = lugar(body.lugar);
    if (typeof body.ref !== 'string' || !REF.test(body.ref)) fail('ref is missing');
    if (typeof body.dentro !== 'boolean') fail('dentro must be true or false');
    return (datos) => {
      const actual = datos.invitados?.[q];
      if (!actual) return;
      if (actual.ref !== body.ref || Boolean(actual.persona) !== body.dentro) throw new GoneError('That place changed');
      delete datos.invitados[q];
      if (!Object.keys(datos.invitados).length) delete datos.invitados;
    };
  },
};
// what a newcomer can do once they are in, always on their own things
const OPS_INVITADO = ['aporte', 'mover', 'devolver', 'plan', 'persona', 'comprar', 'regresar', 'vestir'];

/** An operation of the owners. */
export function parseOp(body, llave) {
  if (body.type === 'unirse') throw new ForbiddenError('Not for the owners');
  if (typeof body.type !== 'string' || !Object.hasOwn(OPS, body.type)) fail('Unknown type');
  return OPS[body.type](body, PERSONAS, llave);
}

/** An operation of the newcomer in that place. */
export function parseOpInvitado(body, q) {
  if (!OPS_INVITADO.includes(body.type)) throw new ForbiddenError('Not yours to change');
  return OPS[body.type](body, [q]);
}

/** Coming in, with everything said on the way. The plan starts this month. A retry finds them in already. */
export function parseUnirse(body) {
  const persona = campos({ ...PERSONA, mono }, { nombre: body.nombre, inicial: body.inicial, compras: 0, mono: body.mono }, 'unirse', true);
  if (body.abrigo !== undefined && siONo(body.abrigo, 'unirse.abrigo')) persona.abrigo = true;
  const { v, c } = isObject(body.porMes) ? body.porMes : fail('porMes must be an object');
  const porMes = { v: monto(v, 'porMes.v'), c: moneda(c, 'porMes.c') };
  return ({ viaje }, lugarSuyo) => {
    if (lugarSuyo.persona) return;
    const mesDeHoy = hoy().slice(0, 7);
    const desde = mesDeHoy < viaje.inicio ? viaje.inicio : mesDeHoy > viaje.viaje ? viaje.viaje : mesDeHoy;
    const [anio, m] = desde.split('-').map(Number);
    const meses = Array.from({ length: Math.min(MAX_MESES, pasos(desde, viaje.viaje) + 1) }, (_, i) => new Date(Date.UTC(anio, m - 1 + i)).toISOString().slice(0, 7));
    Object.assign(lugarSuyo, { persona: { ...persona, desde }, plan: Object.fromEntries(meses.map((mes) => [mes, { ...porMes }])), aportes: {} });
  };
}
