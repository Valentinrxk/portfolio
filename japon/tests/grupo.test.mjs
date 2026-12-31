import assert from 'node:assert/strict';
import { test } from 'node:test';
import { costoGrupo, restoPara, sumaGrupo, vistaDe } from '../api/_lib/grupo.js';
import { createHandlers } from '../api/_lib/handlers.js';
import { ConflictError, DATOS } from '../api/_lib/storage.js';
import { crearCuentas, sumarMes } from '../public/js/cuentas.js';
import { cuantos, enFila, pronostico } from '../public/js/grupo.js';
import { createMemoryStorage } from '../scripts/memoria.mjs';

const KEY = 'una-clave-de-prueba';
const URL_ = 'https://example.com/api/ahorro';
const hex = (n) => n.toString(16).padStart(16, '0');
const MONO = { pelo: 'miel', ojos: 'simples', lleva: 'bufanda', color: 'verde' };
const alta = (over = {}) => ({ type: 'unirse', nombre: 'Tres', mono: MONO, inicial: 0, porMes: { v: 0, c: 'USD' }, ...over });

const datos = () => ({
  viaje: { inicio: '2030-01', viaje: '2030-06', limite: '2030-03', modo: 'sep', pasaje: 100, resto: 50, dolar: 10 },
  personas: { a: { nombre: 'Uno', inicial: 5, compras: 0 }, b: { nombre: 'Dos', inicial: 0, compras: 0 } },
  plan: { a: { '2030-01': { v: 20, c: 'USD' } }, b: { '2030-01': { v: 300, c: 'ARS' } } },
  aportes: {},
});

async function setup(inicial = datos()) {
  const storage = createMemoryStorage();
  const waits = [];
  const api = createHandlers({ storage, key: KEY, wait: async (ms) => void waits.push(ms), log: () => {} });
  const post = (body, headers = {}) => api.POST(new Request(URL_, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body) }));
  const respuestas = [];
  const cliente = (cookie) => {
    const anota = async (res) => {
      const texto = await res.text();
      respuestas.push({ cookie, texto });
      return { status: res.status, texto, ...JSON.parse(texto) };
    };
    return {
      cookie,
      op: async (body) => anota(await post(body, { cookie })),
      leer: async () => anota(await api.GET(new Request(URL_, { headers: { cookie } }))),
    };
  };
  const entrar = async (body) => {
    const res = await post({ type: 'sesion', ...body });
    return { status: res.status, texto: await res.text(), cookie: (res.headers.get('set-cookie') ?? '').split(';')[0], cabecera: res.headers.get('set-cookie') };
  };
  const duenos = cliente((await entrar({ clave: KEY })).cookie);
  assert.equal((await duenos.op({ type: 'importar', datos: inicial })).status, 200);
  const crudo = async () => (await storage.read(DATOS)).value;
  /** An invitation, taken: gives back the session of the one who came in. */
  const suma = async (over) => {
    const { invitacion, lugar } = await duenos.op({ type: 'invitar' });
    const yo = cliente((await entrar({ invitacion })).cookie);
    const { status } = await yo.op(alta(over));
    assert.equal(status, 200);
    return { ...yo, invitacion, lugar };
  };
  return { api, storage, waits, duenos, cliente, entrar, crudo, suma, respuestas, post };
}

/* ——— The sums ——— */

test('the group: everything saved by everybody, and people times what each one needs', () => {
  const d = datos();
  d.personas.a.compras = 999;
  d.aportes = { [hex(1)]: { quien: 'b', mes: '2030-01', usd: 10.5 } };
  assert.deepEqual(sumaGrupo(d), { gente: 2, ya: 15.5, resto: 50, costo: 300 });
  d.invitados = {
    c: { ref: 'x', hash: 'x', persona: { nombre: 'Tres', inicial: 40, compras: 7 }, plan: {}, aportes: { [hex(1)]: { quien: 'c', mes: '2030-01', usd: 2.25 } } },
    d: { ref: 'y', hash: 'y' },
  };
  assert.deepEqual(sumaGrupo(d), { gente: 3, ya: 57.75, resto: 50, costo: 450 }, 'an invitation nobody took does not count');
  d.invitados.d.persona = { nombre: 'Cuatro', inicial: 0, compras: 0 };
  d.invitados.d.aportes = {};
  assert.deepEqual(sumaGrupo(d), { gente: 4, ya: 57.75, resto: 50, costo: 600 });
});

test('the rest of the trip can depend on how many they are', () => {
  const { viaje } = datos();
  assert.deepEqual([2, 3, 4].map((n) => restoPara(viaje, n)), [50, 50, 50]);
  const otro = { ...viaje, resto3: 60, resto4: 0 };
  assert.deepEqual([2, 3, 4].map((n) => restoPara(otro, n)), [50, 60, 0]);
  assert.deepEqual([2, 3, 4].map((n) => costoGrupo(otro, n)), [300, 480, 400]);
});

test('nobody else moves when someone joins, and each goal follows the size', async () => {
  const { duenos, suma } = await setup();
  const cuentas = (d) => crearCuentas(d, '2030-01');
  const antes = cuentas((await duenos.leer()).datos).persona('a');
  const c = await suma({ inicial: 30, porMes: { v: 12, c: 'USD' } });
  assert.deepEqual(cuentas((await duenos.leer()).datos).persona('a'), antes);
  await duenos.op({ type: 'viaje', campos: { resto3: 80 } });
  assert.equal(cuentas((await duenos.leer()).datos).persona('a').meta, 180);
  const suyo = cuentas((await c.leer()).datos).persona('c');
  assert.deepEqual([suyo.ya, suyo.fin, suyo.meta], [30, 30 + 12 * 6, 180]);
});

/* ——— The data of the two of them stays as it is ——— */

test('without newcomers the document and the answers do not change', async () => {
  const { duenos, crudo } = await setup();
  assert.deepEqual((await duenos.leer()).datos, datos());
  const antes = JSON.stringify(await crudo());
  const { lugar, invitacion, datos: conLugar } = await duenos.op({ type: 'invitar' });
  assert.equal(lugar, 'c');
  assert.ok(invitacion.length >= 22);
  assert.equal(conLugar.grupo.gente, 2);
  const { ref } = conLugar.grupo.otros.c;
  assert.equal((await duenos.op({ type: 'sacar', lugar, ref, dentro: false })).status, 200);
  assert.equal(JSON.stringify(await crudo()), antes);
});

test('taking someone out leaves the others as they were, byte for byte', async () => {
  const { duenos, suma, crudo } = await setup();
  const antes = JSON.stringify(await crudo());
  const c = await suma({ inicial: 77 });
  await c.op({ type: 'aporte', id: hex(9), aporte: { quien: 'c', mes: '2030-02', monto: 3, moneda: 'USD' } });
  const { grupo } = (await duenos.leer()).datos;
  assert.equal((await duenos.op({ type: 'sacar', lugar: 'c', ref: grupo.otros.c.ref, dentro: false })).status, 409, 'cancelling an invitation never takes out who already came in');
  assert.equal((await duenos.op({ type: 'sacar', lugar: 'c', ref: 'ffffffff', dentro: true })).status, 409, 'someone else has that place now');
  assert.equal((await duenos.op({ type: 'sacar', lugar: 'c', ref: grupo.otros.c.ref, dentro: true })).status, 200);
  assert.equal(JSON.stringify(await crudo()), antes);
  assert.equal((await c.leer()).status, 401);
  assert.equal((await c.op({ type: 'persona', quien: 'c', campos: { inicial: 1 } })).status, 401);
  assert.equal((await duenos.op({ type: 'sacar', lugar: 'c', ref: grupo.otros.c.ref, dentro: true })).status, 200, 'a retry is fine');
  assert.equal(JSON.stringify(await crudo()), antes);
});

test('a document with newcomers is never loaded as if it had none', async () => {
  const { api } = await setup();
  const vacio = createHandlers({ storage: createMemoryStorage(), key: KEY, wait: async () => {} });
  assert.ok(api);
  const res = await vacio.POST(new Request(URL_, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ type: 'sesion', clave: KEY }) }));
  const cookie = res.headers.get('set-cookie').split(';')[0];
  const carga = await vacio.POST(new Request(URL_, { method: 'POST', headers: { 'content-type': 'application/json', cookie }, body: JSON.stringify({ type: 'importar', datos: { ...datos(), invitados: {} } }) }));
  assert.equal(carga.status, 400);
});

/* ——— Getting in ——— */

test('the code is random, only its hash is kept, and it gives a session of its own', async () => {
  const { duenos, entrar, crudo, cliente } = await setup();
  const { invitacion } = await duenos.op({ type: 'invitar' });
  assert.match(invitacion, /^[\w-]{43}$/);
  assert.ok(!JSON.stringify(await crudo()).includes(invitacion));
  assert.ok(!(await duenos.leer()).texto.includes((await crudo()).invitados.c.hash), 'nor does the hash go out');
  const uno = await entrar({ invitacion });
  assert.equal(uno.status, 200);
  assert.equal(uno.texto, '{"ok":true}');
  for (const part of ['HttpOnly', 'Secure', 'SameSite=Strict', 'Path=/api', 'Max-Age=31536000']) assert.ok(uno.cabecera.includes(part), part);
  assert.notEqual(uno.cookie, duenos.cookie);
  assert.equal((await entrar({ invitacion })).cookie, uno.cookie, 'the same link works on another device');
  const { datos: d } = await cliente(uno.cookie).leer();
  assert.deepEqual([d.yo, d.pendiente, d.grupo.gente, Object.keys(d.grupo.otros)], ['c', true, 3, ['a', 'b']]);
});

test('wrong, cancelled and renewed codes: one plain answer, after a wait', async () => {
  const { duenos, entrar, waits, suma, cliente } = await setup();
  const { invitacion, datos: d } = await duenos.op({ type: 'invitar' });
  const vieja = await entrar({ invitacion });
  await duenos.op({ type: 'sacar', lugar: 'c', ref: d.grupo.otros.c.ref, dentro: false });
  waits.length = 0;
  const malas = [];
  for (const x of [invitacion, 'A'.repeat(43), '', 5, null, {}, 'x'.repeat(5000)]) malas.push(await entrar({ invitacion: x }));
  assert.ok(malas.every((r) => r.status === 401 && r.texto === malas[0].texto && !r.cabecera));
  assert.equal(malas[0].texto, (await entrar({ clave: 'cualquiera' })).texto);
  assert.equal(waits.length, 8);
  assert.ok(waits.every((ms) => ms >= 800));
  assert.equal((await cliente(vieja.cookie).leer()).status, 401);

  const c = await suma({ nombre: 'Tres' });
  const { ref } = (await duenos.leer()).datos.grupo.otros.c;
  const nueva = await duenos.op({ type: 'invitar', lugar: 'c', ref });
  assert.equal(nueva.status, 200);
  assert.equal((await c.leer()).status, 401, 'the sessions of the old link end');
  assert.equal((await entrar({ invitacion: c.invitacion })).status, 401);
  const otra = cliente((await entrar({ invitacion: nueva.invitacion })).cookie);
  assert.equal((await otra.leer()).datos.personas.c.nombre, 'Tres', 'and everything is still there');
  assert.equal((await duenos.op({ type: 'invitar', lugar: 'c', ref: 'ffffffff' })).status, 409);
  assert.equal((await duenos.op({ type: 'invitar', lugar: 'd', ref: 'ffffffff' })).status, 409);
});

test('four at most', async () => {
  const { duenos, suma } = await setup();
  await suma();
  const { lugar } = await duenos.op({ type: 'invitar' });
  assert.equal(lugar, 'd');
  assert.equal((await duenos.op({ type: 'invitar' })).status, 409);
  const dos = await setup();
  const juntas = await Promise.all([dos.duenos.op({ type: 'invitar' }), dos.duenos.op({ type: 'invitar' }), dos.duenos.op({ type: 'invitar' })]);
  assert.deepEqual(juntas.map((r) => r.status).sort(), [200, 200, 409]);
});

test('joining happens once, starts this month, and is checked', async () => {
  const mes = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Argentina/Buenos_Aires' }).format(new Date()).slice(0, 7);
  const d = datos();
  d.viaje = { ...d.viaje, inicio: sumarMes(mes, -4), viaje: sumarMes(mes, 3), limite: mes };
  d.plan = { a: {}, b: {} };
  const { duenos, entrar, cliente, crudo } = await setup(d);
  const { invitacion } = await duenos.op({ type: 'invitar' });
  const c = cliente((await entrar({ invitacion })).cookie);
  assert.equal((await c.op({ type: 'persona', quien: 'c', campos: { inicial: 1 } })).status, 403, 'not in yet');
  for (const mal of [
    { nombre: ' ' }, { nombre: 'x'.repeat(25) }, { inicial: -1 }, { inicial: '5' }, { porMes: { v: -1, c: 'USD' } }, { porMes: { v: 1, c: 'X' } }, { porMes: null },
    { mono: null }, { mono: { ...MONO, pelo: 'azul' } }, { mono: { ...MONO, color: 'rojo' } }, { mono: { ...MONO, color: 'azul' } }, { mono: { ...MONO, lleva: 'gorro' } }, { mono: { ...MONO, extra: 1 } }, { mono: { pelo: 'miel' } },
  ]) assert.equal((await c.op(alta(mal))).status, 400, JSON.stringify(mal));
  const { datos: suyo } = await c.op(alta({ inicial: 12, porMes: { v: 900, c: 'ARS' } }));
  assert.equal(suyo.viaje.inicio, mes);
  assert.deepEqual(Object.keys(suyo.plan.c), [0, 1, 2, 3].map((i) => sumarMes(mes, i)));
  const antes = await crudo();
  assert.equal((await c.op(alta({ nombre: 'Otro', inicial: 99 }))).datos.personas.c.nombre, 'Tres');
  assert.deepEqual(await crudo(), antes, 'a retry changes nothing');
  assert.equal((await c.op({ type: 'aporte', id: hex(1), aporte: { quien: 'c', mes: sumarMes(mes, -1), monto: 3, moneda: 'USD' } })).status, 400);
  // the trip moved to before they came in: there is still a month to show
  await duenos.op({ type: 'viaje', campos: { viaje: sumarMes(mes, -2) } });
  assert.equal((await c.leer()).datos.viaje.inicio, sumarMes(mes, -2));
});

/* ——— What each one can do ——— */

test('a newcomer does everything with their own things', async () => {
  const { suma, crudo } = await setup();
  const c = await suma({ inicial: 10 });
  const aporte = { quien: 'c', mes: '2030-02', monto: 30, moneda: 'USD' };
  assert.equal((await c.op({ type: 'aporte', id: hex(1), aporte })).datos.aportes[hex(1)].usd, 30);
  let r = await c.op({ type: 'mover', id: hex(1) });
  assert.deepEqual([r.datos.personas.c.inicial, r.datos.aportes], [40, {}]);
  r = await c.op({ type: 'devolver', id: hex(1) });
  assert.deepEqual([r.datos.personas.c.inicial, r.datos.movidos], [10, undefined]);
  assert.equal((await c.op({ type: 'plan', meses: { c: { '2030-02': { v: 5, c: 'USD' } } } })).datos.plan.c['2030-02'].v, 5);
  assert.equal((await c.op({ type: 'persona', quien: 'c', campos: { nombre: 'Cata', compras: 4, mono: { ...MONO, lleva: 'flor' } } })).datos.personas.c.mono.lleva, 'flor');
  assert.equal((await c.op({ type: 'aporte', id: hex(1), aporte: null })).status, 200);
  const { invitados: _, ...resto } = await crudo();
  assert.deepEqual(resto, datos(), 'and nothing of the others moved');
});

test('everything else is not theirs to do', async () => {
  const { suma, crudo, duenos } = await setup();
  const c = await suma();
  const d = await suma({ nombre: 'Cuatro' });
  const antes = await crudo();
  const aporte = { mes: '2030-02', monto: 30, moneda: 'USD' };
  const { ref } = (await duenos.leer()).datos.grupo.otros.d;
  for (const body of [
    { type: 'viaje', campos: { pasaje: 1 } }, { type: 'recordatorio', id: hex(1), recordatorio: { texto: 'x', desde: '2030-01' } }, { type: 'recordatorios', recordatorios: {} },
    { type: 'hecho', id: hex(1), hecho: true }, { type: 'recorrido', recorrido: null }, { type: 'lugares', lugares: null }, { type: 'importar', datos: datos() },
    { type: 'invitar' }, { type: 'invitar', lugar: 'd', ref }, { type: 'sacar', lugar: 'd', ref, dentro: true }, { type: 'nada' }, { type: '__proto__' }, {},
    ...['a', 'b', 'd'].flatMap((quien) => [
      { type: 'aporte', id: hex(1), aporte: { ...aporte, quien } }, { type: 'plan', meses: { [quien]: {} } }, { type: 'plan', meses: { c: {}, [quien]: {} } },
      { type: 'persona', quien, campos: { inicial: 0 } },
    ]),
  ]) assert.equal((await c.op(body)).status, 403, JSON.stringify(body));
  for (const quien of ['c', 'd']) {
    for (const body of [
      { type: 'aporte', id: hex(1), aporte: { ...aporte, quien } }, { type: 'plan', meses: { [quien]: {} } }, { type: 'persona', quien, campos: { inicial: 0 } }, { type: 'mover', id: hex(1), aporte: { quien, monto: 1, moneda: 'USD' } },
    ]) assert.equal((await duenos.op(body)).status, 400, JSON.stringify(body));
  }
  assert.equal((await duenos.op(alta())).status, 403);
  assert.deepEqual(await crudo(), antes);
  assert.ok(d.cookie !== c.cookie);
});

test('an id of someone else looks like one that is not there, and is never written over', async () => {
  const { suma, duenos, crudo } = await setup();
  const c = await suma();
  const d = await suma({ nombre: 'Cuatro' });
  const de = (quien, monto) => ({ quien, mes: '2030-02', monto, moneda: 'USD' });
  await duenos.op({ type: 'aporte', id: hex(1), aporte: de('a', 11) });
  await duenos.op({ type: 'aporte', id: hex(2), aporte: de('b', 12) });
  await duenos.op({ type: 'mover', id: hex(2) });
  await d.op({ type: 'aporte', id: hex(3), aporte: de('d', 13) });
  const antes = await crudo();
  const nadie = hex(99);
  for (const [quien, suyos] of [[c, [hex(1), hex(2), hex(3)]], [duenos, [hex(3)]]]) {
    for (const op of [(id) => ({ type: 'mover', id }), (id) => ({ type: 'devolver', id }), (id) => ({ type: 'aporte', id, aporte: null })]) {
      const falsa = await quien.op(op(nadie));
      for (const id of suyos) {
        const r = await quien.op(op(id));
        assert.deepEqual([r.status, r.texto], [falsa.status, falsa.texto]);
      }
    }
  }
  assert.deepEqual(await crudo(), antes);
  assert.equal((await c.op({ type: 'aporte', id: hex(1), aporte: de('c', 5) })).status, 200, 'the same id can be used by both');
  const d1 = await crudo();
  assert.equal(d1.aportes[hex(1)].usd, 11);
  assert.equal(d1.invitados.c.aportes[hex(1)].usd, 5);
});

/* ——— Privacy ——— */

test('no answer of any operation carries what someone must not see', async () => {
  // every figure and name can be recognised: 71xxx is a, 72xxx b, 73xxx c and 74xxx d
  const base = { a: 71000, b: 72000, c: 73000, d: 74000 };
  const marca = (q, i) => base[q] + i;
  const inicial = {
    viaje: { inicio: '2030-01', viaje: '2030-12', limite: '2030-06', modo: 'com', pasaje: 100, resto: 50, dolar: 10, partes: [{ nombre: 'camas', usd: 30 }, { nombre: 'botas', usd: 10, abrigo: true }] },
    personas: { a: { nombre: 'Nombrea', inicial: marca('a', 101), compras: marca('a', 102) }, b: { nombre: 'Nombreb', inicial: marca('b', 101), compras: marca('b', 102) } },
    plan: { a: { '2030-03': { v: marca('a', 103), c: 'USD' } }, b: { '2030-04': { v: marca('b', 103), c: 'ARS' } } },
    aportes: {},
    recordatorios: { [hex(500)]: { texto: 'Secretopasaporte', desde: '2030-01' } },
  };
  const s = await setup(inicial);
  const c = await s.suma({ nombre: 'Nombrec', inicial: marca('c', 101), porMes: { v: marca('c', 103), c: 'USD' }, abrigo: true });
  const d = await s.suma({ nombre: 'Nombred', inicial: marca('d', 101), porMes: { v: marca('d', 103), c: 'ARS' } });
  const quienes = { a: s.duenos, b: s.duenos, c, d };
  let i = 0;
  const ids = {};
  for (const [q, cliente] of Object.entries(quienes)) {
    ids[q] = [hex(base[q] + 1), hex(base[q] + 2), hex(base[q] + 3)];
    for (const id of ids[q]) await cliente.op({ type: 'aporte', id, aporte: { quien: q, mes: '2030-05', monto: marca(q, 200 + i++), moneda: 'USD', creado: `20${q === 'a' ? 11 : q === 'b' ? 12 : q === 'c' ? 13 : 14}-01-01T00:00:00Z` } });
    await cliente.op({ type: 'mover', id: ids[q][1] });
    await cliente.op({ type: 'persona', quien: q, campos: { compras: marca(q, 300) } });
  }

  // a field nobody planned, next to the known ones
  const doc = await s.storage.read(DATOS);
  doc.value.viaje.partes[0].interno = 'Secretopartes';
  doc.value.invitados.c.persona.interno = 'Secretopersona';
  await s.storage.write(DATOS, doc.value, doc.etag);

  // now everybody tries everything, on their own things and on those of the rest
  s.respuestas.length = 0;
  const todos = Object.values(ids).flat();
  const aporte = (quien, over) => ({ quien, mes: '2030-05', monto: 1, moneda: 'USD', ...over });
  const intentos = [
    ...todos.flatMap((id) => [
      { type: 'mover', id }, { type: 'mover', id }, { type: 'devolver', id }, { type: 'devolver', id }, { type: 'mover', id, aporte: { quien: 'z', monto: 1, moneda: 'USD' } },
      ...['a', 'b', 'c', 'd'].map((q) => ({ type: 'aporte', id, aporte: aporte(q, { mes: '2050-01' }) })),
      { type: 'hecho', id, hecho: true }, { type: 'recordatorio', id, recordatorio: null },
    ]),
    { type: 'hecho', id: hex(500), hecho: true },
    ...['a', 'b', 'c', 'd'].flatMap((q) => [
      { type: 'persona', quien: q, campos: {} }, { type: 'persona', quien: q, campos: { compras: 0.5 } }, { type: 'persona', quien: q, campos: { inicial: -1 } },
      { type: 'persona', quien: q, campos: { abrigo: 'x' } }, { type: 'persona', quien: q, campos: q === 'c' ? { abrigo: true } : { abrigo: false } },
      { type: 'plan', meses: { [q]: {} } }, { type: 'plan', meses: { [q]: { '2030-07': { v: 1, c: 'USD' } } } }, { type: 'plan', meses: { [q]: { x: 1 } } },
      { type: 'invitar', lugar: q, ref: 'x' }, { type: 'sacar', lugar: q, ref: 'x', dentro: true },
    ]),
    { type: 'viaje', campos: { dolar: 11 } }, { type: 'viaje', campos: { partes: [] } }, { type: 'viaje', campos: { viaje: '2031-05' } }, { type: 'recorrido', recorrido: {} }, { type: 'recordatorios', recordatorios: { x: 1 } },
    { type: 'importar', datos: inicial }, { type: 'invitar' }, alta(), { type: 'nada' }, {}, { type: 'aporte' }, { type: 'mover', id: 'x' },
  ];
  for (const cliente of [s.duenos, c, d]) {
    await cliente.leer();
    for (const body of intentos) await cliente.op(body);
    await cliente.leer();
  }
  // and when writes collide, or the store is down
  const { write, read } = s.storage;
  let choques = 0;
  s.storage.write = async function (...args) { if (choques++ % 2 === 0) throw new ConflictError(); return write.apply(this, args); };
  for (const cliente of [s.duenos, c, d]) for (const body of intentos.slice(0, 12)) await cliente.op(body);
  s.storage.write = async () => { throw new ConflictError(); };
  for (const cliente of [s.duenos, c, d]) await cliente.op({ type: 'persona', quien: cliente === d ? 'd' : cliente === c ? 'c' : 'a', campos: { compras: 1 } });
  s.storage.write = write;
  s.storage.read = async () => { throw new Error(JSON.stringify(inicial)); };
  for (const cliente of [s.duenos, c, d]) { await cliente.leer(); await cliente.op({ type: 'mover', id: hex(1) }); }
  s.storage.read = read;
  assert.ok(s.respuestas.length > 300);

  const ajenas = (cookie) => (cookie === s.duenos.cookie ? ['c', 'd'] : cookie === c.cookie ? ['a', 'b', 'd'] : ['a', 'b', 'c']);
  const anio = { a: '2011-', b: '2012-', c: '2013-', d: '2014-' };
  const hashes = Object.values((await s.crudo()).invitados).map((x) => x.hash);
  for (const { cookie, texto } of s.respuestas) {
    // random codes can hold any five digits: they are not figures
    const cifras = texto.replace(/"ref":"[a-f0-9]{8}"|"invitacion":"[\w-]{43}"/g, '');
    for (const q of ajenas(cookie)) {
      assert.doesNotMatch(cifras, new RegExp(`${base[q] / 1000}\\d{3}`), `${q}: ${texto.slice(0, 400)}`);
      assert.ok(!texto.includes(anio[q]), 'nor the dates');
      for (const id of ids[q]) assert.ok(!texto.includes(id), 'nor the ids');
    }
    for (const hash of hashes) assert.ok(!texto.includes(hash));
    assert.ok(!texto.includes('Secretopersona'));
    // who has the clothes already is theirs to know; which part they are, everybody's
    const { datos: d1 } = JSON.parse(texto);
    if (d1?.viaje) {
      const { partes, ...viaje } = d1.viaje;
      assert.equal(partes.length, 2);
      if (cookie !== c.cookie) assert.ok(!JSON.stringify({ ...d1, viaje }).includes('abrigo'));
    }
    if (cookie !== s.duenos.cookie) {
      assert.doesNotMatch(texto, /Secretopasaporte|Secretopartes|recordatorio|compras":(?!0\.5|1\b|73300|74300)|modo|hecho/i);
    }
  }
});

test('the answers have exactly these pieces', async () => {
  const { suma, duenos, cliente, entrar } = await setup({ ...datos(), recordatorios: { [hex(5)]: { texto: 'x', desde: '2030-01' } } });
  const c = await suma({ inicial: 7 });
  const { invitacion } = await duenos.op({ type: 'invitar' });
  const { datos: suyo } = await c.leer();
  assert.deepEqual(Object.keys(suyo).sort(), ['aportes', 'grupo', 'personas', 'plan', 'viaje', 'yo']);
  assert.deepEqual(Object.keys(suyo.viaje).sort(), ['dolar', 'inicio', 'limite', 'pasaje', 'resto', 'viaje']);
  assert.deepEqual(suyo.grupo, { gente: 3, ya: 12, resto: 50, costo: 450, otros: { a: { nombre: 'Uno' }, b: { nombre: 'Dos' } } }, 'nor that someone else was invited');
  const { grupo } = (await duenos.leer()).datos;
  assert.deepEqual(grupo.otros.c, { nombre: 'Tres', mono: MONO, ref: grupo.otros.c.ref });
  assert.deepEqual(grupo.otros.d, { pendiente: true, ref: grupo.otros.d.ref });
  const { datos: enCamino } = await cliente((await entrar({ invitacion })).cookie).leer();
  assert.deepEqual(Object.keys(enCamino).sort(), ['grupo', 'pendiente', 'viaje', 'yo']);
  assert.deepEqual([enCamino.grupo.gente, enCamino.grupo.costo], [4, 600], 'counting the one who is about to come in');
});

test('the total comes in whole dollars, without rounding up', () => {
  const d = datos();
  d.personas.a.inicial = 299.99;
  d.invitados = { c: { ref: 'x', hash: 'x', persona: { nombre: 'T', inicial: 150, compras: 0, mono: MONO, desde: '2030-01' }, plan: {}, aportes: {} } };
  assert.equal(vistaDe(d, null).grupo.ya, 449);
  assert.equal(vistaDe(d, 'c').grupo.ya, 449);
});

test('the size of the group can change what the rest costs, and go back', async () => {
  const { duenos, crudo } = await setup();
  await duenos.op({ type: 'viaje', campos: { resto3: 70 } });
  assert.equal((await crudo()).viaje.resto3, 70);
  await duenos.op({ type: 'viaje', campos: { resto3: null } });
  assert.deepEqual(await crudo(), datos());
  for (const mal of [-1, '5', 1e12]) assert.equal((await duenos.op({ type: 'viaje', campos: { resto4: mal } })).status, 400);
  assert.equal((await duenos.op({ type: 'viaje', campos: { resto: null } })).status, 400);
});

/* ——— What the page works out for whoever joins ——— */

test('names and numbers in words', () => {
  assert.equal(enFila(['Ana']), 'Ana');
  assert.equal(enFila(['Ana', 'Bruno', 'Carla']), 'Ana, Bruno y Carla');
  assert.equal(enFila(['Ana', 'Inés']), 'Ana e Inés');
  assert.equal(enFila(['Ana', 'Ian']), 'Ana y Ian');
  assert.deepEqual([2, 3, 4].map(cuantos), ['dos', 'tres', 'cuatro']);
});

test('what it takes per month always gets there, in both currencies', () => {
  const viaje = { inicio: '2030-01', viaje: '2030-12', limite: '2030-06', pasaje: 1000, resto: 1700, dolar: 1300 };
  for (const moneda of ['USD', 'ARS']) {
    for (const tiene of [0, 333.33, 2690]) {
      const con = (monto) => pronostico({ viaje, tiene: { monto: tiene, moneda: 'USD' }, pone: { monto, moneda }, hoy: '2030-03' });
      const { hace, meses, meta } = con(0);
      assert.deepEqual([meses, meta], [10, 2700]);
      assert.ok(con(hace).llega, `${moneda} ${tiene}`);
      assert.ok(!con(hace * 0.7).llega || tiene === 2690);
    }
  }
  const justo = pronostico({ viaje, tiene: { monto: 1300 * 700, moneda: 'ARS' }, pone: { monto: 200, moneda: 'USD' }, hoy: '2030-03' });
  assert.deepEqual([justo.inicial, justo.fin, justo.llega, justo.pasaje, justo.tarde], [700, 2700, true, '2030-04', false]);
  const lento = pronostico({ viaje, tiene: { monto: 0, moneda: 'USD' }, pone: { monto: 150, moneda: 'USD' }, hoy: '2030-03' });
  assert.deepEqual([lento.llega, lento.pasaje, lento.tarde], [false, '2030-09', true]);
  assert.equal(pronostico({ viaje, tiene: { monto: 5000, moneda: 'USD' }, pone: { monto: 0, moneda: 'USD' }, hoy: '2030-03' }).listo, true);
  assert.equal(pronostico({ viaje, tiene: { monto: 0, moneda: 'USD' }, pone: { monto: 0, moneda: 'USD' }, hoy: '2031-03' }).meses, 1, 'late, but there is still a month');
});
