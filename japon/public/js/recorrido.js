// The trip without the page: where things fall on the map, how to go from one place to another,
// the walk day by day and how dates are said. No drawing here, all tested.
import { nombreMes, seguro } from './formato.js';

/* ——— Projection: the image is Web Mercator, cut at these degrees ——— */

export const MAPA = { ancho: 2400, alto: 1631, oeste: 134.95, este: 140.75, sur: 34.15, norte: 37.35, zoom: 5 };
const mercator = (lat) => Math.asinh(Math.tan((lat * Math.PI) / 180));
const [ARRIBA, ABAJO] = [mercator(MAPA.norte), mercator(MAPA.sur)];
/** From degrees to pixels of the image. */
export const proyecta = ([lat, lon]) => [
  ((lon - MAPA.oeste) / (MAPA.este - MAPA.oeste)) * MAPA.ancho,
  ((ARRIBA - mercator(lat)) / (ARRIBA - ABAJO)) * MAPA.alto,
];

/* ——— Lines ——— */

const PASOS = 12;
/** Catmull-Rom through every point. */
export function suaviza(puntos) {
  const p = [puntos[0], ...puntos, puntos.at(-1)];
  const curva = [];
  for (let i = 1; i < p.length - 2; i++) {
    for (let j = 0; j < PASOS; j++) {
      const t = j / PASOS;
      curva.push([0, 1].map((e) => 0.5 * (2 * p[i][e] + (p[i + 1][e] - p[i - 1][e]) * t
        + (2 * p[i - 1][e] - 5 * p[i][e] + 4 * p[i + 1][e] - p[i + 2][e]) * t ** 2
        + (3 * p[i][e] - p[i - 1][e] - 3 * p[i + 1][e] + p[i + 2][e]) * t ** 3)));
    }
  }
  return [...curva, puntos.at(-1)];
}

/** A line that knows how far each of its points is from the start. */
export function linea(puntos) {
  const hasta = [0];
  for (let i = 1; i < puntos.length; i++) hasta.push(hasta[i - 1] + Math.hypot(puntos[i][0] - puntos[i - 1][0], puntos[i][1] - puntos[i - 1][1]));
  return { puntos, hasta, largo: hasta.at(-1) };
}
export function enLinea({ puntos, hasta, largo }, s) {
  const d = Math.min(largo, Math.max(0, s));
  let i = 1;
  while (i < puntos.length - 1 && hasta[i] < d) i++;
  const [a, b] = [puntos[i - 1], puntos[i]];
  const t = (d - hasta[i - 1]) / (hasta[i] - hasta[i - 1] || 1);
  return { x: a[0] + (b[0] - a[0]) * t, y: a[1] + (b[1] - a[1]) * t, angulo: (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI };
}

/* ——— The route ——— */

/** What the names of two stays in the same place share: "villa norte" and "villa sur" are "villa". */
function nombreComun(nombres) {
  const palabras = nombres.map((nombre) => nombre.split(' '));
  const n = palabras[0].findIndex((palabra, i) => palabras.some((otras) => otras[i] !== palabra));
  if (n === 0) return nombres.join(' y ');
  return palabras[0].slice(0, n < 0 ? undefined : n).join(' ');
}

const antes = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

/**
 * The whole trip is one line, with a branch for each day out. A position is { eje, s }:
 * `eje` is '' on the main line or the id of the branch, and `s` how far along.
 */
export function crearRuta({ paradas: crudas, tramos: crudos }) {
  const paradas = [...crudas].sort((a, b) => antes(a.desde, b.desde) || antes(a.hasta, b.hasta));
  const porId = new Map(paradas.map((p) => [p.id, p]));
  const estadias = paradas.filter((p) => !p.salida);
  const baseDe = (id) => porId.get(id).salida ?? id;

  const puntos = [proyecta(estadias[0].en)];
  const en = { [estadias[0].id]: 0 };
  const tramos = [];
  let largo = 0;
  for (let i = 1; i < estadias.length; i++) {
    const [de, a] = [estadias[i - 1], estadias[i]];
    const tramo = crudos.find((t) => t.de === de.id && t.a === a.id);
    const pedazo = linea(suaviza([proyecta(de.en), ...(tramo?.via.slice(1, -1).map(proyecta) ?? []), proyecta(a.en)]));
    if (tramo) tramos.push({ ...tramo, desde: largo, hasta: largo + pedazo.largo, linea: pedazo });
    puntos.push(...pedazo.puntos.slice(1));
    largo += pedazo.largo;
    en[a.id] = largo;
  }
  const eje = linea(puntos);
  const ramas = Object.fromEntries(paradas.filter((p) => p.salida).map((p) => [p.id, linea([proyecta(porId.get(p.salida).en), proyecta(p.en)])]));

  const lugar = (id) => (ramas[id] ? { eje: id, s: ramas[id].largo } : { eje: '', s: en[id] });
  const punto = ({ eje: cual, s }) => enLinea(cual ? ramas[cual] : eje, s);
  const enBase = (lugar) => (lugar.eje ? { eje: '', s: en[baseDe(lugar.eje)] } : lugar);

  function camino(desde, id) {
    const fin = lugar(id);
    const pasos = [];
    const suma = (cual, de, a) => Math.abs(a - de) > 0.01 && pasos.push({ eje: cual, de, a });
    if (desde.eje && desde.eje === fin.eje) suma(fin.eje, desde.s, fin.s);
    else {
      if (desde.eje) suma(desde.eje, desde.s, 0);
      const [a, b] = [enBase(desde), enBase(fin)];
      const [p, q] = [punto(a), punto(b)];
      // another stay in the same place: they are there already
      if (Math.hypot(p.x - q.x, p.y - q.y) > 1) suma('', a.s, b.s);
      if (fin.eje) suma(fin.eje, 0, fin.s);
    }
    return { pasos, fin, largo: pasos.reduce((total, x) => total + Math.abs(x.a - x.de), 0) };
  }

  const marcas = [];
  for (const p of paradas) {
    const [x, y] = proyecta(p.en);
    const otra = marcas.find((m) => Math.hypot(m.x - x, m.y - y) < 1);
    if (otra) otra.paradas.push(p.id);
    else marcas.push({ id: p.id, x, y, paradas: [p.id], salida: Boolean(p.salida) });
  }
  for (const m of marcas) m.nombre = nombreComun(m.paradas.map((id) => porId.get(id).nombre));

  const dias = paradas.flatMap((p) => p.dias.map((d) => ({ parada: p.id, fecha: d.fecha })))
    .sort((a, b) => antes(a.fecha, b.fecha));
  return { paradas, estadias, porId, baseDe, tramos, eje, ramas, marcas, dias, lugar, punto, camino };
}

/** Where a ride is when `parte` (0 to 1) of it is done. */
export function dePaso({ pasos, fin, largo }, parte) {
  let queda = parte * largo;
  for (const { eje, de, a } of parte < 1 ? pasos : []) {
    const mide = Math.abs(a - de);
    if (queda <= mide) return { eje, s: de + Math.sign(a - de) * queda };
    queda -= mide;
  }
  return fin;
}

/** One day before or after. The whole trip, {}, is at both ends; null when there is nothing on that side. */
export function avanza({ dias, tramos }, { parada, fecha, tramo }, n) {
  if (tramo !== undefined) {
    const { de, a } = tramos[tramo];
    return n > 0 ? dias.find((d) => d.parada === a) : dias.findLast((d) => d.parada === de);
  }
  if (!parada) return n > 0 ? dias[0] : null;
  return dias[dias.findIndex((d) => d.parada === parada && d.fecha === fecha) + n] ?? {};
}

/* ——— In words ——— */

const SEMANA = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const conMes = (dia) => `${Number(dia.slice(8))} de ${nombreMes(dia.slice(0, 7))}`;
const conAnio = (dia) => `${conMes(dia)} de ${dia.slice(0, 4)}`;

export function rango(desde, hasta, anio = false) {
  const fin = anio ? conAnio(hasta) : conMes(hasta);
  if (desde === hasta) return fin;
  const inicio = desde.slice(0, 7) === hasta.slice(0, 7) ? Number(desde.slice(8)) : anio && desde.slice(0, 4) !== hasta.slice(0, 4) ? conAnio(desde) : conMes(desde);
  return `del ${inicio} al ${fin}`;
}
export function diaEnPalabras(fecha) {
  const semana = SEMANA[new Date(`${fecha}T00:00:00Z`).getUTCDay()];
  const numero = Number(fecha.slice(8));
  return { corto: semana.slice(0, 3), numero, largo: `${semana} ${conMes(fecha)}`, medio: `${semana} ${numero}` };
}
export const noches = (n) => (n ? `${n}\u00a0${n === 1 ? 'noche' : 'noches'}` : 'en el día');

/** The text, with the pieces that are links turned into them. The ones of another text are left out. */
export function conEnlaces(texto, enlaces = []) {
  const partes = enlaces.map((e) => ({ ...e, i: texto.indexOf(e.texto) })).filter((e) => e.i >= 0).sort((a, b) => a.i - b.i);
  let html = '';
  let desde = 0;
  for (const { i, texto: pieza, url } of partes) {
    if (i < desde) continue;
    html += `${seguro(texto.slice(desde, i))}<a href="${seguro(url)}" target="_blank" rel="noopener noreferrer">${seguro(pieza)}</a>`;
    desde = i + pieza.length;
  }
  return html + seguro(texto.slice(desde));
}

/* ——— The camera: { x, y } of the image at the centre, and z, 1 when the image covers the frame ——— */

const entre = (n, min, max) => Math.min(max, Math.max(min, n));
export const escalaBase = ({ ancho, alto }) => Math.max(ancho / MAPA.ancho, alto / MAPA.alto);

export function acota({ x, y, z }, marco) {
  const zoom = entre(z, 1, MAPA.zoom);
  const k = escalaBase(marco) * zoom;
  const [mx, my] = [marco.ancho / 2 / k, marco.alto / 2 / k];
  return { x: entre(x, mx, Math.max(mx, MAPA.ancho - mx)), y: entre(y, my, Math.max(my, MAPA.alto - my)), z: zoom };
}

/** The camera that shows all those points with a margin around, in pixels of the screen. */
export function encuadre(puntos, marco, margen, zoom = MAPA.zoom) {
  const [xs, ys] = [0, 1].map((e) => puntos.map((p) => p[e]));
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const k = Math.min((marco.ancho - 2 * margen) / (x1 - x0 || 1), (marco.alto - 2 * margen) / (y1 - y0 || 1));
  return acota({ x: (x0 + x1) / 2, y: (y0 + y1) / 2, z: Math.min(zoom, k / escalaBase(marco)) }, marco);
}

/* ——— Names around their marks ——— */

const pisa = (a, b) => a.x < b.x + b.ancho && b.x < a.x + a.ancho && a.y < b.y + b.alto && b.y < a.y + a.alto;
const BORDE = 6;
const PUNTO = 8;

/**
 * Finds a place for each name next to its mark: inside the frame, over nothing else, off the route if it can.
 * The first ones choose first, and one that does not fit is left out. `previo` is the side it had, to keep it.
 */
export function acomoda(nombres, marco, obstaculos = [], ruta = []) {
  const puestos = {};
  const cajas = [...obstaculos];
  const visibles = nombres.filter((n) => n.x >= 0 && n.y >= 0 && n.x <= marco.ancho && n.y <= marco.alto);
  for (const n of visibles) {
    const { ancho, alto, radio = 12 } = n;
    // above and below it slides sideways to stay in the frame
    const corrido = entre(-ancho / 2, BORDE - n.x, marco.ancho - BORDE - ancho - n.x);
    const lados = {
      derecha: [radio, -alto / 2], izquierda: [-radio - ancho, -alto / 2], abajo: [corrido, radio], arriba: [corrido, -radio - alto],
      abajoDerecha: [radio * 0.6, radio * 0.6], abajoIzquierda: [-radio * 0.6 - ancho, radio * 0.6],
      arribaDerecha: [radio * 0.6, -radio * 0.6 - alto], arribaIzquierda: [-radio * 0.6 - ancho, -radio * 0.6 - alto],
    };
    let mejor = null;
    for (const [i, [lado, [dx, dy]]] of Object.entries(lados).entries()) {
      const caja = { x: n.x + dx, y: n.y + dy, ancho, alto };
      if (caja.x < BORDE - 0.01 || caja.y < BORDE - 0.01 || caja.x + ancho > marco.ancho - BORDE + 0.01 || caja.y + alto > marco.alto - BORDE + 0.01) continue;
      if (cajas.some((otra) => pisa(caja, otra))) continue;
      if (visibles.some((m) => m !== n && !m.suelto && pisa(caja, { x: m.x - PUNTO, y: m.y - PUNTO, ancho: 2 * PUNTO, alto: 2 * PUNTO }))) continue;
      const tapa = ruta.filter(([x, y]) => pisa(caja, { x, y, ancho: 0.01, alto: 0.01 })).length;
      const costo = tapa + i * 0.2 - (lado === n.previo ? 2 : 0);
      if (!mejor || costo < mejor.costo) mejor = { costo, lado, dx, dy, caja };
    }
    if (!mejor) continue;
    cajas.push(mejor.caja);
    puestos[n.id] = { dx: mejor.dx, dy: mejor.dy, lado: mejor.lado };
  }
  return puestos;
}
