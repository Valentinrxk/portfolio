import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createHandlers } from '../api/_lib/handlers.js';
import { ConflictError, DATOS } from '../api/_lib/storage.js';
import { sumarMes } from '../public/js/cuentas.js';
import { GRATIS, LUGARES_ROPA, PRENDAS, cuantosMeses, delMes, ganadas, llevaPuesto, monedero } from '../public/js/monedas.js';
import { PIEZAS, crearFigura, enteroDe, loQueFlota, muestraDe, vestido } from '../public/js/monos.js';
import { createMemoryStorage } from '../scripts/memoria.mjs';

const KEY = 'una-clave-de-prueba';
const URL_ = 'https://example.com/api/ahorro';
const hex = (n) => n.toString(16).padStart(16, '0');
const MONO = { pelo: 'miel', ojos: 'simples', lleva: 'bufanda', color: 'verde' };
const HOY = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Argentina/Buenos_Aires' }).format(new Date()).slice(0, 7);
const precio = (id) => PRENDAS[id].precio;

/* ——— The rules ——— */

/** Contributions of `quien` from [month, usd] pairs. */
const caso = (pares, { plan = {}, dolar = 10, quien = 'a' } = {}) => ({
  viaje: { dolar }, plan: { a: plan }, personas: { a: {} },
  aportes: Object.fromEntries(pares.map(([mes, usd], i) => [hex(i + 1), { quien, mes, usd }])),
});
const gana = (d, hoy = '2030-12') => ganadas(d, 'a', hoy);
const seguidos = (desde, n) => Array.from({ length: n }, (_, i) => [sumarMes(desde, i), 1]);

test('coins reward the month, not the amount', () => {
  assert.equal(gana(caso([])), 100, 'some to start with');
  assert.equal(gana(caso([['2030-01', 1]])), 200);
  assert.equal(gana(caso([['2030-01', 90000]])), 200, 'more money is not more coins');
  assert.equal(gana(caso([['2030-01', 1], ['2030-01', 1], ['2030-01', 1]])), 200, 'once per month');
  assert.equal(gana(caso([['2030-01', 1]], { quien: 'b' })), 100, 'and only their own');
});

test('reaching what was planned gives some more, in pesos too', () => {
  const con = (v, c, usd) => gana(caso([['2030-01', usd]], { plan: { '2030-01': { v, c } } }));
  assert.equal(con(50, 'USD', 49), 200);
  assert.equal(con(50, 'USD', 50), 250);
  assert.equal(con(500, 'ARS', 50), 250);
  assert.equal(con(500, 'ARS', 49), 200);
  assert.equal(gana(caso([['2030-01', 33.33]], { plan: { '2030-01': { v: 100, c: 'ARS' } }, dolar: 3 })), 250, 'the cents lost by changing pesos do not count against anyone');
  assert.equal(con(0, 'USD', 5), 200, 'nothing planned, nothing to reach');
  assert.equal(gana(caso([['2030-01', 30], ['2030-01', 20]], { plan: { '2030-01': { v: 50, c: 'USD' } } })), 250, 'in as many times as they want');
});

test('three months in a row give some more, every three', () => {
  const extra = (pares) => gana(caso(pares)) - 100 - new Set(pares.map(([m]) => m)).size * 100;
  assert.deepEqual([1, 2, 3, 5, 6, 9].map((n) => extra(seguidos('2030-01', n))), [0, 0, 100, 100, 200, 300]);
  assert.equal(extra([...seguidos('2030-01', 2), ...seguidos('2030-04', 2)]), 0, 'a gap starts over');
  assert.equal(extra(seguidos('2029-11', 3)), 100, 'over the new year too');
  assert.equal(extra(seguidos('2030-01', 3).reverse()), 100, 'whatever order they were logged in');
});

test('months that have not arrived do not count yet', () => {
  const d = caso(seguidos('2030-01', 3));
  assert.deepEqual(['2029-12', '2030-01', '2030-02', '2030-03'].map((hoy) => gana(d, hoy)), [100, 200, 300, 500]);
});

test('the balance is worked out, never below zero, and says what is missing', () => {
  const d = caso([['2030-01', 1]]);
  assert.deepEqual(monedero(d, 'a', '2030-12'), { ganadas: 200, gastadas: 0, saldo: 200, deuda: 0 });
  d.personas.a.ropero = { tiene: ['patito', 'brote'], puesto: {} };
  const gastadas = precio('patito') + precio('brote');
  assert.deepEqual(monedero(d, 'a', '2030-12'), { ganadas: 200, gastadas, saldo: 200 - gastadas, deuda: 0 });
  d.aportes = {};
  assert.deepEqual(monedero(d, 'a', '2030-12'), { ganadas: 100, gastadas, saldo: 0, deuda: gastadas - 100 });
});

test('what this month still has to give', () => {
  const d = caso(seguidos('2030-01', 2), { plan: { '2030-03': { v: 500, c: 'ARS' } } });
  assert.deepEqual(delMes(d, 'a', '2030-03'), { ahorro: false, previsto: 50, llego: false, racha: 2, premio: false });
  d.aportes[hex(9)] = { quien: 'a', mes: '2030-03', usd: 20 };
  assert.deepEqual(delMes(d, 'a', '2030-03'), { ahorro: true, previsto: 50, llego: false, racha: 3, premio: true });
  assert.deepEqual(delMes(d, 'a', '2030-05'), { ahorro: false, previsto: 0, llego: false, racha: 0, premio: false });
  // months of saving until some coins are there, this one included if it still gives
  const vacio = caso([], { plan: Object.fromEntries(seguidos('2030-01', 4).map(([m]) => [m, { v: 1, c: 'USD' }])) });
  assert.deepEqual([1, 150, 151, 550, 551].map((n) => cuantosMeses(vacio, 'a', '2030-01', n)), [1, 1, 2, 3, 4]);
});

test('the shop: enough things in every place, all drawn', () => {
  const lista = Object.entries(PRENDAS);
  for (const [id, x] of [...lista, ...Object.entries(GRATIS)]) {
    assert.match(id, /^[a-z-]{2,20}$/);
    assert.ok(LUGARES_ROPA.includes(x.lugar) && x.nombre, id);
    assert.ok(PIEZAS[id], `${id} is not drawn`);
    assert.equal(PIEZAS[id].caja?.length, 4, `${id} has no frame to be looked at`);
    assert.doesNotMatch(x.nombre, /gorr|sombrero|capucha/, 'nothing of the kind, ever');
  }
  assert.ok(lista.every(([id]) => !GRATIS[id]));
  assert.equal(new Set(lista.map(([, x]) => x.nombre)).size, lista.length, 'no two with the same name');
  const hay = (lugar, tanda) => lista.filter(([, x]) => x.lugar === lugar && (!tanda || x.tanda === tanda)).length;
  for (const lugar of LUGARES_ROPA) {
    assert.ok(hay(lugar) >= 3 && hay(lugar) <= 12, `${hay(lugar)} in ${lugar}`);
    assert.ok(hay(lugar, 2) >= 1, `nothing new in ${lugar}`);
  }
});

test('every thing is drawn whole, alone and on everybody', () => {
  const sana = (svg, que) => {
    assert.doesNotMatch(svg, /undefined|NaN|\[object|Infinity/, que);
    assert.equal(svg.match(/<g[ >]/g)?.length ?? 0, svg.match(/<\/g>/g)?.length ?? 0, `${que}: groups left open`);
  };
  for (const [id, { lugar }] of Object.entries({ ...PRENDAS, ...GRATIS })) {
    sana(muestraDe(id), id);
    assert.ok(muestraDe(id).length > 100, `${id} is empty`);
    for (const fig of [vestido('a', { [lugar]: id }), vestido('b', { [lugar]: id }, { lado: -1 }), crearFigura({ id: 'x', mono: MONO, puesto: { [lugar]: id } })]) sana(enteroDe(fig) + loQueFlota(fig), `${id} on ${fig.id}`);
  }
});

test('prices: something every month, something to dream of, and never enough for everything', () => {
  const de = (tanda) => Object.values(PRENDAS).filter((x) => (x.tanda ?? 1) === tanda).map((x) => x.precio);
  const todos = [...de(1), ...de(2)].sort((x, y) => x - y);
  const total = todos.reduce((sum, n) => sum + n, 0);
  const perfecto = (n) => gana(caso(seguidos('2030-01', n), { plan: Object.fromEntries(seguidos('2030-01', n).map(([m]) => [m, { v: 1, c: 'USD' }])) }), '2040-01');
  assert.ok(todos[0] + todos[1] <= 100, 'something to buy on the first day');
  assert.ok(todos.every((x) => x >= 30 && x % 10 === 0));
  assert.ok(todos.filter((x) => x <= 100).length >= 8, 'a month of saving always buys something');
  assert.ok(todos.at(-1) <= perfecto(4), 'the dearest one takes four months, not more');
  assert.ok(perfecto(26) > total * 0.45 && perfecto(26) < total * 0.75, `choosing is part of it: ${perfecto(26)} of ${total}`);
  assert.ok(precio('coletas') > perfecto(1) && precio('coletas') <= perfecto(2), 'the star takes two months');
  const nuevos = de(2);
  assert.ok(nuevos.length >= 14 && nuevos.length <= 18);
  assert.ok(nuevos.filter((x) => x >= 120 && x <= 300).length > nuevos.length / 2);
  assert.equal(nuevos.filter((x) => x > 450).length, 2);
});

test('what was already for sale keeps its price: someone may own it', () => {
  const primera = Object.fromEntries(Object.entries(PRENDAS).filter(([, x]) => !x.tanda).map(([id, x]) => [id, x.precio]));
  assert.deepEqual(primera, {
    coletas: 380, rodetes: 240, melenita: 260, rulos: 320, frutilla: 60, brote: 80, monio: 120, gato: 150, conejo: 180, pollito: 240, estrellita: 40,
    corazones: 190, babero: 90, cascabel: 110, pulover: 260, jardinero: 340, frutillita: 380, alitas: 460, patito: 90, globo: 220, peluche: 320, nube: 560,
  });
});

test('what someone has on: what they came with, unless something else is in its place', () => {
  assert.deepEqual(llevaPuesto('a'), { cabeza: 'vincha' });
  assert.deepEqual(llevaPuesto('b'), { cabeza: 'flor-azul' });
  assert.deepEqual(llevaPuesto('c', MONO), { cuello: 'bufanda' });
  assert.deepEqual(llevaPuesto('a', null, { cabeza: 'brote', cuerpo: 'pulover' }), { cabeza: 'brote', cuerpo: 'pulover' });
  assert.deepEqual(llevaPuesto('a', null, { cabeza: 'nada' }), {});
  assert.deepEqual(llevaPuesto('a', null, { cabeza: 'cosa-que-ya-no-existe', pie: 'brote', cara: 'brote' }), { cabeza: 'vincha' }, 'what is not known is left out');
});

/* ——— The operations ——— */

const datos = (meses = 0) => ({
  viaje: { inicio: sumarMes(HOY, -12), viaje: sumarMes(HOY, 12), limite: HOY, modo: 'sep', pasaje: 100, resto: 50, dolar: 10 },
  personas: { a: { nombre: 'Uno', inicial: 5, compras: 0 }, b: { nombre: 'Dos', inicial: 0, compras: 0 } },
  plan: { a: {}, b: {} },
  aportes: Object.fromEntries(Array.from({ length: meses }, (_, i) => [hex(i + 1), { quien: 'a', mes: sumarMes(HOY, -i), monto: 1, moneda: 'USD', usd: 1, creado: '2026-01-01T00:00:00Z' }])),
});

async function setup(inicial = datos()) {
  const storage = createMemoryStorage();
  const api = createHandlers({ storage, key: KEY, wait: async () => {}, log: () => {} });
  const post = (body, cookie = '') => api.POST(new Request(URL_, { method: 'POST', headers: { 'content-type': 'application/json', cookie }, body: JSON.stringify(body) }));
  const respuestas = [];
  const cliente = async (sesion) => {
    const cookie = ((await post({ type: 'sesion', ...sesion })).headers.get('set-cookie') ?? '').split(';')[0];
    const anota = async (res) => {
      const texto = await res.text();
      respuestas.push({ cookie, texto });
      return { status: res.status, texto, ...JSON.parse(texto) };
    };
    return { cookie, op: async (body) => anota(await post(body, cookie)), leer: async () => anota(await api.GET(new Request(URL_, { headers: { cookie } }))) };
  };
  const duenos = await cliente({ clave: KEY });
  const carga = await duenos.op({ type: 'importar', datos: inicial });
  const crudo = async () => (await storage.read(DATOS)).value;
  const suma = async (over) => {
    const yo = await cliente({ invitacion: (await duenos.op({ type: 'invitar' })).invitacion });
    assert.equal((await yo.op({ type: 'unirse', nombre: 'Tres', mono: MONO, inicial: 0, porMes: { v: 0, c: 'USD' }, ...over })).status, 200);
    return yo;
  };
  return { storage, duenos, cliente, suma, crudo, respuestas, carga };
}
const compra = (quien, prenda) => ({ type: 'comprar', quien, prenda });
const regresa = (quien, prenda) => ({ type: 'regresar', quien, prenda });
const viste = (quien, lugar, prenda) => ({ type: 'vestir', quien, lugar, prenda });

test('buying keeps the thing and puts it on; a retry never fails nor charges twice', async () => {
  const { duenos, crudo } = await setup();
  const antes = await crudo();
  const uno = await duenos.op(compra('a', 'brote'));
  assert.equal(uno.status, 200);
  assert.deepEqual(uno.datos.personas.a.ropero, { tiene: ['brote'], puesto: { cabeza: 'brote' } });
  const dos = await duenos.op(compra('a', 'brote'));
  assert.deepEqual([dos.status, dos.datos], [200, uno.datos]);
  const { a: { ropero: _, ...a }, b } = (await crudo()).personas;
  assert.deepEqual({ ...(await crudo()), personas: { a, b } }, antes, 'no real figure moves');
  // and giving it back leaves the document as it was, byte for byte
  assert.equal((await duenos.op(regresa('a', 'brote'))).status, 200);
  assert.equal(JSON.stringify(await crudo()), JSON.stringify(antes));
  assert.equal((await duenos.op(regresa('a', 'brote'))).status, 200, 'a retry is fine');
});

test('without enough coins there is no sale, and it does not say how many there are', async () => {
  const { duenos, crudo } = await setup();
  const antes = await crudo();
  const r = await duenos.op(compra('a', 'coletas'));
  assert.equal(r.status, 409);
  assert.doesNotMatch(r.texto, /\d/);
  assert.deepEqual(await crudo(), antes);
  const rico = await setup(datos(12));
  assert.equal((await rico.duenos.op(compra('a', 'coletas'))).status, 200);
  assert.equal((await rico.duenos.op(compra('b', 'coletas'))).status, 409, 'each one with their own coins');
});

test('a contribution deleted after buying: nothing is taken away, and no more sales until it is made up', async () => {
  const { duenos } = await setup(datos(1));
  for (const x of ['patito', 'brote']) assert.equal((await duenos.op(compra('a', x))).status, 200);
  const { datos: d } = await duenos.op({ type: 'aporte', id: hex(1), aporte: null });
  assert.deepEqual(d.personas.a.ropero.tiene, ['patito', 'brote']);
  assert.deepEqual([monedero(d, 'a', HOY).saldo, monedero(d, 'a', HOY).deuda], [0, precio('patito') + precio('brote') - 100]);
  assert.equal((await duenos.op(compra('a', 'estrellita'))).status, 409);
  assert.equal((await duenos.op(viste('a', 'cabeza', null))).status, 200, 'what is theirs can still be worn or not');
  await duenos.op(regresa('a', 'patito'));
  await duenos.op(regresa('a', 'brote'));
  assert.equal((await duenos.op(compra('a', 'estrellita'))).status, 200);
});

test('two purchases at once never spend the same coins', async () => {
  const { duenos, crudo } = await setup();
  const r = await Promise.all([duenos.op(compra('a', 'patito')), duenos.op(compra('a', 'brote')), duenos.op(compra('b', 'brote'))]);
  assert.deepEqual([r[0].status, r[1].status].sort(), [200, 409]);
  assert.equal(r[2].status, 200);
  const { personas } = await crudo();
  assert.equal(personas.a.ropero.tiene.length, 1);
  assert.deepEqual(personas.b.ropero.tiene, ['brote']);
});

test('wearing: owned or free, each in its place, and what they came with is not stored', async () => {
  const { duenos, crudo } = await setup();
  const antes = JSON.stringify(await crudo());
  assert.equal((await duenos.op(viste('a', 'cabeza', 'brote'))).status, 409, 'not theirs');
  assert.deepEqual((await duenos.op(viste('a', 'cabeza', 'lazo'))).datos.personas.a.ropero, { tiene: [], puesto: { cabeza: 'lazo' } });
  assert.deepEqual((await duenos.op(viste('a', 'cabeza', null))).datos.personas.a.ropero.puesto, { cabeza: 'nada' });
  assert.equal((await duenos.op(viste('a', 'cabeza', 'vincha'))).status, 200);
  assert.equal(JSON.stringify(await crudo()), antes);
  assert.equal((await duenos.op(viste('a', 'cuerpo', null))).status, 200);
  assert.equal(JSON.stringify(await crudo()), antes, 'taking off nothing is nothing');
  await duenos.op(compra('a', 'brote'));
  await duenos.op(viste('a', 'cabeza', 'vincha'));
  assert.deepEqual((await crudo()).personas.a.ropero, { tiene: ['brote'], puesto: {} });
});

test('what makes no sense is refused', async () => {
  const { duenos, suma, crudo } = await setup();
  const c = await suma();
  const antes = await crudo();
  for (const body of [
    compra('a', 'nada'), compra('a', 'vincha'), compra('a', '__proto__'), compra('a', 'constructor'), compra('a', 5), compra('a'), compra('z', 'brote'), compra('c', 'brote'),
    regresa('a', 'vincha'), regresa('a', 'x'), viste('a', 'cabeza', 'nada'), viste('a', 'cara', 'brote'), viste('a', 'pie', null), viste('a', '__proto__', null), viste('a', 'cabeza'),
    { type: 'persona', quien: 'a', campos: { ropero: { tiene: ['coletas'], puesto: {} } } },
  ]) assert.equal((await duenos.op(body)).status, 400, JSON.stringify(body));
  for (const quien of ['a', 'b', 'd']) for (const body of [compra(quien, 'brote'), regresa(quien, 'brote'), viste(quien, 'cabeza', null)]) assert.equal((await c.op(body)).status, 403, JSON.stringify(body));
  assert.equal((await c.op({ type: 'persona', quien: 'c', campos: { ropero: { tiene: [], puesto: {} } } })).status, 400);
  assert.deepEqual(await crudo(), antes);
});

test('a newcomer dresses their own, and what they choose in the workshop always shows', async () => {
  const { suma, crudo } = await setup();
  const c = await suma();
  let r = await c.op(compra('c', 'brote'));
  assert.deepEqual(r.datos.personas.c.ropero, { tiene: ['brote'], puesto: { cabeza: 'brote' } });
  r = await c.op({ type: 'persona', quien: 'c', campos: { mono: { ...MONO, pelo: 'humo' } } });
  assert.deepEqual(r.datos.personas.c.ropero.puesto, { cabeza: 'brote' }, 'the fur has nothing to do with it');
  r = await c.op({ type: 'persona', quien: 'c', campos: { mono: { ...MONO, lleva: 'lazo' } } });
  assert.deepEqual(r.datos.personas.c.ropero, { tiene: ['brote'], puesto: {} });
  await c.op(regresa('c', 'brote'));
  assert.ok(!('ropero' in (await crudo()).invitados.c.persona));
});

test('loading a document: without clothes it is the one of always, and with them they are checked', async () => {
  const { crudo } = await setup();
  assert.ok(!JSON.stringify(await crudo()).includes('ropero'));
  const con = (ropero) => { const d = datos(); d.personas.b.ropero = ropero; return d; };
  const bien = { tiene: ['pulover', 'nube'], puesto: { cuerpo: 'pulover', cabeza: 'nada', cuello: 'bufanda' } };
  assert.deepEqual((await (await setup(con(bien))).crudo()).personas.b.ropero, bien);
  for (const mal of [
    null, [], {}, { tiene: ['pulover'] }, { tiene: ['pulover', 'pulover'], puesto: {} }, { tiene: ['x'], puesto: {} }, { tiene: ['vincha'], puesto: {} }, { tiene: 'pulover', puesto: {} },
    { tiene: [], puesto: { cuerpo: 'pulover' } }, { tiene: ['pulover'], puesto: { cabeza: 'pulover' } }, { tiene: [], puesto: { pie: 'nada' } }, { tiene: [], puesto: {}, monedas: 5 },
  ]) assert.equal((await setup(con(mal))).carga.status, 400, JSON.stringify(mal));
});

/* ——— What the others may see ——— */

test('others see what is worn, and never what is owned, the coins or why', async () => {
  const inicial = datos(4);
  inicial.personas.a.ropero = { tiene: ['nube', 'brote', 'frutillita'], puesto: { lado: 'nube' } };
  inicial.personas.b.ropero = { tiene: ['peluche'], puesto: {} };
  const s = await setup(inicial);
  const c = await s.suma({ nombre: 'Tres' });
  const d = await s.suma({ nombre: 'Cuatro' });
  for (const [x, q] of [[c, 'c'], [d, 'd']]) assert.equal((await x.op({ type: 'aporte', id: hex(77), aporte: { quien: q, mes: HOY, monto: 1, moneda: 'USD' } })).status, 200);
  for (const x of ['estrellita', 'brote']) assert.equal((await c.op(compra('c', x))).status, 200);
  await c.op(viste('c', 'cara', null));
  assert.equal((await d.op(compra('d', 'patito'))).status, 200);
  await d.op(viste('d', 'lado', null));
  // something nobody planned, next to what is known
  const doc = await s.storage.read(DATOS);
  doc.value.personas.a.ropero.puesto.interno = 'Secretopuesto';
  doc.value.invitados.c.persona.ropero.puesto.interno = 'Secretopuesto';
  doc.value.invitados.c.persona.ropero.interno = 'Secretoropero';
  await s.storage.write(DATOS, doc.value, doc.etag);

  s.respuestas.length = 0;
  const { grupo } = (await s.duenos.leer()).datos;
  assert.deepEqual(grupo.otros.c.puesto, { cabeza: 'brote' });
  assert.deepEqual(Object.keys(grupo.otros.d).sort(), ['mono', 'nombre', 'ref']);
  const suyo = (await c.leer()).datos;
  assert.deepEqual([suyo.grupo.otros.a, suyo.grupo.otros.b], [{ nombre: 'Uno', puesto: { lado: 'nube' } }, { nombre: 'Dos' }]);
  assert.deepEqual(suyo.personas.c.ropero, { tiene: ['estrellita', 'brote'], puesto: { cabeza: 'brote' } });
  // someone who has not come in yet sees the monkeys dressed, and that is all
  await s.duenos.op({ type: 'sacar', lugar: 'd', ref: grupo.otros.d.ref, dentro: true });
  const e = await s.cliente({ invitacion: (await s.duenos.op({ type: 'invitar' })).invitacion });
  assert.deepEqual((await e.leer()).datos.grupo.otros.a, { nombre: 'Uno', puesto: { lado: 'nube' } });

  const intentos = ['a', 'b', 'c', 'd', 'z'].flatMap((q) => [...['brote', 'frutillita', 'peluche', 'estrellita', 'patito', 'coletas', 'x'].flatMap((x) => [compra(q, x), regresa(q, x), viste(q, 'cabeza', x), viste(q, 'lado', x)]), viste(q, 'cabeza', null)]);
  for (const x of [c, e]) { await x.leer(); for (const body of intentos) await x.op(body); await x.leer(); }
  const { write, read } = s.storage;
  s.storage.write = async () => { throw new ConflictError(); };
  for (const x of [s.duenos, c, e]) for (const body of intentos.slice(0, 40)) await x.op(body);
  s.storage.write = write;
  s.storage.read = async () => { throw new Error(JSON.stringify(inicial)); };
  for (const x of [s.duenos, c, e]) for (const body of intentos.slice(0, 5)) await x.op(body);
  s.storage.read = read;
  assert.ok(s.respuestas.length > 300);
  for (const { cookie, texto } of s.respuestas) {
    if (cookie === s.duenos.cookie) { assert.doesNotMatch(texto, /estrellita|patito/, 'what a newcomer owns and does not wear'); continue; }
    assert.doesNotMatch(texto, /frutillita|peluche|monedas|ganadas|precio|saldo|coins? \d/i, texto.slice(0, 300));
    assert.doesNotMatch(texto, /Secreto(puesto|ropero)/);
    if (cookie === e.cookie) assert.doesNotMatch(texto, /estrellita|ropero|tiene/);
    const { datos: d1 } = JSON.parse(texto);
    if (d1) assert.deepEqual([d1.grupo.otros.a, d1.grupo.otros.b], [{ nombre: 'Uno', puesto: { lado: 'nube' } }, { nombre: 'Dos' }]);
  }
});
