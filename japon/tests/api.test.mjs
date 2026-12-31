import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { createHandlers } from '../api/_lib/handlers.js';
import { ConflictError, createBlobStorage } from '../api/_lib/storage.js';
import { createMemoryStorage } from '../scripts/memoria.mjs';

const KEY = 'una-clave-de-prueba';
const URL_ = 'https://example.com/api/ahorro';
const ID = 'a1b2c3d4e5f60718';
const OTRO = '0011223344556677';

const datos = () => ({
  viaje: { inicio: '2030-01', viaje: '2030-06', limite: '2030-03', modo: 'sep', pasaje: 100, resto: 50, dolar: 10 },
  personas: { a: { nombre: 'Uno', inicial: 5, compras: 0 }, b: { nombre: 'Dos', inicial: 0, compras: 0 } },
  plan: { a: { '2030-01': { v: 20, c: 'USD' } }, b: { '2030-01': { v: 300, c: 'ARS' } } },
  aportes: {},
});
const aporte = (over = {}) => ({ quien: 'a', mes: '2030-01', monto: 30, moneda: 'USD', ...over });

const post = (body, headers = {}) =>
  new Request(URL_, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...headers },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });

async function setup({ key = KEY, storage = createMemoryStorage(), cargar = true } = {}) {
  const waits = [];
  const api = createHandlers({ storage, key, wait: async (ms) => void waits.push(ms), log: () => {} });
  const entrar = await api.POST(post({ type: 'sesion', clave: key }));
  const sesion = { cookie: (entrar.headers.get('set-cookie') ?? '').split(';')[0] };
  const op = (body) => api.POST(post(body, sesion));
  const leer = async () => (await (await api.GET(new Request(URL_, { headers: sesion }))).json()).datos;
  if (cargar) assert.equal((await op({ type: 'importar', datos: datos() })).status, 200);
  return { api, storage, sesion, op, leer, waits, entrar };
}

test('without a long enough key nothing answers', async () => {
  for (const key of [undefined, '', '   ', 'corta']) {
    const api = createHandlers({ storage: createMemoryStorage(), key, wait: async () => {} });
    assert.equal((await api.GET(new Request(URL_))).status, 503);
    assert.equal((await api.POST(post({ type: 'sesion', clave: key ?? '' }))).status, 503);
  }
});

test('reading and every write need the session', async () => {
  const { api, storage, leer } = await setup();
  const before = storage.writes;
  for (const headers of [{}, { cookie: 'japon_session=nope' }, { cookie: `japon_session=${KEY}` }, { authorization: `Bearer ${KEY}` }]) {
    assert.equal((await api.GET(new Request(URL_, { headers }))).status, 401);
    for (const body of [
      { type: 'aporte', id: ID, aporte: aporte() },
      { type: 'plan', meses: { a: { '2030-01': { v: 1, c: 'USD' } } } },
      { type: 'persona', quien: 'a', campos: { inicial: 1 } },
      { type: 'viaje', campos: { pasaje: 1 } },
      { type: 'importar', datos: datos() },
      { type: 'nada' },
    ]) assert.equal((await api.POST(post(body, headers))).status, 401, body.type);
  }
  assert.equal(storage.writes, before);
  assert.deepEqual(await leer(), datos());
});

test('a wrong key waits and gives nothing; the cookie is locked down', async () => {
  const { api, waits, entrar } = await setup();
  for (const clave of ['mal', '', undefined, 5, null]) {
    const res = await api.POST(post({ type: 'sesion', clave }));
    assert.equal(res.status, 401);
    assert.equal(res.headers.get('set-cookie'), null);
  }
  assert.equal(waits.length, 5);
  assert.ok(waits.every((ms) => ms >= 800));

  const cookie = entrar.headers.get('set-cookie');
  assert.ok(!cookie.includes(KEY));
  for (const part of ['HttpOnly', 'Secure', 'SameSite=Strict', 'Path=/api', 'Max-Age=31536000']) assert.ok(cookie.includes(part), part);
  const other = await setup({ key: 'otra-clave-larga' });
  assert.equal((await other.api.GET(new Request(URL_, { headers: { cookie: cookie.split(';')[0] } }))).status, 401);
  assert.match((await api.POST(post({ type: 'salir' }))).headers.get('set-cookie'), /Max-Age=0/);
});

test('every answer is private and out of search', async () => {
  const { api, op } = await setup();
  for (const res of [await api.GET(new Request(URL_)), await op({ type: 'nada' }), await op('{'), await op({ type: 'viaje', campos: { pasaje: 9 } })]) {
    assert.equal(res.headers.get('cache-control'), 'private, no-store');
    assert.equal(res.headers.get('x-robots-tag'), 'noindex');
  }
});

test('the body has to be JSON of a sane size', async () => {
  const { api, sesion, op } = await setup();
  assert.equal((await api.POST(post('{}', { ...sesion, 'content-type': 'text/plain' }))).status, 415);
  assert.equal((await op('{')).status, 400);
  assert.equal((await op('null')).status, 400);
  assert.equal((await op({ type: 'x', x: 'x'.repeat(600_000) })).status, 413);
});

test('importing only works on an empty store', async () => {
  const { op, leer } = await setup({ cargar: false });
  assert.equal(await leer(), null);
  assert.equal((await op({ type: 'aporte', id: ID, aporte: aporte() })).status, 409);
  assert.equal((await op({ type: 'importar', datos: datos() })).status, 200);
  assert.equal((await op({ type: 'importar', datos: datos() })).status, 409);
});

test('importing checks the whole document', async () => {
  const { op, leer } = await setup({ cargar: false });
  const con = (change) => { const d = datos(); change(d); return d; };
  for (const bad of [
    null, {}, con((d) => delete d.personas.b), con((d) => delete d.viaje.dolar), con((d) => { d.viaje.modo = 'x'; }),
    con((d) => { d.viaje.viaje = '2029-01'; }), con((d) => { d.plan.a['2030-13'] = { v: 1, c: 'USD' }; }),
    con((d) => { d.aportes = { x: aporte() }; }),
  ]) assert.equal((await op({ type: 'importar', datos: bad })).status, 400);
  assert.equal(await leer(), null);
});

test('contributions are added once, changed and deleted', async () => {
  const { op, leer } = await setup();
  const { datos: d } = await (await op({ type: 'aporte', id: ID, aporte: aporte({ usd: 99999 }) })).json();
  const { creado, ...rest } = d.aportes[ID];
  assert.deepEqual(rest, { ...aporte(), usd: 30 });
  assert.ok(Date.parse(creado));

  await op({ type: 'aporte', id: ID, aporte: aporte() });
  assert.equal(Object.keys((await leer()).aportes).length, 1, 'a retry does not duplicate');

  await op({ type: 'aporte', id: ID, aporte: aporte({ monto: 1000, moneda: 'ARS', dolar: 3 }) });
  assert.deepEqual((await leer()).aportes[ID], { ...aporte({ monto: 1000, moneda: 'ARS', dolar: 3 }), usd: 333.33, creado });

  await op({ type: 'aporte', id: ID, aporte: null });
  assert.deepEqual((await leer()).aportes, {});
  assert.equal((await op({ type: 'aporte', id: ID, aporte: null })).status, 200);

  await op({ type: 'aporte', id: ID, aporte: aporte({ creado }) });
  assert.equal((await leer()).aportes[ID].creado, creado, 'undo keeps its place');
});

test('odd contributions are refused', async () => {
  const { op, leer } = await setup();
  for (const over of [
    { quien: 'c' }, { quien: '__proto__' }, { mes: '2030-13' }, { mes: '2030-1' }, { mes: '2030-07' }, { mes: '2031-01' }, { mes: '2029-12' },
    { monto: 0 }, { monto: -1 }, { monto: '30' }, { monto: 1e12 }, { moneda: 'EUR' }, { moneda: 'ARS' }, { moneda: 'ARS', dolar: 0 }, { creado: 'ayer' },
  ]) assert.equal((await op({ type: 'aporte', id: ID, aporte: aporte(over) })).status, 400, JSON.stringify(over));
  for (const id of ['x', '__proto__', undefined, ID.toUpperCase()]) assert.equal((await op({ type: 'aporte', id, aporte: aporte() })).status, 400);
  assert.equal((await op({ type: 'aporte', id: ID })).status, 400, 'a missing contribution is not a delete');
  assert.deepEqual((await leer()).aportes, {});
});

test('changes touch only what they name', async () => {
  const { op, leer } = await setup();
  await op({ type: 'plan', meses: { b: { '2030-02': { v: 400, c: 'ARS' } } } });
  await op({ type: 'persona', quien: 'b', campos: { compras: 700 } });
  await op({ type: 'viaje', campos: { modo: 'com' } });
  const want = datos();
  want.plan.b['2030-02'] = { v: 400, c: 'ARS' };
  want.personas.b.compras = 700;
  want.viaje.modo = 'com';
  assert.deepEqual(await leer(), want);

  for (const body of [
    { type: 'plan', meses: {} }, { type: 'plan', meses: { c: {} } }, { type: 'plan', meses: { a: { '2030-02': { v: -1, c: 'USD' } } } },
    { type: 'plan', meses: { a: { '2030-02': { v: 1, c: 'X' } } } },
    { type: 'persona', quien: 'c', campos: { inicial: 1 } }, { type: 'persona', quien: 'a', campos: {} }, { type: 'persona', quien: 'a', campos: { otra: 1 } },
    { type: 'persona', quien: 'a', campos: { nombre: ' ' } }, { type: 'persona', quien: 'a', campos: { nombre: 'x'.repeat(25) } },
    { type: 'viaje', campos: { dolar: 0 } }, { type: 'viaje', campos: { viaje: '2030-01' } }, { type: 'viaje', campos: { viaje: '2050-01' } }, { type: 'viaje', campos: { pasaje: null } },
  ]) assert.equal((await op(body)).status, 400, JSON.stringify(body));
  assert.deepEqual(await leer(), want);
});

test('two people writing at once lose nothing', async () => {
  const { op, leer } = await setup();
  const all = await Promise.all([
    op({ type: 'aporte', id: ID, aporte: aporte() }),
    op({ type: 'aporte', id: OTRO, aporte: aporte({ quien: 'b' }) }),
    op({ type: 'plan', meses: { a: { '2030-03': { v: 7, c: 'USD' } } } }),
    op({ type: 'persona', quien: 'a', campos: { inicial: 6 } }),
  ]);
  assert.deepEqual(all.map((res) => res.status), [200, 200, 200, 200]);
  const d = await leer();
  assert.deepEqual(Object.keys(d.aportes).sort(), [OTRO, ID]);
  assert.equal(d.plan.a['2030-03'].v, 7);
  assert.equal(d.personas.a.inicial, 6);
});

test('a write that never gets its turn says so, and storage trouble is not an empty store', async () => {
  const { op, storage, api, sesion } = await setup();
  const { write } = storage;
  storage.write = async () => { throw new ConflictError(); };
  assert.equal((await op({ type: 'viaje', campos: { pasaje: 1 } })).status, 503);
  storage.write = write;
  storage.read = async () => { throw new Error('down'); };
  assert.equal((await api.GET(new Request(URL_, { headers: sesion }))).status, 502);
  assert.equal((await op({ type: 'viaje', campos: { pasaje: 1 } })).status, 502);
});

test('the blob storage reads fresh and private, and writes on the ETag', async () => {
  class Precondition extends Error {}
  const calls = [];
  const sdk = {
    BlobPreconditionFailedError: Precondition,
    get: async (path, options) => { calls.push(options); return { blob: { etag: 'W/"1"' }, stream: new Response('{"x":1}').body }; },
    put: async (path, body, options) => { calls.push(options); if (options.ifMatch === '"old"') throw new Precondition(); },
  };
  const storage = createBlobStorage(sdk);
  assert.deepEqual(await storage.read('p'), { value: { x: 1 }, etag: '"1"' });
  assert.equal(calls[0].access, 'private');
  assert.equal(calls[0].useCache, false);
  await storage.write('p', {}, '"1"');
  assert.equal(calls[1].ifMatch, '"1"');
  assert.equal(calls[1].access, 'private');
  await assert.rejects(storage.write('p', {}, '"old"'), ConflictError);
  await storage.write('p', {}, null);
  assert.equal(calls.at(-1).allowOverwrite, false);
});

test('the deployed headers keep the page private', async () => {
  const config = JSON.parse(await readFile(new URL('../vercel.json', import.meta.url), 'utf8'));
  const all = Object.fromEntries(config.headers.find((h) => h.source === '/(.*)').headers.map((h) => [h.key, h.value]));
  assert.match(all['X-Robots-Tag'], /noindex/);
  assert.equal(all['X-Frame-Options'], 'DENY');
  assert.equal(all['Referrer-Policy'], 'no-referrer');
  assert.doesNotMatch(all['Content-Security-Policy'], /unsafe|\*|https?:/);
  const html = await readFile(new URL('../public/index.html', import.meta.url), 'utf8');
  assert.match(html, /name="robots" content="noindex/);
  assert.doesNotMatch(html, /\sstyle="|<style|<script(?![^>]*src=)|\son\w+="/, 'the policy would block it');
});

test('the last contribution goes in during the month of the trip', async () => {
  const { op, leer } = await setup();
  assert.equal((await op({ type: 'aporte', id: ID, aporte: aporte({ mes: '2030-06' }) })).status, 200);
  assert.equal((await leer()).aportes[ID].mes, '2030-06');
  assert.equal((await op({ type: 'viaje', campos: { viaje: '2034-12' } })).status, 200, 'sixty months, the trip included');
  assert.equal((await op({ type: 'viaje', campos: { viaje: '2035-01' } })).status, 400);
});

test('a contribution moves to the starting balance in one go, and comes back exactly', async () => {
  const { op, leer, storage } = await setup();
  await op({ type: 'aporte', id: ID, aporte: aporte({ monto: 1000, moneda: 'ARS', dolar: 3 }) });
  const antes = await leer();
  const writes = storage.writes;
  assert.equal((await op({ type: 'mover', id: ID })).status, 200);
  assert.equal(storage.writes, writes + 1, 'one write, never half done');
  const movido = await leer();
  assert.deepEqual(movido.aportes, {});
  assert.equal(movido.personas.a.inicial, 338.33);
  assert.deepEqual(movido.plan, antes.plan);

  await op({ type: 'mover', id: ID });
  assert.deepEqual(await leer(), movido, 'a retry adds nothing');
  assert.equal((await op({ type: 'devolver', id: ID })).status, 200);
  assert.deepEqual(await leer(), antes);
  assert.equal((await op({ type: 'devolver', id: ID })).status, 200);
  assert.deepEqual(await leer(), antes, 'a retry of the undo takes nothing');
});

test('moving takes the values just edited, and a second try replaces the first', async () => {
  const { op, leer } = await setup();
  await op({ type: 'aporte', id: ID, aporte: aporte() });
  const antes = await leer();
  const mover = (over) => op({ type: 'mover', id: ID, aporte: { quien: 'b', monto: 70, moneda: 'USD', ...over } });
  assert.equal((await mover()).status, 200);
  let d = await leer();
  assert.deepEqual([d.personas.a.inicial, d.personas.b.inicial], [5, 70]);
  await mover({ quien: 'a', monto: 40 });
  d = await leer();
  assert.deepEqual([d.personas.a.inicial, d.personas.b.inicial], [45, 0]);
  await op({ type: 'devolver', id: ID });
  assert.deepEqual(await leer(), antes, 'the undo brings back the original, not the edit');
});

test('odd moves are refused and change nothing', async () => {
  const { op, leer } = await setup();
  await op({ type: 'aporte', id: ID, aporte: aporte() });
  const antes = await leer();
  for (const over of [{ quien: 'c' }, { monto: 0 }, { monto: '5' }, { moneda: 'EUR' }, { moneda: 'ARS' }]) {
    assert.equal((await op({ type: 'mover', id: ID, aporte: { quien: 'a', monto: 5, moneda: 'USD', ...over } })).status, 400, JSON.stringify(over));
  }
  assert.equal((await op({ type: 'mover', id: 'x' })).status, 400);
  assert.equal((await op({ type: 'mover', id: ID, aporte: null })).status, 400);
  assert.equal((await op({ type: 'mover', id: OTRO })).status, 409, 'it is not there any more');
  assert.equal((await op({ type: 'devolver', id: OTRO })).status, 409);
  assert.deepEqual(await leer(), antes);
});

test('two sessions at once: the money is never counted twice', async () => {
  const { op, leer } = await setup();
  await op({ type: 'aporte', id: ID, aporte: aporte() });
  await op({ type: 'aporte', id: OTRO, aporte: aporte({ monto: 10 }) });
  const all = await Promise.all([op({ type: 'mover', id: ID }), op({ type: 'mover', id: ID }), op({ type: 'mover', id: OTRO }), op({ type: 'persona', quien: 'b', campos: { inicial: 9 } })]);
  assert.deepEqual(all.map((res) => res.status), [200, 200, 200, 200]);
  let d = await leer();
  assert.deepEqual([d.personas.a.inicial, d.personas.b.inicial, d.aportes], [45, 9, {}]);
  // the other one still had it on screen: neither an edit nor a delete can bring it back
  assert.equal((await op({ type: 'aporte', id: ID, aporte: aporte({ monto: 31 }) })).status, 409);
  assert.equal((await op({ type: 'aporte', id: ID, aporte: null })).status, 409);
  // and the undo respects what changed in the balance since
  await op({ type: 'devolver', id: ID });
  d = await leer();
  assert.deepEqual([d.personas.a.inicial, Object.keys(d.aportes)], [15, [ID]]);
});
