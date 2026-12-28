import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { sumaGrupo } from '../api/_lib/grupo.js';
import { createHandlers } from '../api/_lib/handlers.js';
import { DATOS } from '../api/_lib/storage.js';
import { enLista, veredicto } from '../public/js/cobertura.js';
import { crearCuentas } from '../public/js/cuentas.js';
import { pronostico } from '../public/js/grupo.js';
import { alcance, desglose } from '../public/js/partes.js';
import { createMemoryStorage } from '../scripts/memoria.mjs';

const KEY = 'una-clave-de-prueba';
const URL_ = 'https://example.com/api/ahorro';
const MONO = { pelo: 'miel', ojos: 'simples', lleva: 'bufanda', color: 'verde' };
const PARTES = [{ nombre: 'camas', usd: 300 }, { nombre: 'mapas y guías', usd: 100 }, { nombre: 'botas', usd: 50, abrigo: true }, { nombre: 'museos', usd: 50 }];
const VIAJE = { inicio: '2030-01', viaje: '2030-10', limite: '2030-06', modo: 'sep', pasaje: 400, resto: 600, dolar: 10 };
const datos = (viaje = {}) => ({
  viaje: { ...VIAJE, ...viaje },
  personas: { a: { nombre: 'Uno', inicial: 5, compras: 30 }, b: { nombre: 'Dos', inicial: 0, compras: 0 } },
  plan: { a: { '2030-01': { v: 20, c: 'USD' } }, b: { '2030-01': { v: 300, c: 'ARS' } } },
  aportes: {},
});
const cerca = (x, y, m) => assert.ok(Math.abs(x - y) < 1e-6, `${m ?? ''} ${x} ≠ ${y}`);

/* ——— What it is made of ——— */

test('the ticket, the parts and what is left for the unexpected always add up to the goal', () => {
  for (const resto of [0, 100, 499.99, 500, 600, 1234.56]) {
    for (const abrigo of [false, true]) {
      for (const partes of [undefined, PARTES, PARTES.slice(0, 1)]) {
        const d = desglose({ viaje: { ...VIAJE, resto, ...(partes && { partes }) }, abrigo });
        const cuentan = d.partes.filter((p) => !p.tengo).reduce((sum, p) => sum + p.usd, 0);
        cerca(d.pasaje + cuentan, d.cuesta);
        cerca(d.cuesta + d.imprevistos, d.meta);
        cerca(d.meta + d.menos, VIAJE.pasaje + resto);
        assert.ok(d.imprevistos >= 0);
      }
    }
  }
});

test('parts over the total are scaled down, and leave nothing for the unexpected', () => {
  const d = desglose({ viaje: { ...VIAJE, resto: 250, partes: PARTES } });
  assert.deepEqual([d.partes.map((p) => p.usd), d.imprevistos, d.meta], [[150, 50, 25, 25], 0, 650]);
});

test('without parts there is a single one and never anything for the unexpected', () => {
  const d = desglose({ viaje: VIAJE, abrigo: true });
  assert.deepEqual([d.partes, d.imprevistos, d.meta, d.menos], [[{ nombre: 'alojamiento, trenes, comida y entradas', usd: 600 }], 0, 1000, 0]);
});

test('what is covered goes in order: ticket, parts, the unexpected, shopping', () => {
  const d = desglose({ viaje: { ...VIAJE, partes: PARTES } });
  const en = (fin, compras) => alcance(d, fin, compras);
  const estados = (a) => [a.pasaje, ...a.partes, a.imprevistos].map((x) => x.estado);
  assert.deepEqual([en(0).nivel, estados(en(0))], ['falta', ['nada', 'nada', 'nada', 'nada', 'nada', 'nada']]);
  assert.deepEqual([en(100).pasaje.estado, en(100).pasaje.falta], ['parte', 300]);
  assert.deepEqual(estados(en(750)), ['todo', 'todo', 'parte', 'nada', 'nada', 'nada']);
  assert.equal(en(750).falta, 150);
  assert.deepEqual([en(900).nivel, en(900).imprevistos.estado], ['viaje', 'nada']);
  assert.deepEqual([en(960).nivel, en(960).imprevistos.tiene], ['viaje', 60]);
  assert.deepEqual([en(1000).nivel, en(1000).sobra], ['imprevistos', 0]);
  assert.equal(en(1010).nivel, 'imprevistos', 'almost nothing left');
  assert.deepEqual([en(1200).nivel, en(1200).sobra], ['compras', 200]);
  assert.deepEqual([en(1200, 500).compras.usd, en(1200, 500).compras.falta], [500, 300]);
  const con = alcance(desglose({ viaje: { ...VIAJE, partes: PARTES }, abrigo: true }), 850);
  assert.deepEqual([con.nivel, con.partes[2].estado], ['viaje', 'tengo']);
});

/* ——— The sums of each one ——— */

test('warm clothes they already have leave their goal, and never that of the owners', () => {
  const viaje = { ...VIAJE, partes: PARTES };
  const persona = { nombre: 'x', inicial: 0, compras: 7 };
  const cuentas = crearCuentas({ viaje, personas: { a: persona, c: { ...persona, abrigo: true }, d: persona }, plan: {}, aportes: {} }, '2030-01');
  assert.deepEqual(['a', 'c', 'd'].map((q) => cuentas.persona(q).meta), [1007, 957, 1007]);
  const chico = crearCuentas({ viaje, grupo: { resto: 250 }, personas: { c: { ...persona, abrigo: true } }, plan: {}, aportes: {} }, '2030-01');
  assert.equal(chico.persona('c').meta, 632, 'by the size of the group');
});

test('the owners get the same figures with and without parts', () => {
  const pinta = (viaje) => {
    const c = crearCuentas(datos(viaje), '2030-01');
    return ['a', 'b'].flatMap((q) => [c.persona(q, 10), c.reparto(q, 10)]).concat(c.reparto(['a', 'b'], { a: 5, b: 0 }));
  };
  assert.deepEqual(pinta({ partes: PARTES }), pinta({}));
});

test('for whoever joins, the sum tells the trip apart from the unexpected', () => {
  const con = (v) => crearCuentas({
    viaje: { ...VIAJE, partes: PARTES }, personas: { c: { nombre: 'x', inicial: 0, compras: 0 } },
    plan: { c: Object.fromEntries(Array.from({ length: 10 }, (_, i) => [`2030-${String(i + 1).padStart(2, '0')}`, { v, c: 'USD' }])) }, aportes: {},
  }, '2030-01').reparto('c');
  const ve = ({ fin, costo, falta, imprevistos, queda, alcanza }) => [fin, costo, falta, imprevistos, queda, alcanza];
  assert.deepEqual(ve(con(80)), [800, 900, 100, 0, -100, 10]);
  assert.deepEqual(ve(con(95)), [950, 900, 0, 50, 0, 10]);
  assert.deepEqual(ve(con(120)), [1200, 900, 0, 100, 200, null]);
});

test('the cost of the group leaves out the clothes of whoever has them', () => {
  const d = datos({ partes: PARTES, resto3: 250 });
  const alguien = (abrigo) => ({ ref: 'x', hash: 'x', persona: { nombre: 'x', inicial: 0, compras: 0, ...(abrigo && { abrigo }) }, plan: {}, aportes: {} });
  assert.equal(sumaGrupo(d).costo, 2000);
  d.invitados = { c: alguien(true) };
  assert.equal(sumaGrupo(d).costo, 3 * 650 - 25);
  d.invitados.d = alguien(false);
  assert.equal(sumaGrupo(d).costo, 4 * 1000 - 50);
  d.invitados.d = alguien(true);
  assert.equal(sumaGrupo(d).costo, 4 * 1000 - 100);
});

test('the amounts it takes per month reach each level, in both currencies', () => {
  for (const partes of [undefined, PARTES]) for (const abrigo of [false, true]) for (const moneda of ['USD', 'ARS']) {
    const con = (monto) => pronostico({ viaje: { ...VIAJE, ...(partes && { partes }) }, tiene: { monto: 33, moneda: 'USD' }, pone: { monto, moneda }, hoy: '2030-02', abrigo });
    const { haceViaje, hace } = con(0);
    assert.notEqual(con(haceViaje).alcance.nivel, 'falta');
    assert.ok(['imprevistos', 'compras', ...(partes ? [] : ['viaje'])].includes(con(hace).alcance.nivel));
    assert.equal(con(haceViaje * 0.5).alcance.nivel, 'falta');
  }
});

/* ——— In words ——— */

test('lists read right with any name', () => {
  assert.equal(enLista(['pasaje']), 'pasaje');
  assert.equal(enLista(['pasaje', 'camas']), 'pasaje y camas');
  assert.equal(enLista(['camas', 'internet']), 'camas e internet');
  assert.equal(enLista(['pasaje', 'mapas y guías', 'museos']), 'pasaje, mapas y guías, y museos');
  assert.equal(enLista(['pasaje', 'seguro, mapas y guías', 'museos']), 'pasaje; seguro, mapas y guías; y museos');
});

test('the verdict of each level', () => {
  const d = desglose({ viaje: { ...VIAJE, partes: PARTES } });
  const dice = (fin, over = {}) => { const { titulo, texto } = veredicto(alcance(d, fin), { hace: 'X', meses: 5, ...over }); return `${titulo} ${texto}`.replaceAll('\u00a0', ' '); };
  assert.match(dice(0), /^tu viaje cuesta usd 900\. quedan 5 meses .* con X por mes/);
  assert.match(dice(100), /^cubrís el 25% del pasaje\. te faltan usd 300 para el pasaje y usd 500 para lo demás\./);
  assert.match(dice(400), /te alcanza para el pasaje\. te faltan usd 500 para lo demás\./);
  assert.match(dice(850), /^cubrís el 94% del viaje\. te alcanza para pasaje, camas, mapas y guías, y botas\. te faltan usd 50 para museos\. con X por mes cubrís todo el viaje/);
  assert.match(dice(899.7), /^cubrís el 99% del viaje\. .*usd 1 para museos/);
  assert.match(dice(900), /^te alcanza para el viaje\. para imprevistos harían falta usd 100 más\. con X/);
  assert.match(dice(960), /^te alcanza para el viaje\. para imprevistos te quedan usd 60 de usd 100\./);
  assert.match(dice(1000), /^te alcanza y te queda para imprevistos\./);
  assert.match(dice(1300), /^te sobra para compras\. .*usd 300/);
  const solo = veredicto(alcance(desglose({ viaje: VIAJE }), 1000), { hace: 'X', meses: 5 });
  assert.equal(solo.titulo, 'te alcanza para el viaje.');
  assert.doesNotMatch(solo.texto, /imprevisto/, 'nothing about what is not in the data');
});

test('the word people did not understand is nowhere on the page', async () => {
  const pagina = await Promise.all(['index.html', ...['app', 'cobertura', 'partes', 'llegada', 'cuentas', 'grupo', 'formato', 'mapa', 'recorrido', 'taller'].map((x) => `js/${x}.js`)].map((x) => readFile(new URL(`../public/${x}`, import.meta.url), 'utf8')));
  assert.doesNotMatch(pagina.join('\n'), /colch[oó]n/i);
});

/* ——— The API ——— */

async function setup(inicial = datos()) {
  const storage = createMemoryStorage();
  const api = createHandlers({ storage, key: KEY, wait: async () => {}, log: () => {} });
  const post = (body, cookie = '') => api.POST(new Request(URL_, { method: 'POST', headers: { 'content-type': 'application/json', cookie }, body: JSON.stringify(body) }));
  const entra = async (body) => {
    const cookie = (await post({ type: 'sesion', ...body })).headers.get('set-cookie').split(';')[0];
    return {
      op: async (x) => { const res = await post(x, cookie); return { status: res.status, ...await res.json() }; },
      leer: async () => (await (await api.GET(new Request(URL_, { headers: { cookie } }))).json()).datos,
    };
  };
  const duenos = await entra({ clave: KEY });
  assert.equal((await duenos.op({ type: 'importar', datos: inicial })).status, 200);
  const suma = async (over) => {
    const { invitacion } = await duenos.op({ type: 'invitar' });
    const yo = await entra({ invitacion });
    const alta = await yo.op({ type: 'unirse', nombre: 'Tres', mono: MONO, inicial: 0, porMes: { v: 0, c: 'USD' }, ...over });
    return { ...yo, alta };
  };
  return { api, storage, duenos, entra, suma, crudo: async () => (await storage.read(DATOS)).value };
}

test('the parts are set, replaced and taken out, and nothing else moves', async () => {
  const { duenos, crudo } = await setup();
  const antes = JSON.stringify(await crudo());
  assert.deepEqual((await duenos.op({ type: 'viaje', campos: { partes: PARTES } })).datos.viaje.partes, PARTES);
  assert.deepEqual(await crudo(), datos({ partes: PARTES }));
  assert.equal((await duenos.op({ type: 'viaje', campos: { partes: null } })).status, 200);
  assert.equal(JSON.stringify(await crudo()), antes);
  assert.deepEqual((await (await setup(datos({ partes: PARTES }))).crudo()).viaje.partes, PARTES, 'and in the first load');
});

test('wrong parts are refused', async () => {
  const { duenos, crudo } = await setup();
  const antes = await crudo();
  const una = { nombre: 'x', usd: 1 };
  for (const partes of [[], {}, 'x', 5, Array(13).fill(una), [{ nombre: 'x' }], [{ usd: 1 }], [{ ...una, usd: 0 }], [{ ...una, usd: -1 }], [{ ...una, usd: '1' }],
    [{ ...una, nombre: ' ' }], [{ ...una, nombre: 'x'.repeat(61) }], [{ ...una, abrigo: false }], [{ ...una, abrigo: 'si' }], [{ ...una, otro: 1 }], [null],
    [{ ...una, abrigo: true }, { ...una, abrigo: true }]]) {
    assert.equal((await duenos.op({ type: 'viaje', campos: { partes } })).status, 400, JSON.stringify(partes));
  }
  assert.deepEqual(await crudo(), antes);
  assert.equal((await duenos.op({ type: 'viaje', campos: { partes: Array(12).fill(una) } })).status, 200);
});

test('a newcomer sees the parts, only with their known fields', async () => {
  const { suma, storage, entra, duenos } = await setup(datos({ partes: PARTES }));
  const { value, etag } = await storage.read(DATOS);
  value.viaje.partes[0].interno = 'Secreto';
  await storage.write(DATOS, value, etag);
  const { invitacion } = await duenos.op({ type: 'invitar' });
  assert.deepEqual((await (await entra({ invitacion })).leer()).viaje.partes, PARTES);
  assert.deepEqual((await (await suma()).leer()).viaje.partes, PARTES);
});

test('the clothes: said on the way in or later, only by whoever joined and only about themselves', async () => {
  const { suma, duenos, crudo } = await setup(datos({ partes: PARTES }));
  const c = await suma({ abrigo: true });
  assert.equal(c.alta.datos.personas.c.abrigo, true);
  assert.equal(c.alta.datos.grupo.costo, 2950);
  const vista = await duenos.leer();
  assert.equal(vista.grupo.costo, 2950);
  assert.ok(!('abrigo' in vista.grupo.otros.c));
  const cambia = (abrigo) => c.op({ type: 'persona', quien: 'c', campos: { abrigo } });
  assert.ok(!('abrigo' in (await cambia(false)).datos.personas.c));
  assert.ok(!('abrigo' in (await crudo()).invitados.c.persona));
  assert.equal((await cambia(true)).datos.grupo.costo, 2950);
  for (const mal of [null, 1, 'si', {}]) assert.equal((await cambia(mal)).status, 400);
  assert.equal((await c.op({ type: 'persona', quien: 'd', campos: { abrigo: true } })).status, 403);
  const antes = await crudo();
  for (const quien of ['a', 'b', 'c']) assert.equal((await duenos.op({ type: 'persona', quien, campos: { abrigo: true } })).status, 400);
  assert.equal((await duenos.op({ type: 'importar', datos: datos() })).status, 409);
  assert.deepEqual(await crudo(), antes);
  assert.equal((await suma({ abrigo: 'si' })).alta.status, 400);
  assert.ok(!('abrigo' in (await (await setup()).suma({ abrigo: false })).alta.datos.personas.c));
});

/* ——— The script ——— */

test('the script saves the parts, and sends nothing if the file is wrong', async () => {
  const { api, crudo } = await setup();
  const pedidos = [];
  const server = createServer(async (req, res) => {
    pedidos.push(req.method);
    const response = await api[req.method](new Request(`http://localhost${req.url}`, { method: req.method, headers: req.headers, ...(req.method === 'POST' && { body: req, duplex: 'half' }) }));
    res.writeHead(response.status, Object.fromEntries(response.headers));
    res.end(await response.text());
  });
  await new Promise((resolve) => server.listen(0, resolve));
  const carpeta = await mkdtemp(join(tmpdir(), 'partes-'));
  const corre = async (contenido) => {
    const file = join(carpeta, 'partes.json');
    await writeFile(file, JSON.stringify(contenido));
    const hijo = spawn(process.execPath, [fileURLToPath(new URL('../scripts/partes.mjs', import.meta.url)), `http://localhost:${server.address().port}`, file], { env: { ...process.env, JAPON_KEY: KEY } });
    let out = '';
    for (const x of [hijo.stdout, hijo.stderr]) x.on('data', (chunk) => { out += chunk; });
    return { code: await new Promise((resolve) => hijo.on('close', resolve)), out };
  };
  try {
    for (const mal of [{}, [], { partes: [] }, { partes: [{ nombre: 'x', usd: 0 }] }]) assert.equal((await corre(mal)).code, 1);
    assert.deepEqual(pedidos, []);
    assert.deepEqual(await corre({ partes: PARTES }), { code: 0, out: 'Saved: 4 parts.\n' });
    assert.deepEqual((await crudo()).viaje.partes, PARTES);
    assert.deepEqual(await corre({ partes: null }), { code: 0, out: 'Taken out.\n' });
    assert.deepEqual(await crudo(), datos());
  } finally {
    server.close();
  }
});
