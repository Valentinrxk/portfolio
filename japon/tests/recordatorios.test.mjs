import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createHandlers } from '../api/_lib/handlers.js';
import { InvalidError, parseDatos, parseRecordatorios } from '../api/_lib/validate.js';
import { cuandoEs, diaDe, ordena, plazo } from '../public/js/recordatorios.js';
import { createMemoryStorage } from '../scripts/memoria.mjs';
import { separa } from '../scripts/recordatorios.mjs';

const KEY = 'una-clave-de-prueba';
const URL_ = 'https://example.com/api/ahorro';
const ID = 'a1b2c3d4e5f60718';
const OTRO = '0011223344556677';
const TERCERO = 'ffeeddccbbaa9988';

const datos = () => ({
  viaje: { inicio: '2030-01', viaje: '2030-06', limite: '2030-03', modo: 'sep', pasaje: 100, resto: 50, dolar: 10 },
  personas: { a: { nombre: 'Uno', inicial: 5, compras: 0 }, b: { nombre: 'Dos', inicial: 0, compras: 0 } },
  plan: { a: { '2030-01': { v: 20, c: 'USD' } }, b: { '2030-01': { v: 300, c: 'ARS' } } },
  aportes: {},
});
const uno = (over = {}) => ({ texto: 'comprar algo', desde: '2031-04', ...over });

async function setup(iniciales = datos()) {
  const storage = createMemoryStorage();
  const api = createHandlers({ storage, key: KEY, wait: async () => {}, log: () => {} });
  const post = (body, headers = {}) => api.POST(new Request(URL_, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body) }));
  const cookie = (await post({ type: 'sesion', clave: KEY })).headers.get('set-cookie').split(';')[0];
  const op = (body) => post(body, { cookie });
  const leer = async () => (await (await api.GET(new Request(URL_, { headers: { cookie } }))).json()).datos;
  assert.equal((await op({ type: 'importar', datos: iniciales })).status, 200);
  return { op, post, leer, storage };
}

/* ——— The store ——— */

test('data from before has no reminders and stays as it was', async () => {
  const { op, leer } = await setup();
  assert.equal('recordatorios' in (await leer()), false);
  assert.equal((await op({ type: 'hecho', id: ID, hecho: true })).status, 409);
  assert.equal((await op({ type: 'recordatorio', id: ID, recordatorio: null })).status, 200);
  assert.deepEqual(await leer(), datos());
  assert.equal((await op({ type: 'recordatorio', id: ID, recordatorio: uno() })).status, 200);
  assert.equal((await leer()).recordatorios[ID].texto, 'comprar algo');
});

test('they need the session like everything else', async () => {
  const { post, storage } = await setup();
  const antes = storage.writes;
  for (const body of [{ type: 'recordatorio', id: ID, recordatorio: uno() }, { type: 'hecho', id: ID, hecho: true }, { type: 'recordatorios', recordatorios: { [ID]: uno() } }]) {
    assert.equal((await post(body)).status, 401);
  }
  assert.equal(storage.writes, antes);
});

test('the first load accepts and keeps them', async () => {
  const con = { ...datos(), recordatorios: { [ID]: uno({ nota: 'del bueno', hasta: '2031-05', hecho: '2031-04-02', creado: '2030-01-01T00:00:00.000Z' }) } };
  assert.deepEqual(parseDatos(con), con);
  assert.deepEqual(await (await setup(con)).leer(), con);
  assert.throws(() => parseDatos({ ...datos(), recordatorios: { [ID]: uno({ texto: '' }) } }), InvalidError);
  assert.throws(() => parseDatos({ ...datos(), recordatorios: [] }), InvalidError);
});

test('add, edit and delete, each one safe to retry', async () => {
  const { op, leer } = await setup();
  for (let i = 0; i < 2; i++) assert.equal((await op({ type: 'recordatorio', id: ID, recordatorio: uno({ texto: '  comprar algo ' }) })).status, 200);
  const creado = (await leer()).recordatorios[ID].creado;
  assert.match(creado, /^\d{4}-.*Z$/);
  assert.deepEqual((await leer()).recordatorios, { [ID]: { ...uno(), creado } });
  for (let i = 0; i < 2; i++) await op({ type: 'recordatorio', id: ID, recordatorio: uno({ texto: 'comprar otra cosa', nota: 'grande', desde: '2031-05-02', hasta: '2031-06' }) });
  assert.deepEqual((await leer()).recordatorios[ID], { texto: 'comprar otra cosa', nota: 'grande', desde: '2031-05-02', hasta: '2031-06', creado });
  for (let i = 0; i < 2; i++) assert.equal((await op({ type: 'recordatorio', id: ID, recordatorio: null })).status, 200);
  assert.deepEqual((await leer()).recordatorios ?? {}, {});
});

test('what is not valid changes nothing', async () => {
  const { op, storage } = await setup();
  const antes = storage.writes;
  const malos = [
    undefined, 'texto', [], {}, uno({ texto: '   ' }), uno({ texto: 'x'.repeat(121) }), uno({ texto: 5 }), uno({ nota: 'x'.repeat(401) }), uno({ nota: 5 }),
    uno({ desde: undefined }), uno({ desde: '2031' }), uno({ desde: '2031-13' }), uno({ desde: '2031-02-29' }), uno({ desde: '2031-04-31' }), uno({ desde: '2031-4-1' }), uno({ desde: '2031-04-32' }), uno({ desde: '2031-04-00' }),
    uno({ hasta: '2031-03' }), uno({ desde: '2031-04-10', hasta: '2031-04-09' }), uno({ hasta: '' }), uno({ hecho: 'ayer' }), uno({ hecho: true }), uno({ creado: 'ayer' }), uno({ hata: '2031-05' }),
  ];
  for (const recordatorio of malos) assert.equal((await op({ type: 'recordatorio', id: ID, recordatorio })).status, 400, JSON.stringify(recordatorio));
  for (const id of ['', 'x', undefined, '__proto__']) assert.equal((await op({ type: 'recordatorio', id, recordatorio: uno() })).status, 400);
  for (const hecho of [undefined, null, 'si', 1]) assert.equal((await op({ type: 'hecho', id: ID, hecho })).status, 400);
  assert.equal(storage.writes, antes);
  assert.ok(parseRecordatorios({ [ID]: uno({ texto: 'x'.repeat(120), nota: 'x'.repeat(400) }) }));
});

test('an end inside the same month is fine, whichever of the two is exact', () => {
  for (const [desde, hasta] of [['2031-04', '2031-04-10'], ['2031-04-10', '2031-04'], ['2032-02-29', '2032-02-29'], ['2031-12', '2032-01']]) {
    assert.ok(parseRecordatorios({ [ID]: uno({ desde, hasta }) }), `${desde} ${hasta}`);
  }
  // an end equal to the start says nothing, and an empty note neither
  const limpio = parseRecordatorios({ [ID]: uno({ hasta: '2031-04', nota: '  ' }) })[ID];
  assert.equal('hasta' in limpio || 'nota' in limpio, false);
});

test('at most 100, and the ones there can still be edited', async () => {
  const cien = Object.fromEntries(Array.from({ length: 100 }, (_, i) => [i.toString(16).padStart(16, '0'), uno()]));
  const { op, leer } = await setup({ ...datos(), recordatorios: cien });
  assert.equal((await op({ type: 'recordatorio', id: ID, recordatorio: uno() })).status, 400);
  assert.equal((await op({ type: 'recordatorio', id: '0000000000000000', recordatorio: uno({ texto: 'otra' }) })).status, 200);
  assert.equal(Object.keys((await leer()).recordatorios).length, 100);
  assert.throws(() => parseRecordatorios({ ...cien, [ID]: uno() }), InvalidError);
});

test('ticking keeps its first date on a retry, and unticking takes it off', async () => {
  const { op, leer } = await setup({ ...datos(), recordatorios: { [ID]: uno({ hecho: '2030-02-03' }), [OTRO]: uno() } });
  await op({ type: 'hecho', id: ID, hecho: true });
  assert.equal((await leer()).recordatorios[ID].hecho, '2030-02-03');
  await op({ type: 'hecho', id: OTRO, hecho: true });
  assert.match((await leer()).recordatorios[OTRO].hecho, /^\d{4}-\d{2}-\d{2}$/);
  for (let i = 0; i < 2; i++) assert.equal((await op({ type: 'hecho', id: ID, hecho: false })).status, 200);
  assert.equal('hecho' in (await leer()).recordatorios[ID], false);
});

test('two sessions: a tick does not undo an edit, nor an edit a tick', async () => {
  const { op, leer } = await setup({ ...datos(), recordatorios: { [ID]: uno(), [OTRO]: uno() } });
  await Promise.all([
    op({ type: 'recordatorio', id: ID, recordatorio: uno({ texto: 'cambiado' }) }),
    op({ type: 'hecho', id: ID, hecho: true }),
    op({ type: 'hecho', id: OTRO, hecho: true }),
    op({ type: 'recordatorio', id: TERCERO, recordatorio: uno({ texto: 'nuevo' }) }),
  ]);
  const { recordatorios: r } = await leer();
  assert.equal(r[ID].texto, 'cambiado');
  assert.ok(r[ID].hecho && r[OTRO].hecho);
  assert.equal(r[TERCERO].texto, 'nuevo');
  // an edit from a page that still saw it done does not tick it again
  await op({ type: 'hecho', id: ID, hecho: false });
  await op({ type: 'recordatorio', id: ID, recordatorio: uno({ hecho: '2030-02-03' }) });
  assert.equal('hecho' in (await leer()).recordatorios[ID], false);
});

test('undoing a delete brings it back whole', async () => {
  const todo = uno({ nota: 'del bueno', hecho: '2030-02-03', creado: '2030-01-01T00:00:00.000Z' });
  const { op, leer } = await setup({ ...datos(), recordatorios: { [ID]: todo } });
  await op({ type: 'recordatorio', id: ID, recordatorio: null });
  await op({ type: 'recordatorio', id: ID, recordatorio: todo });
  assert.deepEqual((await leer()).recordatorios[ID], todo);
});

test('every other operation leaves them alone', async () => {
  const recordatorios = { [ID]: uno({ creado: '2030-01-01T00:00:00.000Z' }) };
  const { op, leer } = await setup({ ...datos(), recordatorios });
  for (const body of [
    { type: 'aporte', id: OTRO, aporte: { quien: 'a', mes: '2030-01', monto: 30, moneda: 'USD' } },
    { type: 'mover', id: OTRO }, { type: 'devolver', id: OTRO }, { type: 'aporte', id: OTRO, aporte: null },
    { type: 'plan', meses: { a: { '2030-02': { v: 1, c: 'USD' } } } },
    { type: 'persona', quien: 'a', campos: { inicial: 1 } }, { type: 'viaje', campos: { viaje: '2030-04' } },
  ]) {
    assert.equal((await op(body)).status, 200, body.type);
    assert.deepEqual((await leer()).recordatorios, recordatorios, body.type);
  }
});

/* ——— The loading script ——— */

test('loading adds what is missing and touches nothing else, also the second time', async () => {
  const ya = uno({ texto: 'editado en la página', hecho: '2030-02-03', creado: '2030-01-01T00:00:00.000Z' });
  const { op, leer } = await setup({ ...datos(), recordatorios: { [ID]: ya, [TERCERO]: ya } });
  const archivo = { [ID]: uno({ texto: 'el del archivo' }), [OTRO]: uno() };
  assert.deepEqual(separa(await leer(), archivo), { nuevos: { [OTRO]: archivo[OTRO] }, estaban: 1 });
  // the server decides on its own what is missing, in the same write
  await op({ type: 'recordatorios', recordatorios: archivo });
  const una = await leer();
  assert.deepEqual([una.recordatorios[ID], una.recordatorios[TERCERO]], [ya, ya]);
  assert.equal(una.recordatorios[OTRO].texto, 'comprar algo');
  await op({ type: 'recordatorios', recordatorios: archivo });
  assert.deepEqual(await leer(), una);
  assert.deepEqual(separa(una, archivo), { nuevos: {}, estaban: 2 });
  assert.deepEqual(separa(datos(), archivo).estaban, 0);
  assert.equal((await op({ type: 'recordatorios', recordatorios: { [ID]: uno(), abc: uno() } })).status, 400);
});

/* ——— In words ——— */

test('when it is, in words', () => {
  for (const [desde, hasta, texto] of [
    ['2031-04', undefined, 'abril de 2031'],
    ['2031-01', '2031-02', 'enero o febrero de 2031'],
    ['2031-03', '2031-06', 'de marzo a junio de 2031'],
    ['2031-12', '2032-01', 'diciembre de 2031 o enero de 2032'],
    ['2031-11', '2032-02', 'de noviembre de 2031 a febrero de 2032'],
    ['2031-11-01', undefined, '1 de noviembre de 2031'],
    ['2031-05-03', '2031-05-10', 'del 3 al 10 de mayo de 2031'],
    ['2031-05-28', '2031-06-03', 'del 28 de mayo al 3 de junio de 2031'],
    ['2031-12-28', '2032-01-03', 'del 28 de diciembre de 2031 al 3 de enero de 2032'],
    ['2031-04', '2031-05-10', 'del 1 de abril al 10 de mayo de 2031'],
    ['2032-02-10', '2032-02', 'del 10 al 29 de febrero de 2032'],
  ]) assert.equal(cuandoEs({ desde, hasta }), texto);
});

test('how it stands today, in words', () => {
  for (const [hoy, desde, hasta, texto] of [
    ['2031-04-10', '2031-04-10', undefined, 'es hoy'],
    ['2031-04-10', '2031-04', undefined, 'es este mes'],
    ['2031-04-30', '2031-04', undefined, 'hoy es el último día'],
    ['2031-04-10', '2031-04', '2031-05', 'hasta fin de mayo'],
    ['2031-12-10', '2031-12', '2032-01', 'hasta fin de enero de 2032'],
    ['2031-05-10', '2031-04', '2031-05', 'hasta fin de este mes'],
    ['2031-05-02', '2031-05-01', '2031-05-10', 'hasta el 10 de mayo'],
    ['2031-05-09', '2031-05-01', '2031-05-10', 'hasta mañana'],
    ['2031-05-10', '2031-05-01', '2031-05-10', 'hoy es el último día'],
    ['2031-05-01', '2031-04', undefined, 'quedó pendiente'],
    ['2031-04-09', '2031-04-10', undefined, 'es mañana'],
    ['2031-03-31', '2031-04', undefined, ''],
  ]) assert.equal(plazo({ desde, hasta }, hoy), texto, `${hoy} ${desde} ${hasta}`);
});

test('the day on this device, not in another time zone', () => {
  assert.equal(diaDe(new Date(2031, 0, 5, 23, 59)), '2031-01-05');
});

/* ——— In order ——— */

const lista = (entradas) => Object.fromEntries(entradas.map(([texto, desde, hasta, hecho], i) => [String(i).padStart(16, '0'), { texto, desde, ...(hasta && { hasta }), ...(hecho && { hecho }), creado: `2030-01-01T00:00:${String(i).padStart(2, '0')}.000Z` }]));
const textos = (grupos) => grupos.map((g) => [g.cuando, ...g.items.map((x) => x.texto)]);

test('what is for now first, by what ends sooner; then what comes, together by period', () => {
  const r = lista([
    ['lejos', '2033-01'], ['c', '2031-06'], ['b', '2031-05', '2031-06'], ['este mes', '2031-04'], ['vencido', '2031-02'], ['hoy', '2031-04-10'],
    ['largo', '2030-12', '2031-08'], ['a', '2031-05'], ['a2', '2031-05'], ['un día', '2031-05-01'], ['ya', '2031-01', null, '2031-01-05'], ['ya después', '2031-09', null, '2031-03-01'],
  ]);
  const { ahora, viene, hechos } = ordena(r, '2031-04-10');
  assert.deepEqual(textos(ahora), [['febrero de 2031', 'vencido'], ['10 de abril de 2031', 'hoy'], ['abril de 2031', 'este mes'], ['de diciembre de 2030 a agosto de 2031', 'largo']]);
  assert.deepEqual(ahora.map((g) => g.estado), ['tarde', 'hoy', 'ahora', 'ahora']);
  assert.deepEqual(textos(viene), [['1 de mayo de 2031', 'un día'], ['mayo de 2031', 'a', 'a2'], ['mayo o junio de 2031', 'b'], ['junio de 2031', 'c'], ['enero de 2033', 'lejos']]);
  assert.deepEqual(hechos.map((x) => x.texto), ['ya después', 'ya']);
  assert.ok(hechos[0].id);
});

test('the change of day, month and year moves them', () => {
  const r = lista([['x', '2032-01'], ['y', '2031-12-31']]);
  const estados = (hoy) => ordena(r, hoy).ahora.map((g) => `${g.items[0].texto} ${g.estado}`);
  assert.deepEqual(estados('2031-12-30'), []);
  assert.deepEqual(estados('2031-12-31'), ['y hoy']);
  assert.deepEqual(estados('2032-01-01'), ['y tarde', 'x ahora']);
  assert.deepEqual(estados('2032-02-01'), ['y tarde', 'x tarde']);
  assert.deepEqual(ordena(undefined, '2031-01-01'), { ahora: [], viene: [], hechos: [] });
});
