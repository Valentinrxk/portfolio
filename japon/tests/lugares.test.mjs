import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtemp, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { vistaDe } from '../api/_lib/grupo.js';
import { createHandlers } from '../api/_lib/handlers.js';
import { InvalidError, parseDatos, parseLugares } from '../api/_lib/validate.js';
import { DONDE_TODO, HOY, categoriasEn, diaEnJapon, encuentra, hayEn, quedan, simple } from '../public/js/listado.js';
import { conJapones, enDias, enEstacion } from '../public/js/lugares.js';
import { createMemoryStorage } from '../scripts/memoria.mjs';

const KEY = 'una-clave-de-prueba';
const URL_ = 'https://example.com/api/ahorro';

const datos = () => ({
  viaje: { inicio: '2030-01', viaje: '2030-06', limite: '2030-03', modo: 'sep', pasaje: 100, resto: 50, dolar: 10 },
  personas: { a: { nombre: 'Uno', inicial: 5, compras: 0 }, b: { nombre: 'Dos', inicial: 0, compras: 0 } },
  plan: { a: {}, b: {} },
  aportes: {},
});

// invented places, in invented neighbourhoods
const MAPA = 'https://example.com/mapa';
const lugar = (id, zona, categoria, over = {}) => ({ id, nombre: id, zona, categoria, que: 'Un lugar.', mapa: MAPA, dias: [], ...over });
const lugares = () => ({
  zonas: [{ id: 'loma', nombre: 'Loma Alta', ciudad: 'Villa Norte' }, { id: 'puerto', nombre: 'Puerto', ciudad: 'Puerto' }, { id: 'vacia', nombre: 'Vacía', ciudad: 'Puerto' }],
  categorias: ['comer', 'ropa usada', 'música'],
  lugares: [
    lugar('faro', 'puerto', 'comer', { nombre: 'Café del Faro', japones: '灯台喫茶', dias: ['2041-05-03'] }),
    lugar('discos', 'loma', 'música', { nombre: 'Discos Ñandú', estacion: 'Loma Este' }),
    lugar('abrigos', 'loma', 'ropa usada', { que: 'Camperas de los setenta.', dias: ['2041-05-01', '2041-05-03'] }),
    lugar('sopa', 'loma', 'comer', {
      japones: '山猫食堂', direccion: '架空県丘町1-2-3', estacion: 'Loma', salida: 'norte', llegar: 'Una puerta azul.', piso: '2', horario: '11 a 20', cierra: 'martes',
      nota: 'Solo efectivo.', opcional: true, sinConfirmar: ['horario', 'japones'], fuente: 'https://example.com/nota',
    }),
  ],
});
const con = (cambia) => { const x = lugares(); cambia(x); return x; };

async function setup(iniciales = datos()) {
  const storage = createMemoryStorage();
  const api = createHandlers({ storage, key: KEY, wait: async () => {}, log: () => {} });
  const post = (body, headers = {}) => api.POST(new Request(URL_, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body) }));
  const entra = async (body) => (await post({ type: 'sesion', ...body })).headers.get('set-cookie').split(';')[0];
  const cookie = await entra({ clave: KEY });
  const op = (body, quien = cookie) => post(body, { cookie: quien });
  const leer = async (quien = cookie) => (await (await api.GET(new Request(URL_, { headers: { cookie: quien } }))).json()).datos;
  assert.equal((await op({ type: 'importar', datos: iniciales })).status, 200);
  return { api, op, post, leer, entra, storage };
}

/* ——— The store ——— */

test('the places are optional, are replaced as a whole, and null takes them out', async () => {
  const { op, post, leer, storage } = await setup();
  assert.equal('lugares' in (await leer()), false);
  const antes = storage.writes;
  assert.equal((await post({ type: 'lugares', lugares: lugares() })).status, 401);
  assert.equal(storage.writes, antes);
  for (let i = 0; i < 2; i++) assert.equal((await op({ type: 'lugares', lugares: lugares() })).status, 200);
  assert.deepEqual((await leer()).lugares, lugares());
  const corto = con((x) => { x.lugares.length = 1; });
  await op({ type: 'lugares', lugares: corto });
  assert.deepEqual((await leer()).lugares, corto);
  for (let i = 0; i < 2; i++) assert.equal((await op({ type: 'lugares', lugares: null })).status, 200);
  assert.deepEqual(await leer(), datos());
});

test('the first load accepts them, and the other operations leave them alone', async () => {
  const todo = { ...datos(), lugares: lugares() };
  assert.deepEqual(parseDatos(todo), todo);
  assert.throws(() => parseDatos({ ...datos(), lugares: {} }), InvalidError);
  const { op, leer } = await setup(todo);
  await op({ type: 'persona', quien: 'a', campos: { inicial: 9 } });
  await op({ type: 'recorrido', recorrido: null });
  assert.deepEqual((await leer()).lugares, lugares());
});

test('what is not valid changes nothing', async () => {
  const { op, storage } = await setup();
  const antes = storage.writes;
  const en = (over) => con((x) => Object.assign(x.lugares[3], over));
  const sin = (campo) => con((x) => { delete x.lugares[3][campo]; });
  const malos = [
    undefined, 'x', [], {}, con((x) => { x.otra = 1; }), con((x) => { delete x.zonas; }), con((x) => { x.zonas = []; }), con((x) => { x.categorias = []; }), con((x) => { x.lugares = []; }),
    con((x) => { x.zonas[1].id = 'loma'; }), con((x) => { x.zonas[0].id = 'Con Mayúscula'; }), con((x) => { x.zonas[0].id = '__proto__'; }), con((x) => { delete x.zonas[0].ciudad; }), con((x) => { x.zonas[0].nombre = ' '; }), con((x) => { x.zonas[0].color = 'rojo'; }),
    con((x) => { x.categorias = ['comer', 'comer', 'ropa usada', 'música']; }), con((x) => { x.categorias = Array.from({ length: 13 }, (_, i) => `c${i}`).concat(x.categorias); }), con((x) => { x.categorias[0] = 5; }),
    con((x) => { x.lugares[1].id = 'faro'; }), en({ id: 'Á' }), en({ zona: 'nada' }), en({ categoria: 'nada' }), sin('nombre'), sin('que'), sin('mapa'), sin('dias'), sin('zona'), sin('categoria'),
    en({ mapa: 'http://example.com' }), en({ mapa: 'javascript:alert(1)' }), en({ fuente: 'example.com' }), en({ fuente: 'https://' }),
    en({ dias: '2041-05-01' }), en({ dias: ['2041-05-32'] }), en({ dias: ['2041-05'] }), en({ dias: ['2041-05-01', '2041-05-01'] }),
    en({ que: 'x'.repeat(401) }), en({ nota: 'x'.repeat(701) }), en({ horario: '' }), en({ piso: 2 }), en({ html: '<b>' }), en({ opcional: false }), en({ opcional: 'si' }),
    en({ sinConfirmar: ['nada'] }), en({ sinConfirmar: 'horario' }), en({ sinConfirmar: ['nombre'] }), en({ sinConfirmar: ['opcional'] }), en({ sinConfirmar: ['horario', 'horario'] }),
    con((x) => { x.lugares[0].sinConfirmar = ['horario']; }),
    con((x) => { x.lugares = Array.from({ length: 251 }, (_, i) => lugar(`l${i}`, 'loma', 'comer')); }),
  ];
  for (const [i, x] of malos.entries()) assert.equal((await op({ type: 'lugares', lugares: x })).status, 400, `${i}: ${JSON.stringify(x)?.slice(-300)}`);
  assert.equal(storage.writes, antes);
});

test('a full list with long texts fits in one request', async () => {
  const { op } = await setup();
  const muchos = con((x) => {
    x.lugares = Array.from({ length: 250 }, (_, i) => lugar(`l${i}`, 'loma', 'comer', { japones: '山猫食堂'.repeat(3), direccion: '架空県丘町'.repeat(6), que: 'q'.repeat(200), llegar: 'l'.repeat(400), nota: 'n'.repeat(200), horario: 'h'.repeat(60) }));
  });
  assert.equal((await op({ type: 'lugares', lugares: muchos })).status, 200);
});

test('whoever joined sees them, whoever is on the way does not, and only the owners change them', async () => {
  const { op, leer, entra } = await setup({ ...datos(), lugares: lugares() });
  const { invitacion } = await (await op({ type: 'invitar' })).json();
  const suya = await entra({ invitacion });
  assert.equal('lugares' in (await leer(suya)), false);
  assert.equal((await op({ type: 'unirse', nombre: 'Tres', mono: { pelo: 'miel', ojos: 'simples', lleva: 'bufanda', color: 'verde' }, inicial: 0, porMes: { v: 0, c: 'USD' } }, suya)).status, 200);
  assert.deepEqual((await leer(suya)).lugares, lugares());
  assert.equal((await op({ type: 'lugares', lugares: null }, suya)).status, 403);
  assert.deepEqual((await leer()).lugares, lugares());
  await op({ type: 'lugares', lugares: null });
  assert.equal('lugares' in (await leer(suya)), false);
  assert.equal(vistaDe({ ...datos(), lugares: lugares() }, null).lugares.lugares.length, 4);
});

/* ——— The loading script ——— */

const corre = (...args) => new Promise((resolve) => {
  const hijo = spawn(process.execPath, [fileURLToPath(new URL('../scripts/viaje.mjs', import.meta.url)), ...args], { env: { ...process.env, JAPON_KEY: KEY } });
  let texto = '';
  for (const salida of [hijo.stdout, hijo.stderr]) salida.on('data', (parte) => { texto += parte; });
  hijo.on('close', (codigo) => resolve({ codigo, texto: texto.trim() }));
});

test('the script saves what the file brings, and sends nothing if any of it is wrong', async () => {
  const { api, leer, storage } = await setup();
  const server = createServer(async (req, res) => {
    const response = await api[req.method](new Request(URL_, { method: req.method, headers: req.headers, ...(req.method === 'POST' && { body: req, duplex: 'half' }) }));
    res.writeHead(response.status, Object.fromEntries(response.headers)).end(await response.text());
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  try {
    const address = `http://127.0.0.1:${server.address().port}`;
    const carpeta = await mkdtemp(join(tmpdir(), 'viaje-'));
    const archivo = async (contenido) => {
      const path = join(carpeta, 'viaje.json');
      await writeFile(path, JSON.stringify(contenido));
      return path;
    };
    const recorrido = {
      paradas: [{ id: 'loma', nombre: 'Loma', en: [35, 139], desde: '2041-05-01', hasta: '2041-05-03', noches: 2, resumen: 'Un lugar.', dias: [{ fecha: '2041-05-01', titulo: 'Un día', cosas: [] }] }],
      tramos: [],
    };
    const [ruta, lista] = ['Route: 1 places, 0 trains.', 'Places: 4, in 3 zones and 3 categories.'];
    for (let i = 0; i < 2; i++) assert.deepEqual(await corre(address, await archivo({ recorrido, lugares: lugares() })), { codigo: 0, texto: `${ruta}\n${lista}` });
    assert.deepEqual([(await leer()).recorrido, (await leer()).lugares], [recorrido, lugares()]);
    // only what the file names changes
    assert.deepEqual(await corre(address, await archivo({ recorrido: null })), { codigo: 0, texto: 'Route: taken out.' });
    assert.deepEqual((await leer()).lugares, lugares());
    const antes = storage.writes;
    for (const malo of [{ recorrido, lugares: {} }, { recorrido: {}, lugares: lugares() }, {}, [], { recorrido, lugar: lugares() }]) {
      const { codigo, texto } = await corre(address, await archivo(malo));
      assert.equal(codigo, 1, JSON.stringify(malo).slice(0, 80));
      assert.ok(texto.length > 5);
    }
    assert.equal(storage.writes, antes);
  } finally {
    server.close();
  }
});

/* ——— Finding them ——— */

const ids = (x) => quedan(lugares(), x).map((l) => l.id);

test('the filters add up: where, what, and today', () => {
  assert.deepEqual(ids(), ['faro', 'discos', 'abrigos', 'sopa']);
  assert.deepEqual(ids({ donde: 'loma' }), ['discos', 'abrigos', 'sopa']);
  assert.deepEqual(ids({ donde: 'loma', categoria: 'comer' }), ['sopa']);
  assert.deepEqual(ids({ categoria: 'comer' }), ['faro', 'sopa']);
  assert.deepEqual(ids({ categoria: 'comer', texto: 'cafe' }), ['faro']);
  assert.deepEqual(ids({ donde: 'puerto', categoria: 'música' }), []);
  assert.deepEqual(ids({ donde: HOY, hoy: '2041-05-03' }), ['faro', 'abrigos']);
  assert.deepEqual(ids({ donde: HOY, hoy: '2041-05-02' }), []);
});

test('the search ignores accents and capitals, and reads Japanese', () => {
  const halla = (texto) => lugares().lugares.filter((l) => encuentra(l, lugares().zonas.find((z) => z.id === l.zona), texto)).map((l) => l.id);
  assert.deepEqual(halla('CAFE'), ['faro']);
  assert.deepEqual(halla('nandu'), ['discos']);
  assert.deepEqual(halla('Ñandú'), ['discos']);
  assert.deepEqual(halla('山猫'), ['sopa']);
  assert.deepEqual(halla('  '), ['faro', 'discos', 'abrigos', 'sopa']);
  assert.deepEqual(halla('camperas loma'), ['abrigos'], 'every word, wherever it is');
  assert.deepEqual(halla('musica'), ['discos'], 'the category');
  assert.deepEqual(halla('villa norte'), ['discos', 'abrigos', 'sopa'], 'the city');
  assert.deepEqual(halla('camperas puerto'), []);
  // the marks of kana are not accents: they are another sound
  assert.notEqual(simple('ガ'), simple('カ'));
  assert.equal(simple('ＡＢＣ　カフェ'), simple('abc カフェ'));
});

test('what each filter has to offer', () => {
  const x = lugares();
  assert.deepEqual(categoriasEn(x), ['comer', 'ropa usada', 'música']);
  assert.deepEqual(categoriasEn(x, 'puerto'), ['comer']);
  assert.deepEqual(categoriasEn(x, HOY, '2041-05-01'), ['ropa usada']);
  assert.deepEqual([DONDE_TODO, 'loma', 'vacia', HOY].map((donde) => hayEn(x, donde, '2041-05-01')), [true, true, false, true]);
  assert.equal(hayEn(x, HOY, '2041-05-02'), false);
});

test('today is the day in Japan', () => {
  assert.equal(diaEnJapon(new Date('2041-05-01T14:59:00Z')), '2041-05-01');
  assert.equal(diaEnJapon(new Date('2041-05-01T15:00:00Z')), '2041-05-02');
});

test('days, stations and pieces of Japanese, in words', () => {
  assert.equal(enDias([]), '');
  assert.equal(enDias(['2041-05-01']), 'mié 1 de mayo');
  assert.equal(enDias(['2041-05-01', '2041-05-03']), 'mié 1 y vie 3 de mayo');
  assert.equal(enDias(['2041-05-03', '2041-04-30', '2041-05-01']), 'mar 30 de abril, mié 1 y vie 3 de mayo');
  assert.equal(enEstacion('Loma'), 'estación Loma');
  assert.equal(enEstacion('Estación Loma'), 'Estación Loma');
  assert.equal(enEstacion('parada de tranvía 3'), 'parada de tranvía 3');
  assert.equal(conJapones('el cartel dice 山猫食堂 en <azul>'), 'el cartel dice <span lang="ja">山猫食堂</span> en &#60;azul&#62;');
  assert.equal(conJapones('nada'), 'nada');
});
