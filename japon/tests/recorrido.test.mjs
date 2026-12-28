import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtemp, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { createHandlers } from '../api/_lib/handlers.js';
import { InvalidError, MARCO, parseDatos, parseRecorrido } from '../api/_lib/validate.js';
import { MAPA, acomoda, acota, avanza, conEnlaces, crearRuta, dePaso, diaEnPalabras, encuadre, enLinea, linea, noches, proyecta, rango, suaviza } from '../public/js/recorrido.js';
import { createMemoryStorage } from '../scripts/memoria.mjs';

const KEY = 'una-clave-de-prueba';
const URL_ = 'https://example.com/api/ahorro';

const datos = () => ({
  viaje: { inicio: '2030-01', viaje: '2030-06', limite: '2030-03', modo: 'sep', pasaje: 100, resto: 50, dolar: 10 },
  personas: { a: { nombre: 'Uno', inicial: 5, compras: 0 }, b: { nombre: 'Dos', inicial: 0, compras: 0 } },
  plan: { a: {}, b: {} },
  aportes: {},
});

// an invented trip: a loop that ends where it starts, with a day out from the middle
const cosa = (over = {}) => ({ nombre: 'Un puente', texto: 'Se cruza a pie y es gratis.', ...over });
const dia = (fecha, over = {}) => ({ fecha, titulo: `Día ${fecha}`, cosas: [cosa()], ...over });
const parada = (id, en, desde, hasta, dias, over = {}) => ({ id, nombre: id, en, desde, hasta, noches: 1, resumen: 'Un lugar.', dias: dias.map((d) => dia(d)), ...over });
const viaje = () => ({
  paradas: [
    parada('villa-norte', [35, 139], '2041-04-28', '2041-04-30', ['2041-04-28', '2041-04-29'], { nombre: 'Villa norte' }),
    parada('puerto', [36, 138], '2041-04-30', '2041-05-04', ['2041-04-30', '2041-05-01', '2041-05-03', '2041-05-04']),
    parada('isla', [36.2, 137.5], '2041-05-02', '2041-05-02', ['2041-05-02'], { salida: 'puerto', noches: 0 }),
    parada('valle', [35, 137], '2041-05-04', '2041-05-05', ['2041-05-05']),
    parada('villa-sur', [35, 139], '2041-05-05', '2041-05-06', ['2041-05-05', '2041-05-06'], { nombre: 'Villa sur' }),
  ],
  tramos: [
    { de: 'villa-norte', a: 'puerto', fecha: '2041-04-30', dura: 'una hora', como: 'en tren.', via: [[35, 139], [35.5, 138.6], [36, 138]] },
    { de: 'puerto', a: 'valle', fecha: '2041-05-04', dura: 'dos horas', como: 'en tren.', via: [[36, 138], [35, 137]] },
    { de: 'valle', a: 'villa-sur', fecha: '2041-05-05', dura: 'una hora', como: 'en tren.', via: [[35, 137], [34.8, 138], [35, 139]] },
  ],
});

async function setup(iniciales = datos()) {
  const storage = createMemoryStorage();
  const api = createHandlers({ storage, key: KEY, wait: async () => {}, log: () => {} });
  const post = (body, headers = {}) => api.POST(new Request(URL_, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body) }));
  const cookie = (await post({ type: 'sesion', clave: KEY })).headers.get('set-cookie').split(';')[0];
  const op = (body) => post(body, { cookie });
  const leer = async () => (await (await api.GET(new Request(URL_, { headers: { cookie } }))).json()).datos;
  assert.equal((await op({ type: 'importar', datos: iniciales })).status, 200);
  return { api, op, post, leer, storage };
}

/* ——— The store ——— */

test('the route is optional, replaces the whole, and null takes it out', async () => {
  const { op, post, leer, storage } = await setup();
  assert.equal('recorrido' in (await leer()), false);
  const antes = storage.writes;
  assert.equal((await post({ type: 'recorrido', recorrido: viaje() })).status, 401);
  assert.equal(storage.writes, antes);
  for (let i = 0; i < 2; i++) assert.equal((await op({ type: 'recorrido', recorrido: viaje() })).status, 200);
  assert.deepEqual((await leer()).recorrido, viaje());
  const corto = { paradas: viaje().paradas.slice(0, 1), tramos: [] };
  await op({ type: 'recorrido', recorrido: corto });
  assert.deepEqual((await leer()).recorrido, corto);
  for (let i = 0; i < 2; i++) assert.equal((await op({ type: 'recorrido', recorrido: null })).status, 200);
  assert.deepEqual(await leer(), datos());
});

test('the first load accepts it, and the other operations leave it alone', async () => {
  const con = { ...datos(), recorrido: viaje() };
  assert.deepEqual(parseDatos(con), con);
  assert.throws(() => parseDatos({ ...datos(), recorrido: {} }), InvalidError);
  const { op, leer } = await setup(con);
  await op({ type: 'persona', quien: 'a', campos: { inicial: 9 } });
  await op({ type: 'recordatorio', id: 'a1b2c3d4e5f60718', recordatorio: { texto: 'algo', desde: '2031-04' } });
  assert.deepEqual((await leer()).recorrido, viaje());
});

test('what is not valid changes nothing', async () => {
  const { op, storage } = await setup();
  const antes = storage.writes;
  const con = (cambia) => { const v = viaje(); cambia(v); return v; };
  const foto = { archivo: 'puente1', alt: 'Un puente', autor: 'Alguien', url: 'https://example.com/a', cuando: '2020', licencia: 'CC0' };
  const enCosa = (over) => con((v) => { v.paradas[0].dias[0].cosas[0] = cosa(over); });
  assert.ok(parseRecorrido(enCosa({ foto, dato: 'Abre a las 9.', enlaces: [{ texto: 'gratis', url: 'https://example.com' }, { texto: 'a las 9', url: 'https://example.com' }] })));
  assert.ok(parseRecorrido(enCosa({ foto: { ...foto, licenciaUrl: 'https://example.com/l' } })));
  const malos = [
    undefined, 'x', [], {}, { paradas: [], tramos: [] }, { paradas: viaje().paradas }, con((v) => { v.otra = 1; }),
    con((v) => { v.paradas[0].id = 'Con Mayúscula'; }), con((v) => { v.paradas[0].id = '__proto__'; }), con((v) => { v.paradas[1].id = 'villa-norte'; }),
    con((v) => { v.paradas[0].nombre = ' '; }), con((v) => { delete v.paradas[0].resumen; }), con((v) => { v.paradas[0].color = 'rojo'; }), con((v) => { v.paradas[0].noches = 1.5; }), con((v) => { v.paradas[0].noches = '1'; }),
    con((v) => { v.paradas[0].en = [35]; }), con((v) => { v.paradas[0].en = ['35', 139]; }), con((v) => { v.paradas[0].en = [35, 120]; }), con((v) => { v.paradas[0].en = [null, 139]; }),
    con((v) => { v.paradas[0].desde = '2041-04-31'; }), con((v) => { v.paradas[0].hasta = '2041-04-27'; }), con((v) => { v.paradas[0].desde = '2041-04'; }),
    con((v) => { v.paradas[0].dias[0].fecha = '2041-05-09'; }), con((v) => { v.paradas[0].dias[1].fecha = '2041-04-28'; }), con((v) => { v.paradas[0].dias = []; }), con((v) => { v.paradas[0].dias[0].cosas = {}; }),
    con((v) => { v.paradas[2].salida = 'nada'; }), con((v) => { v.paradas[2].salida = 'isla'; }), con((v) => { v.paradas[4].salida = 'isla'; }),
    con((v) => { v.tramos[0].a = 'nada'; }), con((v) => { v.tramos[0].a = 'villa-norte'; }), con((v) => { v.tramos[0].via = [[35, 139]]; }), con((v) => { v.tramos[0].via[1] = [50, 139]; }), con((v) => { v.tramos[0].fecha = 'ayer'; }), con((v) => { v.tramos[1].de = 'villa-norte'; v.tramos[1].a = 'puerto'; }),
    enCosa({ texto: 'x'.repeat(701) }), enCosa({ html: '<b>' }), enCosa({ enlaces: [{ texto: 'no está', url: 'https://example.com' }] }), enCosa({ enlaces: [{ texto: 'gratis', url: 'http://example.com' }] }),
    enCosa({ enlaces: [{ texto: 'gratis', url: 'javascript:alert(1)' }] }), enCosa({ enlaces: [{ texto: 'gratis', url: 'https://' }] }),
    enCosa({ foto: { ...foto, archivo: '../clave' } }), enCosa({ foto: { ...foto, archivo: 'a.jpg' } }), enCosa({ foto: { ...foto, url: 'data:x' } }), enCosa({ foto: { ...foto, licenciaUrl: 'x' } }), enCosa({ foto: { archivo: 'puente1' } }),
  ];
  for (const [i, recorrido] of malos.entries()) assert.equal((await op({ type: 'recorrido', recorrido })).status, 400, `${i}: ${JSON.stringify(recorrido)?.slice(0, 300)}`);
  assert.equal(storage.writes, antes);
});

/* ——— The loading script ——— */

const corre = (...args) => new Promise((resolve) => {
  const hijo = spawn(process.execPath, [fileURLToPath(new URL('../scripts/recorrido.mjs', import.meta.url)), ...args], { env: { ...process.env, JAPON_KEY: KEY } });
  let texto = '';
  for (const salida of [hijo.stdout, hijo.stderr]) salida.on('data', (parte) => { texto += parte; });
  hijo.on('close', (codigo) => resolve({ codigo, texto: texto.trim() }));
});

test('the script saves the route, twice the same, and checks the file before sending', async () => {
  const { api, leer, storage } = await setup();
  const server = createServer(async (req, res) => {
    const response = await api[req.method](new Request(URL_, { method: req.method, headers: req.headers, ...(req.method === 'POST' && { body: req, duplex: 'half' }) }));
    res.writeHead(response.status, Object.fromEntries(response.headers)).end(await response.text());
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  try {
    const address = `http://127.0.0.1:${server.address().port}`;
    const carpeta = await mkdtemp(join(tmpdir(), 'recorrido-'));
    const [bueno, malo] = [join(carpeta, 'bueno.json'), join(carpeta, 'malo.json')];
    await writeFile(bueno, JSON.stringify({ recorrido: viaje() }));
    await writeFile(malo, JSON.stringify({ recorrido: { paradas: [] } }));
    for (let i = 0; i < 2; i++) assert.deepEqual(await corre(address, bueno), { codigo: 0, texto: 'Saved: 5 places, 3 trains.' });
    assert.deepEqual((await leer()).recorrido, viaje());
    const antes = storage.writes;
    assert.equal((await corre(address, malo)).codigo, 1);
    assert.equal(storage.writes, antes);
  } finally {
    server.close();
  }
});

/* ——— On the map ——— */

const cerca = (a, b, margen = 0.01) => assert.ok(a.every((n, i) => Math.abs(n - b[i]) <= margen), `${a} is not ${b}`);

test('the corners of the image, and Mercator in between', () => {
  cerca(proyecta([MAPA.norte, MAPA.oeste]), [0, 0]);
  cerca(proyecta([MAPA.sur, MAPA.este]), [MAPA.ancho, MAPA.alto]);
  const [x, y] = proyecta([(MAPA.norte + MAPA.sur) / 2, (MAPA.oeste + MAPA.este) / 2]);
  assert.ok(Math.abs(x - MAPA.ancho / 2) < 0.01);
  // degrees grow towards the north, so half of them is below the middle
  assert.ok(y > MAPA.alto / 2 && y < MAPA.alto / 2 + 15);
  assert.deepEqual(MARCO, { oeste: MAPA.oeste, este: MAPA.este, sur: MAPA.sur, norte: MAPA.norte });
});

test('the line goes through every point, and measures itself', () => {
  const puntos = [[0, 0], [100, 0], [100, 100]];
  const curva = suaviza(puntos);
  assert.equal(curva.length, 25);
  for (const p of puntos) assert.ok(curva.some(([x, y]) => x === p[0] && y === p[1]));
  const recta = linea([[0, 0], [30, 0], [30, 40]]);
  assert.equal(recta.largo, 70);
  cerca([enLinea(recta, 50).x, enLinea(recta, 50).y], [30, 20]);
  assert.equal(enLinea(recta, 50).angulo, 90);
  cerca([enLinea(recta, -5).x, enLinea(recta, 500).y], [0, 40]);
});

test('two stays in the same place are one mark, with what their names share', () => {
  const { marcas } = crearRuta(viaje());
  assert.deepEqual(marcas.map((m) => [m.nombre, m.paradas, m.salida]), [['Villa', ['villa-norte', 'villa-sur'], false], ['puerto', ['puerto'], false], ['isla', ['isla'], true], ['valle', ['valle'], false]]);
});

test('the ride goes through the legs in between, in both directions', () => {
  const ruta = crearRuta(viaje());
  const recorre = (de, a) => {
    const camino = ruta.camino(ruta.lugar(de), a);
    return camino.pasos.map((p) => [p.eje, Math.sign(p.a - p.de)]);
  };
  assert.deepEqual(recorre('villa-norte', 'valle'), [['', 1]]);
  assert.deepEqual(recorre('valle', 'villa-norte'), [['', -1]]);
  const ida = ruta.camino(ruta.lugar('villa-norte'), 'valle');
  assert.ok(Math.abs(ida.largo - ruta.tramos[0].linea.largo - ruta.tramos[1].linea.largo) < 0.01);
  // halfway it passes by the stop in between
  const alPuerto = dePaso(ida, ruta.tramos[0].linea.largo / ida.largo);
  cerca(Object.values(ruta.punto(alPuerto)).slice(0, 2), proyecta([36, 138]));
  // a day out goes and comes back by its own line
  assert.deepEqual(recorre('valle', 'isla'), [['', -1], ['isla', 1]]);
  assert.deepEqual(recorre('isla', 'villa-sur'), [['isla', -1], ['', 1]]);
  assert.deepEqual(recorre('isla', 'isla'), []);
  // same place, other stay: nowhere to go
  assert.deepEqual(recorre('villa-norte', 'villa-sur'), []);
});

test('an interrupted ride goes on from where it is', () => {
  const ruta = crearRuta(viaje());
  const enViaje = dePaso(ruta.camino(ruta.lugar('puerto'), 'isla'), 0.5);
  assert.equal(enViaje.eje, 'isla');
  assert.deepEqual(ruta.camino(enViaje, 'isla').pasos.map((p) => Math.sign(p.a - p.de)), [1]);
  assert.deepEqual(ruta.camino(enViaje, 'valle').pasos.map((p) => p.eje), ['isla', '']);
  const { x, y } = ruta.punto(enViaje);
  const inicio = ruta.punto(dePaso(ruta.camino(enViaje, 'valle'), 0));
  cerca([inicio.x, inicio.y], [x, y]);
  const fin = ruta.punto(dePaso(ruta.camino(enViaje, 'valle'), 1));
  cerca([fin.x, fin.y], proyecta([35, 137]));
});

test('a leg that is missing is a straight line, not a hole', () => {
  const v = viaje();
  v.tramos.splice(1, 1);
  const ruta = crearRuta(v);
  assert.equal(ruta.tramos.length, 2);
  const fin = ruta.punto(ruta.lugar('valle'));
  cerca([fin.x, fin.y], proyecta([35, 137]));
});

/* ——— Day by day ——— */

test('the walk is in order of date, with each day out in its place', () => {
  const { dias } = crearRuta(viaje());
  assert.deepEqual(dias.map((d) => `${d.parada} ${d.fecha.slice(5)}`), [
    'villa-norte 04-28', 'villa-norte 04-29', 'puerto 04-30', 'puerto 05-01', 'isla 05-02', 'puerto 05-03', 'puerto 05-04', 'valle 05-05', 'villa-sur 05-05', 'villa-sur 05-06',
  ]);
});

test('previous and next, from a day, from a leg and from the whole trip', () => {
  const ruta = crearRuta(viaje());
  const paso = (estado, n) => { const r = avanza(ruta, estado, n); return r && (r.fecha ? `${r.parada} ${r.fecha.slice(5)}` : 'todo'); };
  assert.equal(paso({}, 1), 'villa-norte 04-28');
  assert.equal(paso({}, -1), null);
  assert.equal(paso({ parada: 'villa-norte', fecha: '2041-04-28' }, -1), 'todo');
  assert.equal(paso({ parada: 'puerto', fecha: '2041-05-01' }, 1), 'isla 05-02');
  assert.equal(paso({ parada: 'isla', fecha: '2041-05-02' }, 1), 'puerto 05-03');
  assert.equal(paso({ parada: 'valle', fecha: '2041-05-05' }, 1), 'villa-sur 05-05');
  assert.equal(paso({ parada: 'villa-sur', fecha: '2041-05-06' }, 1), 'todo');
  assert.equal(paso({ tramo: 0 }, 1), 'puerto 04-30');
  assert.equal(paso({ tramo: 0 }, -1), 'villa-norte 04-29');
});

test('dates and nights, in words', () => {
  assert.equal(rango('2041-04-08', '2041-04-11'), 'del 8 al 11 de abril');
  assert.equal(rango('2041-04-28', '2041-05-02'), 'del 28 de abril al 2 de mayo');
  assert.equal(rango('2041-05-02', '2041-05-02'), '2 de mayo');
  assert.equal(rango('2041-04-28', '2041-05-02', true), 'del 28 de abril al 2 de mayo de 2041');
  assert.equal(rango('2041-12-28', '2042-01-02', true), 'del 28 de diciembre de 2041 al 2 de enero de 2042');
  assert.deepEqual(diaEnPalabras('2041-05-02'), { corto: 'jue', numero: 2, largo: 'jueves 2 de mayo', medio: 'jueves 2' });
  assert.deepEqual([0, 1, 3].map(noches), ['en el día', '1\u00a0noche', '3\u00a0noches']);
});

test('a piece of the text becomes its link, and all of it stays text', () => {
  const enlaces = [{ texto: 'a & b', url: 'https://example.com/?x=1&y="2"' }, { texto: 'otro', url: 'https://example.com' }];
  assert.equal(
    conEnlaces('<i>va a & b', enlaces),
    '&#60;i&#62;va <a href="https://example.com/?x=1&#38;y=&#34;2&#34;" target="_blank" rel="noopener noreferrer">a &#38; b</a>',
  );
  assert.equal(conEnlaces('nada', undefined), 'nada');
});

/* ——— The camera and the names ——— */

test('the camera never leaves the image', () => {
  const marco = { ancho: 390, alto: 300 };
  const todo = acota({ x: -500, y: 9999, z: 0.2 }, marco);
  assert.equal(todo.z, 1);
  const k = Math.max(marco.ancho / MAPA.ancho, marco.alto / MAPA.alto);
  assert.ok(todo.x - marco.ancho / 2 / k >= -0.01 && todo.y + marco.alto / 2 / k <= MAPA.alto + 0.01);
  assert.equal(acota({ x: 1200, y: 800, z: 99 }, marco).z, MAPA.zoom);
  const cam = encuadre([[1000, 700], [1200, 800]], marco, 40);
  cerca([cam.x, cam.y], [1100, 750]);
  assert.ok(cam.z > 1 && cam.z <= MAPA.zoom);
  assert.ok(200 * k * cam.z <= marco.ancho - 80 + 0.01);
});

test('names never overlap nor get cut, and the first ones win', () => {
  const marco = { ancho: 300, alto: 200 };
  const nombre = (id, x, y, over = {}) => ({ id, x, y, ancho: 80, alto: 26, ...over });
  const lista = [nombre('a', 20, 100), nombre('b', 60, 100), nombre('c', 290, 10), nombre('d', 150, 190), nombre('fuera', -40, 50)];
  const obstaculo = { x: 200, y: 150, ancho: 100, alto: 50 };
  const puestos = acomoda(lista, marco, [obstaculo]);
  assert.equal(puestos.fuera, undefined);
  const cajas = Object.entries(puestos).map(([id, p]) => { const n = lista.find((x) => x.id === id); return { x: n.x + p.dx, y: n.y + p.dy, ancho: n.ancho, alto: n.alto }; });
  assert.equal(cajas.length, 4);
  const pisa = (a, b) => a.x < b.x + b.ancho && b.x < a.x + a.ancho && a.y < b.y + b.alto && b.y < a.y + a.alto;
  for (const [i, a] of cajas.entries()) {
    assert.ok(a.x >= 0 && a.y >= 0 && a.x + a.ancho <= marco.ancho && a.y + a.alto <= marco.alto);
    assert.ok(!pisa(a, obstaculo));
    for (const b of cajas.slice(i + 1)) assert.ok(!pisa(a, b));
  }
  // no room for two: the first one stays
  const justo = acomoda([nombre('a', 45, 20), nombre('b', 50, 22)], { ancho: 100, alto: 65 });
  assert.ok(justo.a && !justo.b);
});
