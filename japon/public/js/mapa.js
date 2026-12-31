// The map of the trip and the detail of each place. What is pure lives in recorrido.js.
import { seguro } from './formato.js';
import { MAPA, acomoda, acota, avanza, conEnlaces, crearRuta, dePaso, diaEnPalabras, encuadre, enLinea, escalaBase, noches, proyecta, rango } from './recorrido.js';

const VUELO = 900;
const VIAJE = [1200, 2000];            // the ride of the monkeys, from the shortest to the longest
const CERCA = 1.6;                     // from this zoom on, names bring their nights
const MONOS = { ancho: 58, alto: 36, sube: 50 };
const FUJI = proyecta([35.361, 138.727]);

const suave = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
const mezcla = (a, b, t) => a + (b - a) * t;
const FLECHA = '<svg class="ruta-punta" viewBox="0 0 12 12" aria-hidden="true"><path d="M4 1.500L8.500 6L4 10.500"/></svg>';

/** `pone` puts markup in place and `cara` draws the head of one of them; both come from the page. */
export function crearMapa({ pone, cara, quieto }) {
  const $ = (id) => document.getElementById(id);
  const seccion = $('ruta');
  const mapa = $('mapa');
  const relieve = $('mapa-relieve');
  const monos = $('mapa-monos');
  const dosColumnas = matchMedia('(min-width: 1000px)');

  let firma = '';
  let ruta = null;
  let estado = {};                     // { parada, fecha }, { tramo } or {}, the whole trip
  let marco = { ancho: 0, alto: 0 };
  let cam = { x: MAPA.ancho / 2, y: MAPA.alto / 2, z: 1 };
  let donde = null;                    // the monkeys, as a position of the route
  let vuelo = null;
  let nombres = [];                    // what can have a name on the map: its element, its place and its sizes
  let lados = {};
  let flechas = [];

  /* ——— Drawing ——— */

  const enPantalla = ([x, y], c = cam) => {
    const k = escalaBase(marco) * c.z;
    return [(x - c.x) * k + marco.ancho / 2, (y - c.y) * k + marco.alto / 2];
  };
  const cajaMonos = (lugar, c) => {
    const { x, y } = ruta.punto(lugar);
    const [px, py] = enPantalla([x, y], c);
    if (px < 0 || py < 0 || px > marco.ancho || py > marco.alto) return null;
    // near an edge the pin leans in, so no face is cut
    const dentro = (n, max) => Math.min(max, Math.max(0, n));
    return {
      x: 4 + dentro(px - MONOS.ancho / 2 - 4, marco.ancho - MONOS.ancho - 8),
      y: 4 + dentro(py - MONOS.sube - 4, marco.alto - MONOS.alto - 8),
      ancho: MONOS.ancho, alto: MONOS.alto + 6, px,
    };
  };

  function dibuja() {
    const k = escalaBase(marco) * cam.z;
    const [x, y] = enPantalla([0, 0]);
    relieve.style.transform = `translate(${x}px, ${y}px) scale(${k})`;
    $('mapa-camara').setAttribute('transform', `translate(${x} ${y}) scale(${k})`);
    for (const { el, x: fx, y: fy, angulo } of flechas) el.setAttribute('transform', `translate(${fx} ${fy}) rotate(${angulo}) scale(${1 / k})`);
    for (const n of nombres) {
      const [px, py] = enPantalla([n.x, n.y]);
      n.el.style.transform = `translate(${px}px, ${py}px)`;
      // out of the frame it cannot take the focus either: the index has every place
      n.el.classList.toggle('lejos', px < -10 || py < -10 || px > marco.ancho + 10 || py > marco.alto + 10);
    }
    const caja = cajaMonos(donde);
    monos.classList.toggle('fuera', !caja);
    if (caja) {
      monos.style.transform = `translate(${caja.x}px, ${caja.y}px)`;
      monos.style.setProperty('--cola', `${Math.min(MONOS.ancho - 14, Math.max(14, caja.px - caja.x))}px`);
    }
  }

  /** Finds the place of each name for that camera. In a flight it is the one of the end, so they do not dance. */
  function nombra(c = cam, lugar = donde) {
    const cerca = c.z >= CERCA;
    mapa.classList.toggle('cerca', cerca);
    mapa.classList.toggle('con-todo', Boolean(estado.parada) || estado.tramo !== undefined || c.z > 1.02);
    $('mapa-menos').setAttribute('aria-disabled', c.z <= 1.001);
    $('mapa-mas').setAttribute('aria-disabled', c.z >= MAPA.zoom - 0.001);
    const controles = $('mapa-controles');
    const elegida = marcaDe(estado.parada)?.id;
    const orden = (n) => (n.id === elegida || n.id === 'dura' ? 0 : n.id === 'fuji' ? 3 : n.salida ? 2 : 1);
    const obstaculos = [{ x: controles.offsetLeft - 4, y: controles.offsetTop - 4, ancho: controles.offsetWidth + 8, alto: controles.offsetHeight + 8 }];
    const caja = cajaMonos(lugar, c);
    if (caja) obstaculos.push(caja);
    const trazo = [ruta.eje, ...Object.values(ruta.ramas)].flatMap((l) => l.puntos.map((p) => enPantalla(p, c)));
    if (estado.tramo !== undefined) {
      // how long the train takes goes by its middle, or as close to it as there is room
      const dura = nombres.find((n) => n.id === 'dura');
      const { linea } = ruta.tramos[estado.tramo];
      for (const parte of [0.5, 0.42, 0.58, 0.34, 0.66, 0.26, 0.74]) {
        Object.assign(dura, enLinea(linea, linea.largo * parte));
        const [x, y] = enPantalla([dura.x, dura.y], c);
        if (acomoda([{ id: 'dura', x, y, ...dura.chico }], marco, obstaculos, trazo).dura) break;
      }
    }
    const lista = nombres.filter((n) => n.id !== 'dura' || estado.tramo !== undefined).sort((a, b) => orden(a) - orden(b)).map((n) => {
      const [x, y] = enPantalla([n.x, n.y], c);
      return { id: n.id, x, y, ...(cerca ? n.grande : n.chico), suelto: n.id === 'dura', previo: lados[n.id]?.lado };
    }).filter((n) => n.id !== 'fuji' || Math.min(n.x, n.y, marco.ancho - n.x, marco.alto - n.y) > 14);
    lados = acomoda(lista, marco, obstaculos, trazo);
    for (const n of nombres) {
      const lado = lados[n.id];
      const aparece = lado && n.el.classList.contains('sin-nombre');
      if (aparece) n.nombre.style.transition = 'none';     // it shows up in its place, and only slides once it is on screen
      if (lado) n.nombre.style.transform = `translate(${lado.dx}px, ${lado.dy}px)`;
      if (aparece) {
        n.nombre.getBoundingClientRect();
        n.nombre.style.transition = '';
      }
      n.el.classList.toggle('sin-nombre', !lado);
    }
  }

  /** The sizes of every name, plain and with its nights. */
  function mide() {
    const mideCon = (cerca) => {
      mapa.classList.toggle('cerca', cerca);
      return nombres.map((n) => ({ ancho: n.nombre.offsetWidth, alto: n.nombre.offsetHeight }));
    };
    const [chicos, grandes] = [mideCon(false), mideCon(true)];
    for (const [i, n] of nombres.entries()) Object.assign(n, { chico: chicos[i], grande: grandes[i] });
  }

  const marcaDe = (id) => ruta.marcas.find((m) => m.paradas.includes(id));
  const cuantas = (m) => {
    const ns = m.paradas.map((id) => ruta.porId.get(id).noches);
    return ns.length > 1 ? `${ns.slice(0, -1).join(', ')} y ${noches(ns.at(-1))}` : noches(ns[0]);
  };

  function construye() {
    const d = (puntos) => `M${puntos.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L')}`;
    const { tramos, ramas, marcas } = ruta;
    // one arrow for each train, and two more near its ends that only show up close
    flechas = tramos.flatMap((t, tramo) => [0.55, 0.14, 0.87].map((parte, i) => ({ tramo, cerca: i > 0, ...enLinea(t.linea, t.linea.largo * parte) })));
    pone($('mapa-camara'), `
${Object.values(ramas).map((r) => `<path class="ruta-borde fino" d="${d(r.puntos)}"/>`).join('')}
${tramos.map((t, i) => `<path class="ruta-borde" data-linea="${i}" d="${d(t.linea.puntos)}"/>`).join('')}
${Object.values(ramas).map((r) => `<path class="ruta-rama" d="${d(r.puntos)}"/>`).join('')}
${tramos.map((t, i) => `<path class="ruta-linea" data-linea="${i}" d="${d(t.linea.puntos)}"/>`).join('')}
${flechas.map(({ tramo, cerca }) => `<path class="ruta-flecha${cerca ? ' de-cerca' : ''}" data-linea="${tramo}" d="M-7-7.500L8 0L-7 7.500L-3.500 0Z"/>`).join('')}
${tramos.map((t, i) => `<path class="ruta-toque" data-tramo="${i}" d="${d(t.linea.puntos)}"/>`).join('')}`);
    for (const [i, el] of $('mapa-camara').querySelectorAll('.ruta-flecha').entries()) flechas[i].el = el;

    pone($('mapa-marcas'), `
<div class="mapa-marca mapa-fuji sin-nombre" data-nombre="fuji" aria-hidden="true"><svg viewBox="0 0 20 14"><path d="M1 13L8 2H12L19 13Z"/></svg><span>monte fuji</span></div>
<div class="mapa-marca mapa-dura sin-nombre" data-nombre="dura" aria-hidden="true"><span></span></div>
${marcas.map((m) => `<button type="button" class="mapa-marca sin-nombre${m.salida ? ' de-paso' : ''}" id="marca-${m.id}" data-nombre="${m.id}" data-marca="${m.id}" aria-label="${seguro(m.nombre)}, ${cuantas(m)}"><span>${seguro(m.nombre)}<small>${cuantas(m)}</small></span></button>`).join('')}`);
    const lugares = { fuji: { x: FUJI[0], y: FUJI[1] }, dura: { x: 0, y: 0 }, ...Object.fromEntries(marcas.map((m) => [m.id, m])) };
    nombres = [...$('mapa-marcas').children].map((el) => {
      const id = el.dataset.nombre;
      const { x, y, salida = false } = lugares[id];
      return { id, el, nombre: el.querySelector('span'), x, y, salida };
    });
    lados = {};
  }

  /* ——— Moving ——— */

  function para() {
    if (vuelo) cancelAnimationFrame(vuelo.cuadro);
    vuelo = null;
    monos.classList.remove('viajando');
  }

  /** Flies the camera there and, if there is a `camino`, takes the monkeys along it. It starts from wherever both are. */
  function vuela(hasta, camino = null) {
    para();
    const llega = () => {
      if (hasta) cam = hasta;
      if (camino) donde = camino.fin;
    };
    nombra(hasta ?? cam, camino?.fin);
    if (quieto.matches || document.hidden || !marco.ancho) {
      const seMueve = camino?.pasos.length;
      llega();
      dibuja();
      if (seMueve && !document.hidden) monos.animate([{ opacity: 0 }, { opacity: 1 }], 200);
      return;
    }
    if (!camino?.pasos.length) camino = camino && (donde = camino.fin, null);
    const este = { desde: { ...cam }, conCamara: Boolean(hasta), zoom: hasta?.z };
    const dura = camino ? mezcla(...VIAJE, Math.min(1, camino.largo / 1800)) : VUELO;
    const [p0, p1] = camino ? [ruta.punto(donde), ruta.punto(camino.fin)] : [];
    let baja = 0;
    if (camino && hasta) {
      // on a long ride it steps back halfway, enough to see where they are going
      const pasa = Array.from({ length: 24 }, (_, i) => ruta.punto(dePaso(camino, i / 23))).map((p) => [p.x, p.y]);
      const medio = Math.min(encuadre(pasa, marco, 40).z * 1.25, cam.z, hasta.z);
      baja = Math.max(0, (Math.log(cam.z) + Math.log(hasta.z)) / 2 - Math.log(medio));
      monos.classList.add('viajando');
    }
    const inicio = performance.now();
    const paso = (ahora) => {
      const t = Math.min(1, Math.max(0, (ahora - inicio) / dura));
      const e = suave(t);
      const { desde } = este;
      if (camino) donde = dePaso(camino, e);
      if (este.conCamara) {
        const z = Math.exp(mezcla(Math.log(desde.z), Math.log(hasta.z), e) - baja * Math.sin(Math.PI * e));
        const p = camino ? ruta.punto(donde) : null;
        const sigue = (eje) => (p ? p[eje] + (desde[eje] - p0[eje]) * (1 - e) + (hasta[eje] - p1[eje]) * e : mezcla(desde[eje], hasta[eje], e));
        cam = acota({ x: sigue('x'), y: sigue('y'), z }, marco);
      }
      dibuja();
      if (t < 1) este.cuadro = requestAnimationFrame(paso);
      else {
        // a hand on the map took the camera: only the monkeys arrive
        if (este.conCamara) cam = hasta ?? cam;
        if (camino) donde = camino.fin;
        para();
        dibuja();
        nombra();
      }
    };
    vuelo = este;
    este.cuadro = requestAnimationFrame(paso);
  }

  /** The camera of what is chosen. */
  function vista({ parada, tramo }) {
    const angosto = marco.ancho < 560;
    if (tramo !== undefined) return encuadre(ruta.tramos[tramo].linea.puntos, marco, angosto ? 46 : 80);
    if (!parada) return encuadre(ruta.marcas.map((m) => [m.x, m.y]), marco, 0, 1);
    const p = ruta.porId.get(parada);
    if (p.salida) return encuadre([p, ruta.porId.get(p.salida)].map((x) => proyecta(x.en)), marco, angosto ? 80 : 130, 3.4);
    const [x, y] = proyecta(p.en);
    return acota({ x, y, z: angosto ? 2.5 : 2.2 }, marco);
  }

  /** Zooms around a point of the frame. */
  const alrededor = (z, px = marco.ancho / 2, py = marco.alto / 2, c = cam) => {
    const nuevo = Math.min(MAPA.zoom, Math.max(1, z));
    const [antes, k] = [escalaBase(marco) * c.z, escalaBase(marco) * nuevo];
    const [dx, dy] = [px - marco.ancho / 2, py - marco.alto / 2];
    return acota({ x: c.x + dx / antes - dx / k, y: c.y + dy / antes - dy / k, z: nuevo }, marco);
  };
  function aMano(nueva) {
    if (vuelo) vuelo.conCamara = false;
    cam = nueva;
    pideDetalle();
    dibuja();
    nombra();
  }
  /** Zoomed in, the big image is worth its weight. */
  const pideDetalle = () => { if (relieve.sizes !== '2400px') relieve.sizes = '2400px'; };

  /* ——— Hands: one finger down scrolls the page, sideways moves the map; two move and zoom it ——— */

  const dedos = new Map();
  let movio = false;
  let toque = null;                    // the last tap, to know a double one
  const medida = () => {
    const [a, b = a] = [...dedos.values()];
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, abre: Math.hypot(a.x - b.x, a.y - b.y) };
  };
  const enMarco = (event) => {
    const caja = mapa.getBoundingClientRect();
    return { x: event.clientX - caja.left, y: event.clientY - caja.top };
  };
  mapa.addEventListener('pointerdown', (event) => {
    if (!dedos.size) movio = false;
    if (event.button || event.target.closest('#mapa-controles')) return;
    dedos.set(event.pointerId, { ...enMarco(event), inicio: enMarco(event) });
  });
  mapa.addEventListener('pointermove', (event) => {
    const dedo = dedos.get(event.pointerId);
    if (!dedo) return;
    const ahora = enMarco(event);
    if (!movio && dedos.size < 2 && Math.hypot(ahora.x - dedo.inicio.x, ahora.y - dedo.inicio.y) < 6) return;
    if (!movio) {
      movio = true;
      mapa.classList.add('en-mano');
      if (event.pointerType === 'mouse') mapa.setPointerCapture(event.pointerId);
    }
    const antes = medida();
    Object.assign(dedo, ahora);
    const nueva = medida();
    const k = escalaBase(marco) * cam.z;
    const corrida = acota({ ...cam, x: cam.x - (nueva.x - antes.x) / k, y: cam.y - (nueva.y - antes.y) / k }, marco);
    aMano(antes.abre > 10 && nueva.abre > 10 ? alrededor(cam.z * (nueva.abre / antes.abre), nueva.x, nueva.y, corrida) : corrida);
  });
  const suelta = (event) => {
    if (!dedos.delete(event.pointerId)) return;
    if (dedos.size) return;
    mapa.classList.remove('en-mano');
    if (event.type !== 'pointerup' || movio || event.target.closest('[data-marca], [data-tramo]')) return;
    const punto = enMarco(event);
    const doble = toque && event.timeStamp - toque.cuando < 320 && Math.hypot(punto.x - toque.x, punto.y - toque.y) < 30;
    toque = doble ? null : { ...punto, cuando: event.timeStamp };
    if (doble) {
      pideDetalle();
      vuela(alrededor(cam.z * 1.9, punto.x, punto.y));
    }
  };
  for (const tipo of ['pointerup', 'pointercancel']) mapa.addEventListener(tipo, suelta);
  // with two fingers on it, neither the page nor Safari's own zoom should answer
  for (const tipo of ['touchstart', 'touchmove']) mapa.addEventListener(tipo, (event) => event.touches.length > 1 && event.cancelable && event.preventDefault(), { passive: false });
  let gesto = 1;
  for (const tipo of ['gesturestart', 'gesturechange', 'gestureend']) {
    mapa.addEventListener(tipo, (event) => {
      event.preventDefault();
      // no fingers on the screen: it is the trackpad of a Mac
      if (tipo === 'gesturechange' && !dedos.size) aMano(alrededor(cam.z * (event.scale / gesto), enMarco(event).x, enMarco(event).y));
      gesto = event.scale;
    }, { passive: false });
  }
  mapa.addEventListener('wheel', (event) => {
    if (!event.ctrlKey && !event.metaKey) return;
    event.preventDefault();
    const { x, y } = enMarco(event);
    aMano(alrededor(cam.z * Math.exp(-Math.max(-40, Math.min(40, event.deltaY)) * 0.01), x, y));
  }, { passive: false });
  // the end of a drag is not a click; one from the keyboard has no detail, and always is
  mapa.addEventListener('click', (event) => {
    if (!movio || !event.detail) return;
    movio = false;
    event.stopPropagation();
  }, true);

  mapa.onclick = (event) => {
    const { marca, tramo } = event.target.dataset.tramo ? event.target.dataset : event.target.closest('[data-marca]')?.dataset ?? {};
    if (tramo) return elige({ tramo: Number(tramo) });
    if (marca) return elige({ parada: enMarca(ruta.marcas.find((m) => m.id === marca)) }, { vuela: true });
    const control = event.target.closest('button')?.id;
    if (control === 'mapa-todo') return elige({}, { vuela: true });
    const veces = { 'mapa-mas': 1.7, 'mapa-menos': 1 / 1.7 }[control];
    if (!veces) return;
    pideDetalle();
    vuela(alrededor((vuelo?.zoom ?? cam.z) * veces));
  };
  /** Of the stays in one place: the other one if they are there already, or the nearest in the trip. */
  function enMarca({ paradas }) {
    const base = estado.parada && ruta.baseDe(estado.parada);
    if (paradas.length > 1 && estado.parada === base && paradas.includes(base)) return paradas[(paradas.indexOf(base) + 1) % paradas.length];
    const indice = (id) => ruta.estadias.findIndex((p) => p.id === id);
    const aca = indice(base ?? ruta.tramos[estado.tramo]?.a);
    return [...paradas].sort((a, b) => Math.abs(indice(a) - aca) - Math.abs(indice(b) - aca))[0];
  }

  /* ——— The detail ——— */

  const p = (id) => ruta.porId.get(id);
  const nombre = (id) => seguro(p(id).nombre);
  const fila = (titulo, texto, datos) => `<li><button type="button" class="ruta-fila" ${datos}><span><b>${titulo}</b>${texto}</span>${FLECHA}</button></li>`;

  function indice() {
    const { estadias, paradas, tramos } = ruta;
    const total = estadias.reduce((suma, x) => suma + x.noches, 0);
    const filas = estadias.map((x, i) => {
      const ultima = i === estadias.length - 1;
      const tren = tramos.findIndex((t) => t.a === x.id);
      const salidas = paradas.filter((s) => s.salida === x.id);
      return `${tren < 0 ? '' : `<li class="indice-tren"><button type="button" class="ruta-fila" data-tramo="${tren}"><span>tren, ${seguro(tramos[tren].dura)}</span>${FLECHA}</button></li>`}
<li class="indice-parada${ultima ? ' ultima' : ''}"><button type="button" class="ruta-fila" data-parada="${x.id}"><span><b>${nombre(x.id)}</b>${rango(x.desde, x.hasta)}, ${noches(x.noches)}</span>${FLECHA}</button></li>
${salidas.map((s) => `<li class="indice-salida${ultima ? ' ultima' : ''}"><button type="button" class="ruta-fila" data-parada="${s.id}"><span><b>${nombre(s.id)}</b>${rango(s.desde, s.hasta)}, ${noches(s.noches)}</span>${FLECHA}</button></li>`).join('')}`;
    });
    const fin = estadias.map((x) => x.hasta).sort().at(-1);
    pone($('ruta-cabeza'), `<h3 id="ruta-nombre" tabindex="-1">todo el viaje</h3><p class="ruta-cuando">${rango(estadias[0].desde, fin, true)}, ${noches(total)}.</p>`);
    pone($('ruta-dia'), `<ol class="indice">${filas.join('')}</ol>`);
  }

  function tren() {
    const t = ruta.tramos[estado.tramo];
    pone($('ruta-cabeza'), `${VOLVER}<h3 id="ruta-nombre" tabindex="-1">de ${nombre(t.de)} a ${nombre(t.a)}</h3>
<p class="ruta-cuando">${diaEnPalabras(t.fecha).largo}, ${seguro(t.dura)}.</p><p class="ruta-resumen">${seguro(t.como)}</p>
<ul class="ruta-filas">${fila(`salen de ${nombre(t.de)}`, rango(p(t.de).desde, p(t.de).hasta), `data-parada="${t.de}"`)}${fila(`llegan a ${nombre(t.a)}`, rango(p(t.a).desde, p(t.a).hasta), `data-parada="${t.a}"`)}</ul>`);
    pone($('ruta-dia'), '');
  }

  const VOLVER = `<button type="button" class="ruta-volver" id="ruta-volver">${FLECHA}todo el viaje</button>`;

  function lugar() {
    const x = p(estado.parada);
    const base = p(ruta.baseDe(x.id));
    const { paradas } = marcaDe(x.id);
    const llegada = ruta.tramos.findIndex((t) => t.a === x.id);
    const filas = [];
    if (llegada >= 0) {
      const t = ruta.tramos[llegada];
      filas.push(fila(`llegan el ${diaEnPalabras(t.fecha).largo}`, `${seguro(t.dura)}. ${seguro(t.como)}`, `data-tramo="${llegada}"`));
    }
    if (x.salida) filas.push(fila(`van y vuelven desde ${nombre(x.salida)}`, `duermen ahí ${rango(base.desde, base.hasta)}`, `data-parada="${x.salida}"`));
    for (const s of ruta.paradas.filter((s) => s.salida === x.id)) filas.push(fila(`se van un día a ${nombre(s.id)}`, s.dias.map((d) => diaEnPalabras(d.fecha).largo).join(', '), `data-parada="${s.id}"`));
    pone($('ruta-cabeza'), `${VOLVER}<h3 id="ruta-nombre" tabindex="-1">${nombre(x.id)}</h3>
<p class="ruta-cuando">${x.desde === x.hasta ? diaEnPalabras(x.desde).largo : rango(x.desde, x.hasta)}, ${noches(x.noches)}.</p>`);
    // what they need to know of the place goes with its first day, the one it opens on
    const presenta = estado.fecha !== x.dias[0].fecha ? '' : `${paradas.length > 1 ? `<div class="segmentos ruta-veces" role="group" aria-label="las veces que pasan por ${seguro(marcaDe(x.id).nombre)}">${paradas.map((id) => `<button type="button" id="vez-${id}" data-parada="${id}" aria-pressed="${id === x.id}">${nombre(id)}</button>`).join('')}</div>` : ''}
<p class="ruta-resumen">${seguro(x.resumen)}</p>
${filas.length ? `<ul class="ruta-filas">${filas.join('')}</ul>` : ''}`;
    pone($('ruta-dia'), presenta + unDia(x.dias.find((d) => d.fecha === estado.fecha)));
  }

  const foto = ({ archivo, alt, autor, url, cuando, licencia, licenciaUrl }) => {
    const fuera = (direccion, texto) => `<a href="${seguro(direccion)}" target="_blank" rel="noopener noreferrer">${seguro(texto)}</a>`;
    return `<figure><img src="/viaje/fotos/${seguro(archivo)}.jpg" width="1000" height="750" loading="lazy" decoding="async" alt="${seguro(alt)}" />
<figcaption>foto de ${fuera(url, autor)}. ${seguro(cuando)}. ${licenciaUrl ? fuera(licenciaUrl, licencia) : seguro(licencia)}.</figcaption></figure>`;
  };
  function unDia(d) {
    const sigue = avanza(ruta, estado, 1);
    return `<p class="ruta-fecha">${diaEnPalabras(d.fecha).largo}</p><h4 id="ruta-titular" tabindex="-1">${seguro(d.titulo)}</h4>
${d.nota ? `<p class="ruta-aparte">${conEnlaces(d.nota, d.enlaces)}</p>` : ''}
<div class="ruta-cosas">${d.cosas.map((c) => `<article class="ruta-cosa${c.foto ? '' : ' sola'}">${c.foto ? foto(c.foto) : ''}<div><h5>${seguro(c.nombre)}</h5><p>${conEnlaces(c.texto, c.enlaces)}</p>${c.dato ? `<p class="ruta-dato">${conEnlaces(c.dato, c.enlaces)}</p>` : ''}</div></article>`).join('')}</div>
<button type="button" class="boton ruta-sigue" id="ruta-sigue"><span>${sigue.fecha ? `<small>sigue el ${diaEnPalabras(sigue.fecha).medio}${sigue.parada === estado.parada ? '' : `, en ${nombre(sigue.parada)}`}</small>${seguro(p(sigue.parada).dias.find((x) => x.fecha === sigue.fecha).titulo)}` : '<small>hasta acá llega</small>ver todo el viaje'}</span>${FLECHA}</button>`;
  }

  /** The days of the stay, with each day out in its place. Only its marks change from one day to another. */
  function tira() {
    const caja = $('ruta-dias');
    const base = estado.parada && ruta.baseDe(estado.parada);
    const dias = base ? ruta.dias.filter((d) => ruta.baseDe(d.parada) === base) : [];
    caja.hidden = dias.length < 2;
    if (caja.hidden) return;
    if (caja.dataset.base !== base) {
      caja.dataset.base = base;
      caja.setAttribute('aria-label', `los días en ${p(base).nombre}`);
      pone(caja, dias.map((d) => {
        const { corto, numero, largo } = diaEnPalabras(d.fecha);
        const afuera = d.parada !== base;
        return `<button type="button" id="dia-${d.parada}-${d.fecha}" data-parada="${d.parada}" data-fecha="${d.fecha}" aria-label="${largo}${afuera ? `, en ${nombre(d.parada)}` : ''}"><small>${corto}</small>${numero}</button>`;
      }).join(''));
    }
    for (const boton of caja.children) {
      const este = boton.dataset.parada === estado.parada && boton.dataset.fecha === estado.fecha;
      boton.setAttribute('aria-pressed', este);
      if (este) caja.scrollTo({ left: boton.offsetLeft - (caja.clientWidth - boton.offsetWidth) / 2, behavior: quieto.matches ? 'instant' : 'smooth' });
    }
  }

  function pasos() {
    const [atras, adelante] = [avanza(ruta, estado, -1), avanza(ruta, estado, 1)];
    const dice = (x) => (!x.fecha ? 'todo el viaje' : x.parada === estado.parada ? diaEnPalabras(x.fecha).medio : `${p(x.parada).nombre}, ${diaEnPalabras(x.fecha).corto} ${diaEnPalabras(x.fecha).numero}`);
    $('ruta-atras').disabled = !atras;
    $('ruta-atras').lastElementChild.textContent = atras ? dice(atras) : 'antes';
    $('ruta-adelante').firstElementChild.textContent = estado.parada || estado.tramo !== undefined ? dice(adelante) : 'recorrerlo día por día';
    seccion.classList.toggle('en-total', !atras);
  }

  function pintaDetalle() {
    tira();
    if (estado.tramo !== undefined) tren();
    else if (estado.parada) lugar();
    else indice();
    pasos();
    for (const el of mapa.querySelectorAll('[data-linea]')) el.classList.toggle('callada', estado.tramo !== undefined && el.dataset.linea !== String(estado.tramo));
    const marca = estado.parada && marcaDe(estado.parada).id;
    for (const el of $('mapa-marcas').querySelectorAll('button')) {
      if (el.dataset.marca === marca) el.setAttribute('aria-current', 'true');
      else el.removeAttribute('aria-current');
    }
    const dura = nombres.find((n) => n.id === 'dura');
    if (estado.tramo !== undefined) {
      const t = ruta.tramos[estado.tramo];
      dura.nombre.textContent = t.dura;
      dura.el.hidden = false;
      dura.chico = dura.grande = { ancho: dura.nombre.offsetWidth, alto: dura.nombre.offsetHeight };
    } else dura.el.hidden = true;
  }

  function voz() {
    if (estado.tramo !== undefined) {
      const t = ruta.tramos[estado.tramo];
      return `tren de ${p(t.de).nombre} a ${p(t.a).nombre}, ${t.dura}.`;
    }
    if (!estado.parada) return 'todo el viaje.';
    return `${p(estado.parada).nombre}, ${diaEnPalabras(estado.fecha).largo}: ${p(estado.parada).dias.find((d) => d.fecha === estado.fecha).titulo}.`;
  }

  /** Leaves the map and the start of the detail in view, and moves nothing if they already are. */
  function acerca() {
    const tope = $('ruta-lado').getBoundingClientRect().top;
    const detalle = $('ruta-detalle').getBoundingClientRect().top;
    const barra = 76;
    const bien = dosColumnas.matches ? detalle > barra - 30 && detalle < innerHeight * 0.55 : tope > barra - 30 && detalle < innerHeight - 170;
    if (bien) return;
    const meta = Math.round(scrollY + $('ruta-cuerpo').getBoundingClientRect().top - barra);
    // from far down it lands close first: the trip up is not the point
    const lejos = scrollY - meta;
    if (Math.abs(lejos) > innerHeight * 0.8) scrollTo({ top: meta + Math.sign(lejos) * 180, behavior: 'instant' });
    scrollTo({ top: meta, behavior: quieto.matches ? 'instant' : 'smooth' });
  }

  function elige(nuevo, { vuela: siempre = false, foco = null } = {}) {
    if (nuevo.parada && !nuevo.fecha) nuevo = { ...nuevo, fecha: p(nuevo.parada).dias[0].fecha };
    const antes = estado;
    const otroLugar = antes.parada !== nuevo.parada || antes.tramo !== nuevo.tramo;
    const orden = (e) => (e.fecha ? ruta.dias.findIndex((d) => d.parada === e.parada && d.fecha === e.fecha) : -1);
    estado = nuevo;
    pintaDetalle();
    $('ruta-voz').textContent = voz();
    if (foco) $(foco)?.focus({ preventScroll: true });
    if (!quieto.matches && (otroLugar || antes.fecha !== nuevo.fecha)) {
      const lado = orden(nuevo) < orden(antes) ? -1 : 1;
      for (const el of [otroLugar && $('ruta-cabeza'), $('ruta-dia')]) el && el.animate([{ opacity: 0, transform: `translateX(${lado * 18}px)` }, { opacity: 1, transform: 'none' }], { duration: 420, easing: 'cubic-bezier(0.19, 1, 0.22, 1)' });
    }
    acerca();
    if (!otroLugar && !siempre) return;
    if (nuevo.parada || nuevo.tramo !== undefined) pideDetalle();
    if (nuevo.tramo !== undefined) {
      // a train is seen from its first station to the last one
      const { de, a } = ruta.tramos[nuevo.tramo];
      donde = ruta.lugar(de);
      return vuela(vista(nuevo), ruta.camino(donde, a));
    }
    vuela(vista(nuevo), nuevo.parada ? ruta.camino(donde, nuevo.parada) : null);
  }

  $('ruta-detalle').onclick = (event) => {
    const boton = event.target.closest('button');
    if (!boton) return;
    const { parada, fecha, tramo } = boton.dataset;
    if (boton.id === 'ruta-volver') return elige({}, { foco: 'ruta-nombre' });
    if (boton.id === 'ruta-sigue') {
      const sigue = avanza(ruta, estado, 1);
      return elige(sigue, { foco: sigue.fecha ? 'ruta-titular' : 'ruta-nombre' });
    }
    if (tramo) return elige({ tramo: Number(tramo) }, { foco: 'ruta-nombre' });
    if (fecha) return elige({ parada, fecha });
    if (parada) elige({ parada }, boton.id ? {} : { foco: 'ruta-nombre' });
  };
  $('ruta-atras').onclick = () => elige(avanza(ruta, estado, -1));
  $('ruta-adelante').onclick = () => elige(avanza(ruta, estado, 1));
  seccion.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || (!estado.parada && estado.tramo === undefined && cam.z <= 1.02)) return;
    const enDetalle = $('ruta-detalle').contains(document.activeElement);
    elige({}, { vuela: true, foco: enDetalle || document.activeElement.id === 'mapa-todo' ? 'ruta-nombre' : null });
  });
  // a photo that does not load leaves the card as one without it
  $('ruta-dia').addEventListener('error', ({ target }) => {
    const carta = target.closest('.ruta-cosa');
    target.closest('figure')?.remove();
    carta?.classList.add('sola');
  }, true);

  new ResizeObserver(() => {
    const nuevo = { ancho: mapa.clientWidth, alto: mapa.clientHeight };
    if (!ruta || !nuevo.ancho || (nuevo.ancho === marco.ancho && nuevo.alto === marco.alto)) return;
    const primera = !marco.ancho;
    marco = nuevo;
    para();
    if (!estado.parada && estado.tramo === undefined && (primera || cam.z <= 1.02)) cam = vista({});
    cam = acota(cam, marco);
    if (estado.parada) donde = ruta.lugar(estado.parada);
    mide();
    dibuja();
    nombra();
  }).observe(mapa);


  /** Who travels in the pin, one face for each. */
  let viajan = '';
  function llevan(quienes) {
    const caras = quienes.map(cara).join('');
    if (caras === viajan) return;
    viajan = caras;
    MONOS.ancho = 6 + 26 * quienes.length;
    monos.style.setProperty('--ancho', `${MONOS.ancho}px`);
    pone(monos, `<div>${caras}</div>`);
    if (!ruta || !marco.ancho) return;
    dibuja();
    nombra();
  }

  /** The page calls it on every change of the data: only a different route, or someone new, touches anything. */
  return function pinta(recorrido, quienes) {
    llevan(quienes);
    const nueva = JSON.stringify(recorrido ?? null);
    if (nueva === firma) return;
    firma = nueva;
    seccion.hidden = !recorrido;
    if (!recorrido) {
      para();
      ruta = null;
      estado = {};
      marco = { ancho: 0, alto: 0 };
      return;
    }
    para();
    ruta = crearRuta(recorrido);
    delete $('ruta-dias').dataset.base;
    if (estado.tramo !== undefined && !ruta.tramos[estado.tramo]) estado = {};
    const parada = estado.parada && p(estado.parada);
    if (estado.parada && !parada) estado = {};
    else if (parada && !parada.dias.some((d) => d.fecha === estado.fecha)) estado.fecha = parada.dias[0].fecha;
    donde = ruta.lugar(estado.parada ?? ruta.tramos[estado.tramo]?.a ?? ruta.estadias[0].id);
    construye();
    pintaDetalle();
    // out of the page nothing has a size: it is measured when it comes back
    if (!mapa.clientWidth) marco = { ancho: 0, alto: 0 };
    if (!marco.ancho) return;
    mide();
    dibuja();
    nombra();
  };
}
