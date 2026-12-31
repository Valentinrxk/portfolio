import { llamar, nuevoId } from './api.js';
import { conTuPlan, crearCobertura, cuantoCubre, enUnaLinea } from './cobertura.js';
import { PERSONAS, crearCuentas, leerNumero, mesDe, sumarInicial, sumarMes } from './cuentas.js';
import { crearEscena } from './escena.js';
import { siguiente } from './festejo.js';
import { cuantos, enFila } from './grupo.js';
import { crearLlegada } from './llegada.js';
import { crearLugares } from './lugares.js';
import { crearMapa } from './mapa.js';
import { ganadas, llevaPuesto, prendaDe } from './monedas.js';
import { PIEZAS, cabezaDe, crearFigura, marcoDeCara, pelucaDetras } from './monos.js';
import { alcance } from './partes.js';
import { cuandoEs, diaDe, esDia, ordena, primero, ultimo } from './recordatorios.js';
import { crearTaller } from './taller.js';
import { crearGanancia, crearTiendita } from './tiendita.js';
import { crearVistas } from './vistas.js';
import { cuando, mesLargo, nombreMes, numero, pesos, seguro, usd } from './formato.js';

const $ = (id) => document.getElementById(id);
const quieto = matchMedia('(prefers-reduced-motion: reduce)');
const escena = crearEscena({
  el: $('escena'), fondo: $('fondo'), lienzos: [$('color-atras'), $('color-delante')], portada: document.querySelector('.portada'),
  alFin: () => {
    festeja({ tipo: 'fin' });
    alTerminar?.();
    alTerminar = null;
  },
});
let festejo = 'gris';                  // the big show: see festejo.js
let alTerminar = null;                 // what waits for it to end
function festeja(evento) {
  const { estado: sigue, accion } = siguiente(festejo, evento);
  festejo = sigue;
  if (accion === 'vuelve' || accion === 'corta') alTerminar = null;
  if (accion) escena.color(accion);
  return accion;
}
const REFRESCO = 120_000;

let datos = null;
let cuentas = null;
let yo = null;                         // the place of whoever is reading, if they are not one of the owners
let extra = { a: 0, b: 0 };
let form = { quien: 'a', moneda: 'USD', id: null };   // the full sheet
const rapido = { quien: null, moneda: 'USD', mes: null, nuevo: null };   // the short form of the hero
const vistos = new Set();              // contributions seen so far: only a new one gets a hug
let mesAbierto = null;                 // the month in the detail sheet
const abiertos = new Set();            // years unfolded in the list
let mostrado = null;                   // the big number on screen
let dia = null;                        // the day of what is on screen

/* ——— This device ——— */

const recuerdo = {
  lee(key) { try { return localStorage.getItem(`japon.${key}`); } catch { return null; } },
  guarda(key, value) { try { localStorage.setItem(`japon.${key}`, value); } catch { /* only for this visit */ } },
  borra(key) { try { localStorage.removeItem(`japon.${key}`); } catch { /* nothing to forget */ } },
};

/* ——— Small helpers ——— */

const nombre = (q) => (datos.personas[q] ?? datos.grupo.otros[q]).nombre;
const comun = () => datos.viaje.modo === 'com';
/** Whose savings are on this page: the two owners', or only the reader's own. */
const mios = () => (yo ? [yo] : PERSONAS);
const cada = (fn) => Object.fromEntries(mios().map((q) => [q, fn(q)]));
/** How many are going, and if someone joined the two of them. */
const somos = () => datos.grupo?.gente ?? 2;
const enGrupo = () => somos() > 2;
/** What someone changed of what they wear, or undefined if nothing. */
const ropaDe = (q) => {
  const puesto = datos.personas[q] ? datos.personas[q].ropero?.puesto : datos.grupo?.otros[q]?.puesto;
  return puesto && Object.keys(puesto).length ? puesto : undefined;
};
const ropaDuenos = () => Object.fromEntries(PERSONAS.map((q) => [q, ropaDe(q)]));
/** Whoever joined, in the order they sit: [{ q, mono, puesto }]. */
const sumados = () => ['c', 'd'].map((q) => ({ q, mono: q === yo ? datos.personas[yo].mono : datos.grupo?.otros[q]?.mono, puesto: ropaDe(q) })).filter((x) => x.mono);
const llevaEn = (q) => llevaPuesto(q, sumados().find((x) => x.q === q)?.mono, ropaDe(q));
const dosNombres = () => enFila(PERSONAS.map(nombre));
/** How far the plan of whoever joined goes. */
const suAlcance = (k) => alcance(cuentas.desglose(yo), k.fin, datos.personas[yo].compras);
/** The class with the colour of each one. */
const tono = (q) => (PERSONAS.includes(q) ? q : `tono-${sumados().find((x) => x.q === q).mono.color}`);
const alSaldo = (q) => (yo ? 'a tu saldo inicial' : `al saldo inicial de ${nombre(q)}`);

/** A line that tells how a form is going. */
const avisaEn = (id) => (text, mal = false) => {
  $(id).textContent = text;
  $(id).classList.toggle('mal', mal);
};

/** Puts markup in place. Widths travel in data attributes: the policy allows no inline styles. */
function pone(el, html) {
  const foco = el.contains(document.activeElement) ? document.activeElement.id : '';
  el.innerHTML = html;
  for (const node of el.querySelectorAll('[data-vars]')) {
    for (const pair of node.dataset.vars.split(';')) {
      const [name, value] = pair.split(':');
      node.style.setProperty(name, value);
    }
  }
  if (foco) $(foco)?.focus({ preventScroll: true });
}

// the same monkeys of the scene, seen up close
function cara(q) {
  const { peluca, cabeza } = llevaEn(q);
  const techo = PIEZAS[cabeza]?.caja[1] ?? 0;            // how far up it goes
  const caja = marcoDeCara(q, { peluca: peluca || techo < -104, alto: techo < -132 });
  return `<svg class="cara" viewBox="${caja}" aria-hidden="true">${porLlegar.includes(q) ? sueltaDe(q) : `${PIEZAS[peluca]?.atras ? `<use href="#mono-${q}-atras"/>` : ''}<use href="#mono-${q}-cabeza"/>`}</svg>`;
}
// whoever is still on the way has no figure in the scene to copy: theirs is drawn apart
function sueltaDe(q) {
  const i = sumados().findIndex((x) => x.q === q);
  const fig = crearFigura({ id: `suelta-${q}`, lado: i ? 'izq' : 'der', mono: sumados()[i].mono, puesto: ropaDe(q) });
  return pelucaDetras(fig) + cabezaDe(fig);
}

const recorrido = crearMapa({ pone, cara, quieto });

/* ——— The places, in their own part of the page ——— */

const listado = crearLugares({ pone, quieto, cara: () => (datos ? cara(este()) : '') });
let abrazoPendiente = false;           // there were new savings while the pool was out of the page
let porFestejar;                       // the milestone about to be celebrated
const vistas = crearVistas({
  quieto,
  alCambiar(vista) {
    listado.seVe(vista === 'lugares');
    clearTimeout(porFestejar);
    if (vista !== 'ahorro' || !datos) return;
    if (abrazoPendiente) escena.abraza();
    abrazoPendiente = false;
    revisaHitos();
  },
});
/** The last ones stay on the device, so they open without waiting for the answer. Signing out takes them away. */
function ponLugares(lugares) {
  if (lugares) recuerdo.guarda('lugares', JSON.stringify(lugares));
  else recuerdo.borra('lugares');
  listado.sinConexion(false);
  listado.pinta(lugares);
  vistas.hay(Boolean(lugares));
}
function lugaresGuardados() {
  try {
    const guardados = JSON.parse(recuerdo.lee('lugares'));
    if (guardados) ponLugares(guardados);
  } catch {
    ponLugares(null);                  // written by another version of the page
  }
}

const botones = (elegido) =>
  mios().map((q) => `<button type="button" id="${elegido === undefined ? 'soy' : 'es'}-${q}" class="${tono(q)}" data-v="${q}"${elegido === undefined ? '' : ` aria-pressed="${q === elegido}"`}>${cara(q)}<span>${seguro(nombre(q))}</span></button>`).join('');

let toastTimer;
let deshacer = null;
const angosto = matchMedia('(max-width: 760px)');
/** On a phone the message would land on top of the hug, so it waits for it. */
let enEspera = null;                   // that message's undo, in case the big show starts meanwhile
const trasElAbrazo = (...args) => {
  clearTimeout(toastTimer);
  enEspera = args[1] ?? null;
  if (!angosto.matches) return toast(...args);
  $('toast').classList.remove('visible');
  toastTimer = setTimeout(() => datos && !escena.jugando && toast(...args), 2600);
};
function toast(text, undo = null) {
  const el = $('toast');
  clearTimeout(toastTimer);
  deshacer = undo;
  if (undo !== enEspera) enEspera = null;
  // over an open sheet the toast has to live inside it, or it would stay underneath
  (document.querySelector('dialog[open]') ?? document.body).append(el);
  el.firstElementChild.textContent = text;
  el.lastElementChild.hidden = !undo;
  el.classList.add('visible');
  toastTimer = setTimeout(() => el.classList.remove('visible'), undo ? 10_000 : 4500);
}
$('toast').lastElementChild.onclick = () => {
  const undo = deshacer;
  $('toast').classList.remove('visible');
  if (undo) guardar(undo).then((ok) => ok && toast('listo, quedó como antes.'));
};

/* ——— Data in and out ——— */

function estado(name) {
  document.body.dataset.estado = name;
}

/** New data on screen. The first time it just shows; after that, new savings get a hug. `callado`: it was an edit or an undo. */
function recibe(nuevos, callado = false) {
  if (nuevos?.pendiente) return recibeInvitado(nuevos);
  // they came in from another device meanwhile
  if (llegada.abierta || document.body.dataset.estado === 'invitado') terminaLlegada();
  const antes = datos;
  if (nuevos && antes && JSON.stringify(nuevos) === JSON.stringify(antes) && dia === diaDe(new Date())) return;
  datos = nuevos;
  dia = diaDe(new Date());
  if (!datos) {
    ponLugares(null);
    estado('vacio');
    $('grande').textContent = 'usd –';
    $('bajada').textContent = 'todavía no hay un plan cargado.';
    return;
  }
  const hoy = mesDe(new Date());
  arma();
  nuevosAca();
  if (yaEntro()) vaciaRapido();
  cuentas = { ...crearCuentas(datos, hoy), hoy };
  estado('listo');
  pinta();
  ponLugares(datos.lugares);
  const suman = Object.keys(datos.aportes).filter((id) => !vistos.has(id));
  const movidos = Object.entries(datos.movidos ?? {});
  for (const id of [...suman, ...movidos.map(([id]) => id)]) vistos.add(id);
  // money that only moved from a month to the starting balance is not new
  const sube = (q) => datos.personas[q].inicial - antes.personas[q].inicial
    - movidos.reduce((sum, [id, x]) => sum + (x.quien === q && !antes.movidos?.[id] ? x.usd : 0), 0) > 0.005;
  const subeElGrupo = enGrupo() && antes?.grupo?.gente === somos() && datos.grupo.ya > antes.grupo.ya;
  if (antes && !callado && (suman.length || mios().some(sube) || subeElGrupo)) {
    if (vistas.vista === 'ahorro') escena.abraza();
    else abrazoPendiente = true;
  }
  if (porLlegar.length) saluda();
  else revisaHitos();
  if (!yo && !recuerdo.lee('quien') && !$('presentacion').open) {
    pone($('soy'), botones());
    $('presentacion').showModal();
  }
}

const alCaer = (error) => {
  if (error.status !== 401) return false;
  datos = null;
  abrazoPendiente = false;
  ponLugares(null);
  invitado = null;
  porLlegar = [];
  retenido = null;
  if (llegada.abierta || document.body.dataset.estado === 'invitado') terminaLlegada();
  escena.grupo([]);
  tiendita.cierra();
  lineaDeEntrada();
  for (const dialog of document.querySelectorAll('dialog[open]')) dialog.close();
  festeja({ tipo: 'sale' });
  alTerminar = null;
  escena.pinta({ parte: 0.5, pasajes: 0.44, conPasajes: false, conViaje: false });
  estado('cerrado');
  return true;
};

async function carga() {
  try {
    const { datos: nuevos } = await llamar();
    $('reintentar').hidden = true;
    if (!enCola) recibe(nuevos);
  } catch (error) {
    if (alCaer(error) || datos) return;
    listado.sinConexion(true);
    estado('error');
    $('grande').textContent = 'usd –';
    $('bajada').textContent = 'no se pudieron cargar los datos. fijate si tenés conexión.';
    $('reintentar').hidden = false;
  }
}
const otraVez = () => {
  estado('cargando');
  $('bajada').textContent = 'probando de nuevo.';
  carga();
};
$('reintentar').onclick = otraVez;

/* ——— Who is reading ——— */

/** The parts of the page that depend on whose it is. Only a change of hands builds them again. */
let armada;
function arma() {
  yo = datos.yo ?? null;
  const son = mios().join();
  if (armada === son) return;
  armada = son;
  extra = cada(() => 0);
  rapido.quien = null;
  document.body.classList.toggle('solo', Boolean(yo));
  $('barras').innerHTML = mios().map((q) => `<article class="${tono(q)}">
<label><span id="extra-${q}-texto"></span><input type="range" id="extra-${q}" min="0" max="300" step="10" value="0" /></label>
<div class="comparo" id="comparo-${q}"></div>
<div class="suma" id="suma-${q}"></div></article>`).join('');
  $('previstos').innerHTML = mios().map((q) => `<label class="ancho"><span id="prev-${q}-texto"></span><input id="prev-${q}" inputmode="decimal" /></label>`).join('');
  for (const q of mios()) {
    $(`extra-${q}`).oninput = (event) => {
      extra[q] = Number(event.target.value);
      masExtra();
    };
    $(`extra-${q}`).onchange = cuentaExtra;
  }
  $('modo').hidden = Boolean(yo);
  $('rapido-quien').hidden = Boolean(yo);
  $('cambiar-mono').hidden = !yo;
  if (!yo) return;
  recuerdo.guarda('invitado', 'si');
  // what is only for the owners is not in this page at all
  for (const id of ['recordatorios', 'para-ahora', 'hoja-recordatorio']) $(id)?.remove();
  $('ruta-ayuda').textContent = 'tocá un lugar o un tren y los monos te llevan.';
  $('gente-titulo').textContent = 'lo tuyo';
  $('tienda-ayuda').textContent = 'por cada mes en que ahorrás ganás monedas para vestir a tu mono. son de juguete: comprar acá no toca la plata del viaje.';
  $('extra-ayuda').textContent = 'mové la barra para probar qué pasa si ponés más en cada mes que falta. es solo una prueba: nada cambia hasta que lo guardes.';
  $('meses-ayuda').textContent = 'tocá un mes para cambiar lo previsto o corregir un aporte. la barra llena es lo que ya pusiste y la clara, lo previsto.';
  $('metas-titulo').textContent = 'tus datos';
  $('salir').insertAdjacentHTML('beforebegin', '<p class="ayuda">para entrar desde otro dispositivo, abrí ahí el link de tu invitación.</p>');
}

/* ——— Someone new ——— */

let porLlegar = [];                    // who still has to walk to the pool on this screen
let retenido = null;                   // the total as it was, until the new one is in the water
let saludando = false;
const conocidos = () => { try { return JSON.parse(recuerdo.lee('conocidos')); } catch { return null; } };

/** Finds who this device has not seen yet. Whoever comes in from a second device of their own knows the others already. */
function nuevosAca() {
  const refs = sumados().filter(({ q }) => q !== yo).map(({ q }) => [q, datos.grupo.otros[q].ref]);
  const vistos = conocidos() ?? (yo ? refs.map(([, ref]) => ref) : []);
  porLlegar = [...porLlegar.filter((q) => q === yo || refs.some(([x]) => x === q)), ...refs.filter(([q, ref]) => !vistos.includes(ref) && !porLlegar.includes(q)).map(([q]) => q)];
  if (refs.length || conocidos()) recuerdo.guarda('conocidos', JSON.stringify(refs.map(([, ref]) => ref)));
  recuerdo.guarda('gente', somos());
}
const enLaPileta = () => sumados().filter(({ q }) => !porLlegar.includes(q));
const seVe = () => {
  const { top, bottom } = $('escena').getBoundingClientRect();
  return !document.hidden && bottom > 120 && top < innerHeight - 120;
};

/** Each one walks up, jumps in and gets the hug. If the pool is out of sight, they are simply there. */
async function saluda() {
  if (saludando || document.querySelector('dialog[open]')) return;
  saludando = true;
  while (datos && porLlegar.length) {
    const q = porLlegar.shift();
    const propio = q === yo;
    if (propio || seVe()) {
      await espera(propio ? 500 : 900);
      if (!datos) break;
      escena.grupo(enLaPileta(), ropaDuenos());
      await escena.llega(q);
    } else escena.grupo(enLaPileta(), ropaDuenos());
    if (!datos) break;
    retenido = null;
    pinta();
    const cuantosVan = porLlegar.length ? '' : ` ahora son ${cuantos(somos())}.`;
    trasElAbrazo(`${propio ? `ya estás adentro, ${nombre(q)}` : `llegó ${nombre(q)}`}.${cuantosVan}`);
    if (porLlegar.length) await espera(4600);
  }
  retenido = null;
  saludando = false;
  if (datos) revisaHitos();
}
$('presentacion').addEventListener('close', () => datos && porLlegar.length && saluda());

/* ——— The way in ——— */

let invitado = null;                   // what someone who has not joined yet may see
const llegada = crearLlegada({
  el: $('llegada'), pone, quieto,
  vista: () => invitado,
  hoy: () => mesDe(new Date()),
  invitan: () => enFila(Object.values(invitado.grupo.otros).map((x) => x.nombre)),
  memoria: { lee: () => recuerdo.lee('borrador'), guarda: (x) => recuerdo.guarda('borrador', x), borra: () => recuerdo.borra('borrador') },
  atras: () => { llegada.cierra(); hola(); },
  async entra(op) {
    let nuevos;
    try {
      nuevos = await escribe(op);
    } catch (error) {
      if (alCaer(error)) return;
      throw error;
    }
    const { ya } = invitado.grupo;
    terminaLlegada();
    recuerdo.guarda('conocidos', JSON.stringify(Object.values(nuevos.grupo.otros).map((x) => x.ref).filter(Boolean)));
    // the pool as it was: it moves when they get in
    porLlegar = [nuevos.yo];
    retenido = ya;
    mostrado = ya;
    scrollTo({ top: 0, behavior: 'instant' });
    recibe(nuevos, true);
    if (!quieto.matches) $('arriba').animate([{ opacity: 0 }, { opacity: 1 }], 500);
  },
});

function terminaLlegada() {
  llegada.cierra();
  $('hola').hidden = true;
  recuerdo.borra('borrador');
  invitado = null;
}

function recibeInvitado(nuevos) {
  invitado = nuevos;
  datos = null;
  ponLugares(null);
  recuerdo.guarda('invitado', 'si');
  if (llegada.abierta) return;
  hola();
  if (llegada.empezada) abreLlegada();
}
function abreLlegada() {
  estado('llegando');
  llegada.abre();
}
/** Who invites and what this is, over the pool as it is today. */
function hola() {
  estado('invitado');
  const { grupo, viaje } = invitado;
  const otros = ['c', 'd'].filter((q) => grupo.otros[q]).map((q) => ({ q, mono: grupo.otros[q].mono, puesto: grupo.otros[q].puesto }));
  escena.grupo(otros, Object.fromEntries(PERSONAS.map((q) => [q, grupo.otros[q]?.puesto])));
  escena.pinta({ parte: grupo.ya / grupo.costo, pasajes: (grupo.gente * viaje.pasaje) / grupo.costo, conPasajes: false, conViaje: false });
  const invitan = Object.values(grupo.otros).map((x) => x.nombre);
  pone($('hola'), `<p class="hola-titulo">${seguro(enFila(invitan))} te invitan a japón.</p>
<p>en esta pileta juntamos la plata del viaje, que es en ${mesLargo(viaje.viaje)}. armá tu mono, contá cuánto podés poner y metete: cuando se llene, nos vamos.</p>
<button type="button" class="boton rojo" id="empezar">${llegada.empezada ? 'seguir donde quedé' : 'empezar'}</button>`);
  $('hola').hidden = false;
  $('empezar').onclick = abreLlegada;
}

/** What the door says, by who was here before. */
function lineaDeEntrada() {
  const deInvitado = recuerdo.lee('invitado') === 'si';
  const n = Number(recuerdo.lee('gente'));
  $('entrar-linea').textContent = deInvitado
    ? 'este dispositivo no está adentro. pegá el link de tu invitación. si ya no anda, pedí uno nuevo a quien te invitó.'
    : `es solo para nosotros ${n > 2 ? cuantos(n) : 'dos'}. poné la clave y este dispositivo queda adentro.`;
  $('clave').placeholder = deInvitado ? 'link de la invitación' : 'clave';
}

const codigoDe = (texto) => texto.match(/#invitacion=([\w-]{43})(?![\w-])/)?.[1];
/** Came by a link: the code leaves the address bar at once, and is traded for a session. */
async function porLink() {
  const codigo = codigoDe(location.hash);
  if (!location.hash.startsWith('#invitacion')) return carga();
  history.replaceState(null, '', location.pathname);
  await entraCon(codigo ?? '');
}
async function entraCon(codigo) {
  const reintenta = () => {
    estado('error');
    $('bajada').textContent = 'no se pudo abrir la invitación. fijate si tenés conexión.';
    $('reintentar').hidden = false;
    $('reintentar').onclick = () => {
      $('reintentar').onclick = otraVez;
      $('reintentar').hidden = true;
      estado('cargando');
      $('bajada').textContent = 'probando de nuevo.';
      entraCon(codigo);
    };
  };
  try {
    const { datos: hay } = await llamar();
    if (!hay?.yo) {
      recibe(hay);
      return toast('acá ya están adentro. esa invitación es para otra persona: mandale el link.');
    }
  } catch (error) {
    if (error.status !== 401) return reintenta();
  }
  try {
    await llamar({ type: 'sesion', invitacion: codigo });
  } catch (error) {
    if (error.status !== 401) return reintenta();
    if (datos || invitado) return toast('ese link ya no sirve.');
    recuerdo.guarda('invitado', 'si');
    alCaer({ status: 401 });
    $('entrar-linea').textContent = 'esa invitación ya no sirve. pedí una nueva a quien te la mandó y pegala acá.';
    return;
  }
  if (yo) return location.reload();
  await carga();
}
addEventListener('hashchange', () => location.hash.startsWith('#invitacion') && porLink());

// one write after the other, so answers never arrive crossed
let cola = Promise.resolve();
let enCola = 0;
/** `op` is a request, or a function that makes more than one. Gives back the whole answer. */
function pide(op) {
  enCola++;
  const turno = cola.then(() => (typeof op === 'function' ? op() : llamar(op))).finally(() => enCola--);
  cola = turno.catch(() => {});
  return turno;
}
/** The same, when only the new data matter. */
const escribe = (op) => pide(op).then((result) => result.datos);

const CAMBIO = 'eso cambió desde otro dispositivo. acá está como quedó.';
const YA_NO_ESTA = 'ese aporte ya no está ahí. lo cambiaron desde el otro dispositivo.';
const RECORDATORIO_BORRADO = 'ese recordatorio ya no está. lo borraron desde el otro dispositivo.';
/** Every change that is not new savings: edits, deletes and undos. */
async function guardar(op) {
  let nuevos;
  try {
    nuevos = await escribe(op);
  } catch (error) {
    if (!alCaer(error)) toast(error.status === 409 ? ({ hecho: RECORDATORIO_BORRADO, sacar: CAMBIO }[op.type] ?? YA_NO_ESTA) : error.status === 400 ? 'ese dato no se puede guardar así.' : 'no se guardó. revisá la conexión y probá otra vez.');
    if (error.status === 409) carga();
    return false;
  }
  recibe(nuevos, true);
  return true;
}

const refresca = () => {
  if (!document.hidden && document.body.dataset.estado !== 'cerrado' && !enCola) carga();
};
document.addEventListener('visibilitychange', refresca);
addEventListener('focus', refresca);
addEventListener('online', refresca);
setInterval(refresca, REFRESCO);

/* ——— Painting ——— */

let conteo;
function cuenta(hasta) {
  cancelAnimationFrame(conteo);
  const desde = mostrado;
  mostrado = hasta;
  const escribe = (n) => pone($('grande'), `<small>usd\u00a0</small>${numero(Math.round(n))}`);
  if (desde === null || desde === hasta || quieto.matches || document.hidden) return escribe(hasta);
  const inicio = performance.now();
  (function paso(ahora) {
    const t = Math.min(1, (ahora - inicio) / 1700);
    escribe(desde + (hasta - desde) * (1 - (1 - t) ** 4));
    if (t < 1) conteo = requestAnimationFrame(paso);
  })(inicio);
}

function resumen() {
  const c = cada((q) => cuentas.persona(q));
  const { viaje } = datos;
  if (enGrupo()) {
    const { gente, ya: suma, costo } = datos.grupo;
    const ya = retenido ?? suma;
    const pasajes = gente * viaje.pasaje;
    return {
      c, ya, meta: costo, pasajes, conPasajes: ya >= pasajes, conViaje: ya >= costo,
      faltaPasajes: Math.max(0, pasajes - ya), faltaViaje: Math.max(0, costo - ya),
    };
  }
  const ya = c.a.ya + c.b.ya;
  const meta = c.a.meta + c.b.meta;
  return {
    c, ya, meta, pasajes: 2 * viaje.pasaje,
    conPasajes: cuentas.hayPasajes(c.a.ya, c.b.ya),
    conViaje: comun() ? ya >= meta : PERSONAS.every((q) => c[q].ya >= c[q].meta),
    faltaPasajes: comun() ? Math.max(0, 2 * viaje.pasaje - ya) : PERSONAS.reduce((sum, q) => sum + Math.max(0, viaje.pasaje - c[q].ya), 0),
    faltaViaje: comun() ? Math.max(0, meta - ya) : PERSONAS.reduce((sum, q) => sum + Math.max(0, c[q].meta - c[q].ya), 0),
  };
}

function pinta() {
  const r = resumen();
  const { viaje } = datos;
  cuenta(r.ya);
  $('bajada').textContent = r.conViaje
    ? `llegaron. ya tienen todo el viaje de ${mesLargo(viaje.viaje)}.`
    : `de ${usd(r.meta)} para viajar los ${cuantos(somos())} en ${mesLargo(viaje.viaje)}. cuando la pileta se llene, nos vamos.`;
  escena.grupo(enLaPileta(), ropaDuenos());
  nombraEscena();
  escena.pinta({ parte: r.ya / r.meta, pasajes: r.pasajes / r.meta, conPasajes: r.conPasajes, conViaje: r.conViaje });
  pintaRapido();
  hitos(r);
  recorrido(datos.recorrido, [...PERSONAS, ...enLaPileta().map((x) => x.q)]);
  if (!yo) agenda();
  gente(r);
  tiendita.pinta();
  masExtra();
  meses(r);
  metas();
  if (mesAbierto) anotados();
}

/** Someone with what they have on, in words. */
function conSuRopa(quien, q, deSiempre) {
  if (!ropaDe(q)) return deSiempre;
  const ropa = Object.values(llevaEn(q)).map((id) => prendaDe(id).nombre);
  return ropa.length ? `${quien} con ${enFila(ropa)}` : quien;
}
function nombraEscena() {
  const duenos = [conSuRopa('un mono', 'a', 'un mono con una vincha roja'), conSuRopa('una mona', 'b', 'una mona con una flor azul')];
  $('escena').setAttribute('aria-label', sumados().length
    ? `${enFila([...duenos, ...sumados().map(({ q }) => conSuRopa(q === yo ? 'tu mono' : `el mono de ${nombre(q)}`, q, q === yo ? 'tu mono' : `el mono de ${nombre(q)}`))])}, en una pileta termal que se llena con el ahorro`
    : `${duenos.join(' y ')}, en una pileta termal que se llena con el ahorro`);
}

/* ——— What is coming: each prize is on show before it is won ——— */

function hitos(r) {
  const { viaje } = datos;
  const pas = yo ? r.c[yo].pas : cuentas.meses.find((mes) => cuentas.hayPasajes(r.c.a.ac[mes], r.c.b.ac[mes]));
  const tarde = pas > viaje.limite ? ', más tarde de lo que conviene' : '';
  const cuando = yo ? (pas ? `con tu plan juntás el tuyo en ${mesLargo(pas)}${tarde}.` : 'con tu plan de hoy todavía no llegás a juntar el tuyo.')
    : enGrupo() ? `con el plan de hoy, ${seguro(dosNombres())} ${pas ? `juntan los suyos en ${mesLargo(pas)}${tarde}` : 'todavía no juntan los suyos antes del viaje'}.`
      : pas ? `con el plan de hoy los juntan en ${mesLargo(pas)}${tarde}.` : 'con el plan de hoy todavía no llegan antes del viaje.';
  const sobra = yo ? r.c[yo].sobra : comun() ? r.c.a.sobra + r.c.b.sobra : Math.min(r.c.a.sobra, r.c.b.sobra);
  const alcanza = yo ? `con tu plan de hoy ${cuantoCubre(suAlcance(r.c[yo]))}.`
    : enGrupo() ? `con el plan de hoy, ${seguro(dosNombres())} ${sobra >= 0 ? 'llegan a tiempo con lo suyo' : 'todavía no llegan a lo suyo'}.`
      : sobra >= 0 ? 'con el plan de hoy llegan a tiempo.' : 'con el plan de hoy no alcanza todavía.';
  const van = [...PERSONAS, ...sumados().map((x) => x.q)];
  // more tickets, a bit smaller, so every name shows
  const billetes = () => {
    if (van.length === 2) return `${billete('b', 76, 4, 3)}${billete('a', 24, 72, -3)}`;
    const [k, paso, corre] = van.length === 3 ? [0.84, 45, 22] : [0.78, 34, 17];
    return `<g transform="scale(${k})">${[...van].reverse().map((q, i) => billete(q, 40 + (van.length - 1 - i) * corre, 6 + i * paso, 3 - i * (6 / (van.length - 1)))).join('')}</g>`;
  };
  const billete = (q, x, y, giro) => `
<g transform="translate(${x} ${y}) rotate(${giro})"><path class="billete" d="M12 0H288A12 12 0 0 1 300 12V44A9 9 0 0 0 300 62V98A12 12 0 0 1 288 110H12A12 12 0 0 1 0 98V62A9 9 0 0 0 0 44V12A12 12 0 0 1 12 0Z"/><path class="dibujo corte" d="M214 10V100"/>
<g class="tinta-billete"><text x="22" y="82">eze</text><path class="dibujo" d="M78 73h44m-8-6 8 6-8 6"/><text x="136" y="82">tyo</text><text class="chico" x="22" y="32">${seguro(nombre(q))}</text><text class="chico" x="230" y="86">${viaje.viaje.slice(5)}/${viaje.viaje.slice(2, 4)}</text><circle class="sello" cx="256" cy="42" r="19"/><path class="sello" d="M247 42l7 7 12-13"/></g></g>`;

  pone($('hitos'), `
<article class="placa hito ${r.conPasajes ? '' : 'pendiente'}">
<svg viewBox="0 0 400 190" aria-hidden="true">${billetes()}</svg>
<h3>los ${cuantos(somos())} pasajes</h3>
<p>${r.conPasajes ? '<strong>ya están.</strong> el avión pasa por arriba de la pileta y los billetes tienen sus nombres.' : `<strong>faltan ${usd(r.faltaPasajes)}.</strong> ${cuando} ese día se imprimen con sus nombres y pasa el avión.`}</p>
<button type="button" class="boton" id="ver-pasajes" data-hito="pasajes">${r.conPasajes ? 'verlo de nuevo' : 'espiar ese día'}</button></article>
<article class="placa hito ${r.conViaje ? '' : 'pendiente'}">
<svg viewBox="0 0 400 190" aria-hidden="true"><circle class="sol-chico" cx="200" cy="74" r="62"/><path class="monte-chico" d="M20 180C100 168 142 124 172 78Q178 70 186 73L193 69L200 73L207 69L214 73Q222 70 228 78C258 124 300 168 380 180Z"/><path class="dibujo" d="M150 108l12-3 9 14 13-16 14 20 13-18 13 15 10-14 16 4"/></svg>
<h3>todo el viaje</h3>
<p>${r.conViaje ? '<strong>la pileta está llena.</strong> todo queda de color hasta que viajen.' : `<strong>faltan ${usd(r.faltaViaje)}.</strong> ${alcanza} ese día la pileta se llena y todo se pone de color, con fuegos artificiales.`}</p>
<button type="button" class="boton" id="ver-viaje" data-hito="viaje">${r.conViaje ? 'verlo de nuevo' : 'espiar ese día'}</button></article>`);
}

/** Brings the pool into view, moving the page as little as it takes. */
const arriba = () => {
  const { bottom, height } = $('escena').getBoundingClientRect();
  const top = Math.max(0, Math.round(bottom + scrollY - height * 0.2 - innerHeight));
  const cerca = Math.abs(scrollY - top) < 140;
  scrollTo({ top });
  return new Promise((resolve) => setTimeout(resolve, cerca || quieto.matches ? 60 : 700));
};

/** The big show needs the whole hero: its bottom at the bottom of the window, or its top if it all fits. */
const portadaEntera = () => {
  const { bottom } = document.querySelector('.portada').getBoundingClientRect();
  const top = Math.max(0, Math.round(bottom + scrollY - innerHeight));
  const cerca = Math.abs(scrollY - top) < 40;
  scrollTo({ top });
  return new Promise((resolve) => setTimeout(resolve, cerca || quieto.matches ? 60 : 800));
};

let espiando;
async function muestraPasajes(espiar) {
  if (escena.jugando) return portadaEntera();
  await arriba();
  escena.pasajes();
  if (!espiar || escena.jugando) return;
  // peek: the water goes up to the mark and comes back
  const r = resumen();
  const pasajes = r.pasajes / r.meta;
  const hasta = Math.max(pasajes, r.ya / r.meta);
  escena.pinta({ parte: hasta, pasajes, conPasajes: r.conPasajes, conViaje: r.conViaje });
  clearTimeout(espiando);
  espiando = setTimeout(() => datos && pinta(), 6600);
}
$('hitos').onclick = async (event) => {
  const cual = event.target.closest('[data-hito]')?.dataset.hito;
  if (cual === 'pasajes') return muestraPasajes(true);
  if (!cual) return;
  await portadaEntera();
  if (datos) festeja({ tipo: 'pide', listo: resumen().conViaje });
};

/** Each milestone is celebrated once per device, the first time it shows up done. */
function revisaHitos() {
  // nobody would see it: it waits until they come back to the savings
  if (vistas.vista !== 'ahorro') return;
  const r = resumen();
  const visto = (cual) => recuerdo.lee(`hito.${cual}`) === 'si';
  clearTimeout(porFestejar);
  for (const [cual, listo] of [['viaje', r.conViaje], ['pasajes', r.conPasajes]]) if (!listo && visto(cual)) recuerdo.guarda(`hito.${cual}`, 'no');
  if (!r.conViaje || visto('viaje')) festeja({ tipo: 'datos', listo: r.conViaje, visto: true });
  if (r.conViaje && !visto('viaje')) {
    porFestejar = setTimeout(async () => {
      await portadaEntera();
      if (!datos || !resumen().conViaje || vistas.vista !== 'ahorro') return;
      recuerdo.guarda('hito.pasajes', 'si');
      recuerdo.guarda('hito.viaje', 'si');
      festeja({ tipo: 'datos', listo: true, visto: false });
      // the message of what was just saved can still be undone, so it comes back at the end
      const undo = enEspera;
      clearTimeout(toastTimer);
      $('toast').classList.remove('visible');
      alTerminar = () => datos && resumen().conViaje && toast('llegaron a japón. ya está todo.', undo);
    }, 1500);
  } else if (r.conPasajes && !visto('pasajes')) {
    porFestejar = setTimeout(() => {
      recuerdo.guarda('hito.pasajes', 'si');
      muestraPasajes(false);
      toast(`ya tienen los ${cuantos(somos())} pasajes.`);
    }, 1500);
  }
}

/* ——— Reminders ——— */

const sellando = new Set();            // being stamped right now: the list waits for them
let enOrden = Promise.resolve();       // one write after the other, so an older answer never lands last
let verHechos = false;
// our own seal: the sun and the mountain, pressed by hand
const SELLO = '<svg viewBox="0 0 48 48" aria-hidden="true"><circle class="hueco" cx="24" cy="24" r="20"/><g class="sello-tinta"><circle class="aro" cx="24" cy="24" r="20.500"/><path class="lleno" fill-rule="evenodd" d="M24 7.500a16.500 16.500 0 1 0 0 33a16.500 16.500 0 1 0 0-33ZM20.800 16.500H27.200C28.300 19.800 29.700 22.600 31.600 25L28.600 23.800 26.300 27.600 24 24.200 21.700 27.600 19.400 23.800 16.400 25C18.300 22.600 19.700 19.800 20.800 16.500ZM32.600 26.200C34.400 28.200 36.600 30 39.200 31.300L38.400 32.800C35.400 31.300 33 29.300 31.200 27.100ZM15.400 26.200C13.600 28.200 11.400 30 8.800 31.300L9.600 32.800C12.600 31.300 15 29.300 16.800 27.100Z"/></g></svg>';

const sello = (r) => `<button type="button" class="sellar" id="sello-${r.id}" data-sello="${r.id}" aria-pressed="${Boolean(r.hecho)}" aria-label="${r.hecho ? 'sacarle el sello a' : 'ya está hecho'}: ${seguro(r.texto)}">${SELLO}</button>`;
const renglon = (r, cuandoFue = '') => `<li class="rec" data-id="${r.id}"><div class="rec-dentro">
<button type="button" class="rec-texto" id="rec-${r.id}" data-cambiar="${r.id}"><b>${seguro(r.texto)}</b>${r.nota ? `<span>${seguro(r.nota)}</span>` : ''}${cuandoFue && `<small>${cuandoFue}</small>`}</button>${sello(r)}</div></li>`;
const periodo = (g) => `<div class="periodo ${g.estado}"><h4>${g.cuando}${g.plazo && `<small>${g.plazo}</small>`}</h4><ul>${g.items.map((r) => renglon(r)).join('')}</ul></div>`;

function agenda() {
  const { ahora, viene, hechos } = ordena(datos.recordatorios, dia);
  const faltan = ahora.flatMap((g) => g.items);
  const linea = $('para-ahora');
  linea.hidden = !faltan.length;
  document.querySelector('.portada').classList.toggle('con-linea', Boolean(faltan.length));
  if (faltan.length) pone(linea, `<b>${faltan.length} para ahora</b><span>${seguro(faltan[0].texto)}</span>`);
  if (sellando.size) return;
  $('recordatorios-ayuda').hidden = !faltan.length && !viene.length && !hechos.length;

  const nada = faltan.length ? '' : viene.length
    ? `<p class="calma">por ahora no hay nada que hacer. lo próximo es ${/^del? /.test(viene[0].cuando) ? '' : esDia(viene[0].items[0].desde) ? 'el ' : 'en '}${viene[0].cuando}.</p>`
    : hechos.length ? '<p class="calma">está todo hecho.</p>' : '<p class="calma">todavía no hay nada anotado. empiecen por lo que más miedo les dé olvidarse.</p>';
  pone($('agenda'), `
${faltan.length ? `<div class="placa ahora"><h3>para ahora</h3>${ahora.map(periodo).join('')}</div>` : nada}
${viene.length ? `<div class="adelante"><h3>más adelante</h3>${viene.map(periodo).join('')}</div>` : ''}
${hechos.length ? `<details class="hechos"${verHechos ? ' open' : ''}><summary id="ver-hechos"><b>ya hechos</b><span>${hechos.length}</span></summary><ul>${hechos.map((r) => renglon(r, cuandoEs(r))).join('')}</ul></details>` : ''}`);
}
$('agenda').addEventListener('toggle', ({ target }) => {
  if (target.isConnected && target.matches('.hechos')) verHechos = target.open;
}, true);

const espera = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** The stamp comes down, stays a moment to be seen, and the line folds away into the done ones. */
async function pasaSello(id) {
  const boton = $(`sello-${id}`);
  const fila = boton.closest('.rec');
  if (sellando.has(id)) return;
  const texto = datos.recordatorios[id].texto;
  const foco = document.activeElement === boton;
  const botones = [...$('agenda').querySelectorAll('.periodo .sellar')];
  const proximo = botones[botones.indexOf(boton) + 1] ?? botones[botones.indexOf(boton) - 1];
  sellando.add(id);
  boton.setAttribute('aria-pressed', 'true');
  fila.classList.add('sellada');
  let nuevos;
  try {
    const escrito = enOrden.then(() => escribe({ type: 'hecho', id, hecho: true })).then((saved) => {
      nuevos = saved;
      recibe(saved, true);
    });
    enOrden = escrito.catch(() => {});
    await Promise.all([escrito, espera(quieto.matches ? 500 : 950)]);
    if (!quieto.matches) {
      fila.classList.add('se-va');
      await espera(380);
    }
  } catch (error) {
    fila.classList.remove('sellada');
    boton.setAttribute('aria-pressed', 'false');
    if (!alCaer(error)) toast(error.status === 409 ? RECORDATORIO_BORRADO : 'no se guardó, así que le sacamos el sello. revisá la conexión y probá otra vez.');
    if (error.status === 409) carga();
  } finally {
    sellando.delete(id);
  }
  if (!datos) return;
  agenda();
  if (!nuevos) return;
  // whoever goes with the keyboard stays in the list
  if (foco) ((proximo && $(proximo.id)?.closest('.periodo') && $(proximo.id)) || $('agregar')).focus({ preventScroll: true });
  toast(`hecho: ${texto}.`, { type: 'hecho', id, hecho: false });
}

$('agenda').onclick = async (event) => {
  const { sello: id, cambiar } = event.target.closest('button')?.dataset ?? {};
  if (cambiar && !sellando.has(cambiar)) return abreRecordatorio(cambiar);
  if (!id) return;
  if (!datos.recordatorios[id].hecho) return pasaSello(id);
  if (await guardar({ type: 'hecho', id, hecho: false })) toast('volvió a la lista.', { type: 'hecho', id, hecho: true });
};

/* its sheet */

let rec = { id: null, nuevo: null, forma: 'mes' };
const avisaRec = avisaEn('rec-aviso');
const NOMBRES_MES = Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, '0'));

/** The controls of a date: month and year, or a day. */
function pideFecha(cual, valor) {
  const caja = $(`rec-${cual}`);
  const nombreCaja = cual === 'desde' ? '' : 'hasta, ';
  if (rec.forma === 'dia') {
    pone(caja, `<label class="ancho">${nombreCaja}día<input type="date" id="rec-${cual}-dia" value="${valor}" /></label>`);
    return;
  }
  const este = Number(dia.slice(0, 4));
  const anio = Number(valor.slice(0, 4));
  const desde = Math.min(este, anio);
  const largo = Math.max(este + 5, anio, Number(datos.viaje.viaje.slice(0, 4))) - desde + 1;
  const opcion = (value, texto, elegida) => `<option value="${value}"${elegida ? ' selected' : ''}>${texto}</option>`;
  pone(caja, `<label class="ancho">${nombreCaja}mes<span class="elige"><select id="rec-${cual}-mes">${NOMBRES_MES.map((m) => opcion(m, nombreMes(`2000-${m}`), m === valor.slice(5, 7))).join('')}</select></span></label>
<label class="ancho">año<span class="elige"><select id="rec-${cual}-anio">${Array.from({ length: largo }, (_, i) => opcion(desde + i, desde + i, desde + i === anio)).join('')}</select></span></label>`);
}
const fechaPuesta = (cual) => (rec.forma === 'dia' ? $(`rec-${cual}-dia`).value : `${$(`rec-${cual}-anio`).value}-${$(`rec-${cual}-mes`).value}`);

function pintaForma(desde, hasta) {
  for (const button of $('rec-forma').children) button.setAttribute('aria-pressed', button.dataset.v === rec.forma);
  pideFecha('desde', desde);
  pideFecha('hasta', hasta);
  $('rec-hasta').hidden = !$('rec-con-fin').checked;
}

function abreRecordatorio(id = null) {
  const r = id ? datos.recordatorios[id] : { texto: '', desde: dia.slice(0, 7) };
  rec = { id, nuevo: id ?? nuevoId(), forma: esDia(r.desde) || (r.hasta && esDia(r.hasta)) ? 'dia' : 'mes' };
  $('recordatorio-titulo').textContent = id ? 'cambiar un recordatorio' : 'agregar un recordatorio';
  $('rec-guardar').textContent = id ? 'guardar cambio' : 'agregar';
  $('rec-borrar').hidden = !id;
  $('rec-texto').value = r.texto;
  $('rec-nota').value = r.nota ?? '';
  $('rec-texto').removeAttribute('aria-invalid');
  $('rec-con-fin').checked = Boolean(r.hasta);
  avisaRec('');
  if (rec.forma === 'dia') pintaForma(primero(r), ultimo(r));
  else pintaForma(r.desde, r.hasta ?? r.desde);
  $('hoja-recordatorio').showModal();
  // to change one, the keyboard of the phone can wait
  if (id) $('recordatorio-titulo').focus();
  else $('rec-texto').focus();
}
$('agregar').onclick = () => abreRecordatorio();
$('rec-forma').onclick = (event) => {
  const forma = event.target.closest('button')?.dataset.v;
  if (!forma || forma === rec.forma) return;
  const [desde, hasta] = ['desde', 'hasta'].map((cual) => fechaPuesta(cual) || dia);
  rec.forma = forma;
  if (forma === 'mes') pintaForma(desde.slice(0, 7), hasta.slice(0, 7));
  else pintaForma(primero({ desde }), ultimo({ desde: hasta }));
  avisaRec('');
};
$('rec-con-fin').onchange = () => {
  const con = $('rec-con-fin').checked;
  if (con && fechaPuesta('hasta') <= fechaPuesta('desde')) {
    const desde = fechaPuesta('desde') || dia;
    pideFecha('hasta', rec.forma === 'mes' ? sumarMes(desde, 1) : desde);
  }
  $('rec-hasta').hidden = !con;
  avisaRec('');
};
$('recordatorio').oninput = () => {
  $('rec-texto').removeAttribute('aria-invalid');
  if ($('rec-aviso').classList.contains('mal')) avisaRec('');
};

$('recordatorio').onsubmit = async (event) => {
  event.preventDefault();
  const boton = $('rec-guardar');
  if (boton.disabled) return;
  const { id, nuevo } = rec;
  const texto = $('rec-texto').value.trim();
  const nota = $('rec-nota').value.trim();
  const desde = fechaPuesta('desde');
  const hasta = $('rec-con-fin').checked ? fechaPuesta('hasta') : desde;
  const falla = !texto ? ['escribí qué hay que hacer.', 'rec-texto']
    : !desde ? ['elegí el día.', 'rec-desde-dia']
      : !hasta ? ['elegí hasta qué día.', 'rec-hasta-dia']
        : hasta < desde ? ['el final quedó antes que el principio.', rec.forma === 'dia' ? 'rec-hasta-dia' : 'rec-hasta-mes']
          : !id && Object.keys(datos.recordatorios ?? {}).length >= 100 ? ['ya hay 100. borren alguno para agregar otro.', 'rec-texto'] : null;
  if (falla) {
    avisaRec(falla[0], true);
    if (!texto) $('rec-texto').setAttribute('aria-invalid', 'true');
    $(falla[1]).focus();
    return;
  }
  const antes = id && datos.recordatorios[id];
  const recordatorio = { texto, desde, ...(nota && { nota }), ...(hasta !== desde && { hasta }) };
  let nuevos;
  boton.disabled = true;
  boton.classList.add('guardando');
  try {
    nuevos = await escribe({ type: 'recordatorio', id: nuevo, recordatorio });
  } catch (error) {
    if (!alCaer(error)) avisaRec('no se guardó. revisá la conexión y tocá de nuevo.', true);
    return;
  } finally {
    boton.disabled = false;
    boton.classList.remove('guardando');
  }
  $('hoja-recordatorio').close();
  recibe(nuevos, true);
  toast(id ? 'recordatorio cambiado.' : `anotado: ${cuandoEs(recordatorio)}.`, { type: 'recordatorio', id: nuevo, recordatorio: antes || null });
  const fila = $(`rec-${nuevo}`);
  if (!fila) return;
  fila.focus({ preventScroll: true });
  fila.closest('.rec').classList.add('recien');
  fila.scrollIntoView({ block: 'nearest' });
};
$('rec-borrar').onclick = async () => {
  const { id } = rec;
  const recordatorio = datos.recordatorios[id];
  $('hoja-recordatorio').close();
  if (await guardar({ type: 'recordatorio', id, recordatorio: null })) {
    $('agregar').focus({ preventScroll: true });
    toast('recordatorio borrado.', { type: 'recordatorio', id, recordatorio });
  }
};

/* ——— Each one ——— */

/** The others, for whoever joined. */
const van = () => [...PERSONAS, ...sumados().map((x) => x.q)].filter((q) => q !== yo);

/** The figures under the bar, told to whoever reads them. */
function renglones(q, k) {
  const { viaje } = datos;
  const di = yo ? ['te falta para el pasaje', 'juntás el pasaje', 'al viaje llegás con', 'no llegás con este plan'] : ['falta para el pasaje', 'junta el pasaje', 'al viaje llega con', 'no llega con este plan'];
  const proximo = cuentas.libres(q)[0];
  const pasaje = k.ya >= viaje.pasaje ? 'listo' : k.pas ? `${mesLargo(k.pas)}${k.pas > viaje.limite ? ', tarde' : ''}` : di[3];
  const dif = Math.round(k.dif);
  return `<ul class="datos">
<li><span>${di[0]}</span><strong>${k.ya >= viaje.pasaje ? 'ya está' : usd(viaje.pasaje - k.ya)}</strong></li>
<li><span>${di[1]}</span><strong>${pasaje}</strong></li>
<li><span>próximo aporte</span><strong>${proximo ? `${nombreMes(proximo)}, ${usd(cuentas.previsto(q, proximo))}<small>${pesos(cuentas.previsto(q, proximo) * viaje.dolar)}</small>` : 'no quedan meses'}</strong></li>
<li><span>contra lo previsto</span><strong>${dif ? `${usd(Math.abs(dif))} ${dif > 0 ? 'arriba' : 'abajo'}` : 'al día'}</strong></li>
<li><span>${di[2]}</span><strong>${usd(k.fin)}</strong></li></ul>`;
}

let cobertura = null;
/** The card of whoever joined. The bar and the list stay in place, so their changes can be seen. */
function lotuyo(k) {
  if (!$('mi-barra')) {
    $('gente').innerHTML = `<article id="mio"><div class="persona-cabeza" id="mi-cabeza"></div><p class="cifra" id="mi-cifra"></p>
<h4 class="cubre-titulo">hasta dónde llega tu plan</h4><div id="mi-barra"></div><div id="mi-lista"></div></article>
<div class="mi-lado"><article class="placa" id="mis-renglones"></article><article class="placa van" id="mis-otros"></article></div>`;
    cobertura = crearCobertura({
      barra: $('mi-barra'), lista: $('mi-lista'),
      async alTener(abrigo) {
        const op = (v) => ({ type: 'persona', quien: yo, campos: { abrigo: v } });
        if (await guardar(op(abrigo))) toast(abrigo ? 'listo, esa parte ya no se suma.' : 'listo, esa parte se suma de nuevo.', op(!abrigo));
      },
    });
  }
  $('mio').className = `placa persona ${tono(yo)}`;
  const d = cuentas.desglose(yo);
  pone($('mi-cabeza'), `${cara(yo)}<h3>${seguro(nombre(yo))}</h3>${vestirlo(yo)}`);
  pone($('mi-cifra'), `${usd(k.ya)} <small>de ${usd(d.cuesta)}</small>`);
  cobertura(d, suAlcance(k), { ya: k.ya });
  pone($('mis-renglones'), renglones(yo, k));
  pone($('mis-otros'), `<h3>van con vos</h3><ul>${van().map((q) => `<li>${cara(q)}<span>${seguro(nombre(q))}</span></li>`).join('')}</ul>`);
  tarjetas();
  $('veredicto').textContent = conTuPlan(suAlcance(k));
}

function gente(r) {
  const { viaje } = datos;
  for (const button of $('modo').children) button.setAttribute('aria-pressed', button.dataset.v === viaje.modo);
  if (yo) return lotuyo(r.c[yo]);
  pone($('gente'), PERSONAS.map((q) => {
    const k = r.c[q];
    return `<article class="placa persona ${tono(q)}">
<div class="persona-cabeza">${cara(q)}<h3>${seguro(nombre(q))}</h3>${vestirlo(q)}</div>
<p class="cifra">${usd(k.ya)} <small>de ${usd(k.meta)}</small></p>
<div class="avance"><span data-vars="--p:${Math.min(100, (k.ya / k.meta) * 100)}"></span><i data-vars="--p:${Math.min(100, (viaje.pasaje / k.meta) * 100)}"></i><b data-vars="--p:${Math.min(92, (viaje.pasaje / k.meta) * 100)}">pasaje</b></div>
${renglones(q, k)}</article>`;
  }).join(''));
  tarjetas();
  const total = r.c.a.sobra + r.c.b.sobra;
  const sobra = (n) => (n >= 0 ? `le sobran ${usd(n)}` : `le faltan ${usd(-n)}`);
  $('veredicto').textContent = comun()
    ? `con el plan de hoy, ${enGrupo() ? `entre ${dosNombres()}` : 'entre los dos'} ${total >= 0 ? `llegan y sobran ${usd(total)}` : `faltan ${usd(-total)}`} para cubrir ${enGrupo() ? 'lo suyo' : 'todo'}.`
    : `con el plan de hoy, a ${nombre('a')} ${sobra(r.c.a.sobra)} y a ${nombre('b')} ${sobra(r.c.b.sobra)}.`;
}
$('modo').onclick = (event) => {
  const modo = event.target.closest('button')?.dataset.v;
  if (modo && modo !== datos.viaje.modo) guardar({ type: 'viaje', campos: { modo } });
};

/* ——— The shop ——— */

const vestirlo = (q) => `<button type="button" class="boton vestirlo" id="vestir-${q}" data-vestir="${q}" aria-label="vestir a ${yo ? 'tu mono' : `el mono de ${seguro(nombre(q))}`}">vestir</button>`;
const tiendita = crearTiendita({
  $, pone, quieto, este: () => este(), tono, cara, escribe, recibe, alCaer, carga,
  recuerdo, ve: () => ({ datos, hoy: cuentas.hoy, mios: mios(), yo }),
});
$('gente').addEventListener('click', ({ target }) => {
  const q = target.closest('[data-vestir]')?.dataset.vestir;
  if (q) tiendita.abre(q);
});
// a shortcut for whoever touches the monkey itself; the buttons are the way for everybody
$('escena').addEventListener('click', ({ target }) => {
  const q = target.closest('[data-q]')?.dataset.q;
  if (datos && !escena.jugando && mios().includes(q)) tiendita.abre(q);
});

const muestraGanancia = crearGanancia({ el: $('gana'), escena: $('escena'), formulario: $('rapido'), quieto });
/** The coins of what was just saved, with the hug. The big show goes first: they wait for it to end. */
async function ganancia(q, antes) {
  const { hoy } = cuentas;
  const ahora = ganadas(datos, q, hoy);
  if (ahora <= antes) return;
  const motivos = { 50: 'por llegar a lo previsto', 100: 'por el mes', 150: 'por el mes y llegar a lo previsto', 200: 'por el mes y 3 seguidos', 250: 'por el mes, lo previsto y 3 seguidos' }[ahora - antes] ?? 'por la constancia';
  if (resumen().conViaje && recuerdo.lee('hito.viaje') !== 'si') await espera(2600);
  else await espera(quieto.matches ? 200 : 650);
  while (escena.jugando) await espera(400);
  if (datos && !document.querySelector('dialog[open]')) muestraGanancia({ q, antes, ahora, motivos });
}

/* ——— What if we put in more ——— */

/* Figures that move to their new value instead of jumping. Each one has a key, to know where it was. */
const enPantalla = new Map();
const FORMAS = { usd, pesos };
const vivo = (key, n, forma = 'usd') => `<span data-k="${key}" data-n="${n}" data-f="${forma}">${FORMAS[forma](enPantalla.get(key) ?? n)}</span>`;
let andando = 0;
function mueveCifras() {
  cancelAnimationFrame(andando);
  const lista = [...document.querySelectorAll('.mas [data-k]')].map((el) => {
    const hasta = Number(el.dataset.n);
    return { el, hasta, desde: enPantalla.get(el.dataset.k) ?? hasta };
  });
  const escribe = (parte) => {
    for (const { el, desde, hasta } of lista) {
      const n = desde + (hasta - desde) * parte;
      enPantalla.set(el.dataset.k, n);
      el.textContent = FORMAS[el.dataset.f](n);
    }
  };
  if (quieto.matches || document.hidden) return escribe(1);
  const inicio = performance.now();
  (function paso(ahora) {
    const x = Math.min(1, Math.max(0, (ahora - inicio) / 420));
    escribe(1 - (1 - x) ** 3);
    if (x < 1) andando = requestAnimationFrame(paso);
  })(inicio);
}

/** What someone puts in per month, a line for each stretch of equal months. Pesos bring their dollars. */
function porMes(q, cual, con) {
  const grupos = cuentas.porMes(q, con);
  return grupos.map((g, i) => {
    const key = `${cual}.${q}.${i}`;
    const forma = g.c === 'ARS' ? 'pesos' : 'usd';
    const plata = g.varia
      ? `entre ${vivo(`${key}.min`, g.min, forma)} y ${vivo(`${key}.max`, g.max, forma)}`
      : vivo(key, g.v, forma);
    const dolares = g.c !== 'ARS' ? '' : g.varia
      ? ` (entre ${vivo(`${key}.usdmin`, g.usdMin)} y ${vivo(`${key}.usdmax`, g.usdMax)})`
      : ` (${vivo(`${key}.usd`, g.usd)})`;
    return `<li><strong>${plata}</strong>${dolares} ${cuando(g, grupos)}</li>`;
  }).join('');
}

/** The sum of the trip, line by line. `q` is one person, or 'com' for the fund. */
function suma(q, r) {
  const junta = q === 'com';
  const n = (campo) => vivo(`suma.${q}.${campo}`, r[campo]);
  const { pasaje } = datos.viaje;
  // for whoever joined, the trip and the money for the unexpected are two different things
  const { resto } = yo ? { resto: r.costo - pasaje } : cuentas;
  const { deImprevistos = 0 } = r;
  // told to them, to the two of them, or about one of them
  const [llega, tiene, va, falta, queda, cubre, aparto] = junta
    ? ['llegan', 'tienen', 'van', 'les faltan', 'les quedan', 'cubren', 'apartaron']
    : yo ? ['llegás', 'tenés', 'vas', 'te faltan', 'te quedan', 'cubrís', 'apartaste'] : ['llega', 'tiene', 'va', 'le faltan', 'le quedan', 'cubre', 'apartó'];
  const fila = (texto, cifra, nota = '', clase = '') =>
    `<li class="${clase}"><span>${texto}${nota && `<small>${nota}</small>`}</span><strong>${cifra}</strong></li>`;
  const [a, b] = PERSONAS.map((p) => r.partes[p]);
  const cada = !junta ? '' : a === b ? `, ${usd(a)} cada uno` : `: ${seguro(nombre('a'))} ${usd(a)} y ${seguro(nombre('b'))} ${usd(b)}`;
  const filas = [
    fila(`${llega} al viaje con`, n('fin'), `${r.ya ? `${n('ya')} que ya ${tiene} y ` : ''}${n('pone')} que ${va} a poner hasta el viaje`),
    fila(junta ? `el viaje de ${enGrupo() ? seguro(dosNombres()) : 'los dos'} cuesta` : 'el viaje cuesta', `− ${n('costo')}`, `${junta ? 'por persona, ' : ''}${usd(pasaje)} el pasaje y ${usd(resto)} alojamiento, trenes, comida y demás`),
    ...(deImprevistos && r.queda > 0 ? [fila('para imprevistos', `− ${n('imprevistos')}`, 'por si algo sale más caro')] : []),
    r.falta
      ? fila(falta, n('falta'), '', 'queda falta')
      : deImprevistos && !r.queda ? fila(queda, n('imprevistos'), r.imprevistos < deImprevistos ? `para imprevistos, de ${usd(deImprevistos)} que conviene tener` : 'para imprevistos', 'queda')
      : fila(queda, n('queda'), `para gastar en japón${cada}`, 'queda'),
  ];
  const notas = [];
  if (r.falta) {
    notas.push(r.alcanza ? `con un extra de ${usd(r.alcanza)} por mes${junta ? ' cada uno' : ''} ${cubre} el viaje.` : 'ya no quedan meses para sumar.');
    if (r.apartado && !yo) notas.push(`además ${aparto} ${usd(r.apartado)} para compras, que tampoco están cubiertos.`);
  } else {
    if (r.imprevistos < deImprevistos) notas.push(`te alcanza para el viaje.${r.alcanza ? ` con un extra de ${usd(r.alcanza)} por mes cubrís también los imprevistos.` : ''}`);
    if (r.faltaApartado) notas.push(`para los ${usd(r.apartado)} de compras que ${aparto} en las metas todavía faltan ${usd(r.faltaApartado)}.`);
    else if (r.apartado) notas.push(`ahí ya están los ${usd(r.apartado)} de compras que ${aparto} en las metas.`);
  }
  return `<ul>${filas.join('')}</ul>${notas.map((x) => `<p>${x}</p>`).join('')}`;
}

/** When the tickets are paid, if the extra brings that forward. */
function pasajeAntes(quien, antes, ahora) {
  if (!ahora || ahora === antes) return '';
  if (!antes) return `${quien} en ${mesLargo(ahora)}.`;
  const mismoAnio = antes.slice(0, 4) === ahora.slice(0, 4);
  return `${quien} en ${mismoAnio ? nombreMes(ahora) : mesLargo(ahora)} en vez de ${mesLargo(antes)}.`;
}

function masExtra() {
  const base = cada((q) => cuentas.persona(q));
  const con = cada((q) => cuentas.persona(q, extra[q]));
  for (const q of mios()) {
    const range = $(`extra-${q}`);
    const libres = cuentas.libres(q).length;
    range.value = extra[q];
    range.disabled = !libres;
    range.style.setProperty('--v', (extra[q] / range.max) * 100);
    range.setAttribute('aria-valuetext', `${usd(extra[q])} más por mes`);
    pone($(`extra-${q}-texto`), `<b>${seguro(nombre(q))}</b> <span><strong>+ ${usd(extra[q])}</strong> por mes${extra[q] ? ` (${pesos(extra[q] * datos.viaje.dolar)})` : ''}</span>`);
    const pasaje = comun() ? '' : pasajeAntes(yo ? 'juntás el pasaje' : 'junta el pasaje', base[q].pas, con[q].pas);
    pone($(`comparo-${q}`), !libres ? `<p>ya no ${yo ? 'te' : 'le'} quedan meses para poner.</p>` : `
<div><h4>hoy, según el plan</h4><ul>${porMes(q, 'hoy', 0)}</ul></div>
<div class="con-extra"><h4>con el extra</h4>${extra[q]
    ? `<ul>${porMes(q, 'con', extra[q])}</ul>`
    : '<p>mové la barra y acá ves cuánto sería.</p>'}</div>
${extra[q] ? `<p class="efecto">son ${vivo(`mas.${q}`, extra[q] * libres)} más en total. ${pasaje}</p>` : ''}`);
    pone($(`suma-${q}`), comun() ? '' : suma(q, cuentas.reparto(q, extra[q])));
  }
  if (comun()) {
    const cuandoHay = (k) => cuentas.meses.find((mes) => cuentas.hayPasajes(k.a.ac[mes], k.b.ac[mes]));
    const pasajes = pasajeAntes(enGrupo() ? 'juntan sus dos pasajes' : 'juntan los dos pasajes', cuandoHay(base), cuandoHay(con));
    pone($('suma-com'), `<h3>${enGrupo() ? `entre ${seguro(dosNombres())}` : 'entre los dos'}</h3>${suma('com', cuentas.reparto(PERSONAS, extra))}${pasajes && `<p>${pasajes}</p>`}`);
  } else pone($('suma-com'), '');
  mueveCifras();
  $('usar').disabled = !mios().some((q) => extra[q] && cuentas.libres(q).length);
  $('cero').disabled = !mios().some((q) => extra[q]);
}
/** For screen readers, once the bar is let go: what changed, in one go. */
function cuentaExtra() {
  const dice = (r, quien, llega, falta, queda) => `${quien} ${llega} al viaje con ${usd(r.fin)} y ${r.falta ? `${falta} ${usd(r.falta)}` : `${queda} ${usd(r.queda)}`}.`;
  $('resultado').textContent = comun()
    ? dice(cuentas.reparto(PERSONAS, extra), enGrupo() ? `entre ${dosNombres()}` : 'entre los dos', 'llegan', 'les faltan', 'les quedan')
    : yo ? `con ese extra ${enUnaLinea(alcance(cuentas.desglose(yo), cuentas.persona(yo, extra[yo]).fin, datos.personas[yo].compras), true)}`
      : PERSONAS.map((q) => dice(cuentas.reparto(q, extra[q]), nombre(q), 'llega', 'le faltan', 'le quedan')).join(' ');
}
$('cero').onclick = () => {
  extra = cada(() => 0);
  masExtra();
  cuentaExtra();
};

/** The plan as it is now in those months, to be able to go back. */
const planActual = (q, lista) => Object.fromEntries(lista.map((mes) => [mes, { ...(datos.plan[q][mes] ?? { v: 0, c: 'USD' }) }]));

$('usar').onclick = async () => {
  const antes = {};
  const nuevo = {};
  for (const q of mios()) {
    const libres = cuentas.libres(q);
    if (!extra[q] || !libres.length) continue;
    antes[q] = planActual(q, libres);
    nuevo[q] = Object.fromEntries(Object.entries(antes[q]).map(([mes, entry]) => [mes, cuentas.conExtra(entry, extra[q])]));
  }
  $('usar').disabled = true;
  if (await guardar({ type: 'plan', meses: nuevo })) {
    extra = cada(() => 0);
    toast('plan actualizado.', { type: 'plan', meses: antes });
  }
  if (datos) masExtra();
};

/* ——— Month by month ——— */

function meses(r) {
  const { viaje, personas } = datos;
  const maximo = Math.max(1, ...cuentas.meses.flatMap((mes) => mios().flatMap((q) => [cuentas.previsto(q, mes), cuentas.aportado(q, mes)])));
  const inicial = mios().reduce((sum, q) => sum + personas[q].inicial, 0);
  const suma = (mes) => mios().reduce((sum, q) => sum + r.c[q].ac[mes], 0);
  const hay = (mes) => (yo ? r.c[yo].ac[mes] >= viaje.pasaje : cuentas.hayPasajes(r.c.a.ac[mes], r.c.b.ac[mes]));
  // with more people, these are only the figures of the two of them, and it has to say so
  const quienes = enGrupo() && !yo ? `${seguro(dosNombres())} ` : '';
  const [arrancan, terminan, conQue, yaTienen] = yo
    ? ['arrancás', 'terminás', 'con el pasaje', 'acá ya tenés la plata del pasaje']
    : [`${quienes}arrancan`, `${quienes}terminan`, quienes ? 'con sus pasajes' : 'con los pasajes', quienes ? `acá ${quienes}ya tienen la plata de sus pasajes` : 'acá ya tienen la plata de los dos pasajes'];
  const anios = Map.groupBy ? Map.groupBy(cuentas.meses, (mes) => mes.slice(0, 4)) : cuentas.meses.reduce((map, mes) => map.set(mes.slice(0, 4), [...(map.get(mes.slice(0, 4)) ?? []), mes]), new Map());
  if (!abiertos.size) abiertos.add((cuentas.meses.find(cuentas.abierto) ?? cuentas.meses.at(-1)).slice(0, 4));

  let conPasajes = false;
  let html = inicial ? `<p class="arranque">${arrancan} con ${usd(inicial)}${yo ? '' : `: ${PERSONAS.filter((q) => personas[q].inicial).map((q) => `${seguro(nombre(q))} ${usd(personas[q].inicial)}`).join(' y ')}`}.</p>` : '';
  for (const [anio, lista] of anios) {
    let filas = '';
    let nota = '';
    for (const mes of lista) {
      const celdas = mios().map((q) => {
        const real = cuentas.aportado(q, mes);
        const prev = cuentas.previsto(q, mes);
        const texto = real ? `<b>${usd(real)}</b> <em>de ${numero(Math.round(prev))}</em>` : cuentas.abierto(mes) ? `${usd(prev)} <em>previsto</em>` : '<em>sin anotar</em>';
        return `<span class="celda ${tono(q)}">${yo ? '' : `${seguro(nombre(q))} `}${texto}<i data-vars="--prev:${(prev / maximo) * 100};--real:${(real / maximo) * 100}"></i></span>`;
      }).join('');
      filas += `<button type="button" class="mes" id="mes-${mes}" data-mes="${mes}"><b>${nombreMes(mes)}</b>${celdas}<span class="total">${usd(suma(mes))}</span></button>`;
      if (!conPasajes && hay(mes)) {
        conPasajes = true;
        nota = `, ${conQue} desde ${nombreMes(mes)}`;
        filas += `<p class="marca-mes">${yaTienen}</p>`;
      }
      if (mes === viaje.limite) filas += `<p class="marca-mes">desde acá conviene tenerla lista: los pasajes salen a la venta cerca de ${nombreMes(sumarMes(mes, 1))}</p>`;
    }
    if (lista.at(-1) === cuentas.meses.at(-1)) filas += `<p class="marca-mes">${mesLargo(viaje.viaje)}: japón</p>`;
    const fin = suma(lista.at(-1));
    html += `<details class="placa anio" data-anio="${anio}"${abiertos.has(anio) ? ' open' : ''}><summary id="anio-${anio}"><b>${anio}</b><span>${terminan} con ${usd(fin)}${nota}</span></summary><div class="filas">${filas}</div></details>`;
  }
  pone($('meses'), html);
}
$('meses').addEventListener('toggle', ({ target }) => {
  if (!target.isConnected || !target.dataset.anio) return;
  abiertos[target.open ? 'add' : 'delete'](target.dataset.anio);
  if (!abiertos.size) abiertos.add('ninguno');
}, true);
$('meses').onclick = (event) => {
  const mes = event.target.closest('[data-mes]')?.dataset.mes;
  if (!mes) return;
  mesAbierto = mes;
  $('siguientes').checked = false;
  $('detalle-titulo').textContent = mesLargo(mes);
  for (const q of mios()) {
    const { v, c } = datos.plan[q][mes] ?? { v: 0, c: 'USD' };
    $(`prev-${q}`).value = numero(v, 2);
    $(`prev-${q}`).removeAttribute('aria-invalid');
    $(`prev-${q}-texto`).textContent = `previsto${yo ? '' : ` de ${nombre(q)}`}, ${c === 'ARS' ? 'pesos' : 'usd'}`;
  }
  anotados();
  $('detalle').showModal();
};

function anotados() {
  const lista = cuentas.lista.filter((x) => x.mes === mesAbierto);
  pone($('anotados'), lista.length
    ? lista.map((x) => `<div class="anotado ${tono(x.quien)}"><span>${yo ? '' : `<strong>${seguro(nombre(x.quien))}</strong>`} ${x.moneda === 'ARS' ? `${pesos(x.monto)} (${usd(x.usd)})` : usd(x.usd)}</span><span class="acciones"><button type="button" class="boton" data-corregir="${x.id}">corregir</button><button type="button" class="boton callado" data-borrar="${x.id}">borrar</button></span>${cuentas.pareceDeAntes(x) ? `<p class="pista">es mucho más que lo previsto. <button type="button" class="enlace" data-pasar="${x.id}">¿ya lo ${yo ? 'tenías' : 'tenían'}? pasalo al saldo inicial</button></p>` : ''}</div>`).join('')
    : '<p>todavía no hay aportes anotados en este mes.</p>');
}
$('detalle').onclose = () => { mesAbierto = null; };
$('anotados').onclick = async (event) => {
  const boton = event.target.closest('button');
  const { corregir, borrar, pasar } = boton?.dataset ?? {};
  if (pasar) {
    const original = datos.aportes[pasar];
    boton.disabled = true;
    if (await guardar({ type: 'mover', id: pasar })) {
      $('detalle').close();
      avisaMovido(pasar, original);
    }
    boton.disabled = false;
    return;
  }
  const id = corregir ?? borrar;
  if (!id) return;
  const aporte = datos.aportes[id];
  $('detalle').close();
  if (corregir) return abreAporte({ ...aporte, id });
  if (await guardar({ type: 'aporte', id, aporte: null })) toast('aporte borrado.', { type: 'aporte', id, aporte: sinUsd(aporte) });
};
function avisaMovido(id, { quien: de, mes }) {
  const { quien, usd: sumado } = datos.movidos[id];
  const libre = cuentas.libres(de).includes(mes) ? ` ${nombreMes(mes)} vuelve a lo previsto.` : '';
  toast(`${usd(sumado)} pasaron ${alSaldo(quien)}.${libre}`, { type: 'devolver', id });
}
const sinUsd = ({ usd: _, ...aporte }) => aporte;

$('anotar-mes').onclick = () => {
  const mes = mesAbierto;
  $('detalle').close();
  abreAporte({ mes });
};
$('previsto').onsubmit = async (event) => {
  event.preventDefault();
  const lista = $('siguientes').checked ? cuentas.meses.filter((mes) => mes >= mesAbierto) : [mesAbierto];
  const antes = {};
  const nuevo = {};
  for (const q of mios()) {
    const v = leerNumero($(`prev-${q}`).value);
    if (!(v >= 0)) {
      $(`prev-${q}`).setAttribute('aria-invalid', 'true');
      $(`prev-${q}`).focus();
      return;
    }
    const c = datos.plan[q][mesAbierto]?.c ?? 'USD';
    antes[q] = planActual(q, lista);
    nuevo[q] = Object.fromEntries(lista.map((mes) => [mes, { v, c }]));
  }
  $('detalle').close();
  if (await guardar({ type: 'plan', meses: nuevo })) toast('plan actualizado.', { type: 'plan', meses: antes });
};

/* ——— Logging money ——— */

const YA = 'ya';                       // in place of a month: savings from before, for the starting balance
const opcionesMes = () =>
  `<option value="${YA}">ya lo tenía</option>${cuentas.meses.map((m) => `<option value="${m}">${mesLargo(m)}</option>`).join('')}`;
const este = () => yo ?? (recuerdo.lee('quien') === 'b' ? 'b' : 'a');
const monedaDe = (q, mes) => datos.plan[q][mes]?.c ?? 'USD';

const aviso = avisaEn('aviso');
const nota = avisaEn('rapido-nota');

/** What is being typed, in words: its dollars and where it goes. */
function enPalabras({ id, quien, mes, monto, moneda, dolar }) {
  const son = moneda === 'ARS' && monto > 0 && dolar > 0 ? `son ${usd(monto / dolar)}` : '';
  if (mes === YA && id) return `${son && `${son}. `}sale de ${nombreMes(datos.aportes[id]?.mes ?? form.mesDe)} y pasa ${alSaldo(quien)}.`;
  if (mes === YA) return son ? `${son}, ${alSaldo(quien)}.` : `va ${alSaldo(quien)}.`;
  return son && `${son}.`;
}

let pendiente = null;                  // a starting balance that was sent and got no answer
/** Adds to the balance as it is now on the server, not as this page last saw it. */
async function sumaInicial(aporte) {
  const { quien } = aporte;
  const actual = (await llamar()).datos.personas[quien].inicial;
  // if the last try did go in, this one takes its place instead of adding twice
  const base = pendiente?.quien === quien && pendiente.hasta === actual ? pendiente.base : actual;
  const hasta = sumarInicial(base, aporte);
  pendiente = { quien, base, hasta };
  const result = await llamar({ type: 'persona', quien, campos: { inicial: hasta } });
  pendiente = null;
  return { ...result, sumado: hasta - base };
}

/**
 * Saves what either form holds and gives the payoff. On failure the form keeps everything.
 * `ui`: the button, how to tell, the field of each mistake, and what to do once it is in.
 */
async function anota({ id, nuevo, ...aporte }, { boton, avisa, campo, alEntrar }) {
  if (boton.disabled) return;
  const falla = !(aporte.monto > 0) ? ['monto', 'escribí un monto mayor que cero.']
    : aporte.moneda === 'ARS' && !(aporte.dolar > 0) ? ['dolar', 'escribí a cuánto está el dólar.'] : null;
  for (const el of Object.values(campo)) el.removeAttribute('aria-invalid');
  if (falla) {
    avisa(falla[1], true);
    campo[falla[0]].setAttribute('aria-invalid', 'true');
    campo[falla[0]].focus();
    return;
  }
  if (aporte.moneda !== 'ARS') delete aporte.dolar;
  const { quien, mes } = aporte;
  const antes = id && datos.aportes[id];
  const mueve = id && mes === YA;      // it was logged in a month, and goes to the starting balance
  const conFoco = document.activeElement;
  let sumado;
  let nuevos;
  boton.disabled = true;
  boton.classList.add('guardando');
  try {
    const { mes: _, ...plata } = aporte;
    nuevos = await escribe(mueve ? { type: 'mover', id, aporte: plata } : mes !== YA ? { type: 'aporte', id: nuevo, aporte } : async () => {
      const result = await sumaInicial(aporte);
      sumado = result.sumado;
      return result;
    });
  } catch (error) {
    if (!alCaer(error)) avisa(error.status === 409 ? YA_NO_ESTA : 'no se guardó. revisá la conexión y tocá de nuevo.', true);
    if (error.status === 409) carga();
    return;
  } finally {
    boton.disabled = false;
    boton.classList.remove('guardando');
    // a disabled button loses the focus; and leaving the amount puts the phone's keyboard away
    if (conFoco === boton || conFoco === campo.monto) boton.focus({ preventScroll: true });
  }
  const monedasAntes = ganadas(datos, quien, cuentas.hoy);
  alEntrar();
  // back to the pool first: the best part is seeing the water go up
  await arriba();
  recibe(nuevos, Boolean(id));
  ganancia(quien, monedasAntes);
  if (mueve) return avisaMovido(id, nuevos.movidos[id].aporte);
  const avisaListo = antes ? toast : trasElAbrazo;
  if (mes === YA) {
    avisaListo(`${usd(sumado)} más ${alSaldo(quien)}. ahora ${yo ? 'arrancás' : 'arranca'} con ${usd(nuevos.personas[quien].inicial)}.`, async () => {
      const actual = (await llamar()).datos.personas[quien].inicial;
      return llamar({ type: 'persona', quien, campos: { inicial: sumarInicial(actual, { monto: -sumado, moneda: 'USD' }) } });
    });
  } else avisaListo(`${yo ? 'anotado' : nombre(quien)}: ${usd(nuevos.aportes[nuevo].usd)} en ${nombreMes(mes)}.${!antes && mes > cuentas.hoy ? ' las monedas llegan con ese mes.' : ''}`, { type: 'aporte', id: nuevo, aporte: antes ? sinUsd(antes) : null });
}

/* the short form, in the hero */

const enRapido = () => ({
  nuevo: rapido.nuevo, quien: rapido.quien, mes: rapido.mes, moneda: rapido.moneda,
  monto: leerNumero($('rapido-monto').value), dolar: datos.viaje.dolar,
});
const yaEntro = () => Boolean(datos.aportes[rapido.nuevo]) || Boolean(pendiente && datos.personas[pendiente.quien].inicial === pendiente.hasta);

/** Ready for the next one: the month and the currency go back to what the plan suggests. */
function vaciaRapido() {
  pendiente = null;
  Object.assign(rapido, { nuevo: null, mesFijo: false, monedaFija: false });
  $('rapido-monto').value = '';
}

function pintaRapido() {
  rapido.quien ??= este();
  rapido.nuevo ??= nuevoId();          // the same id on every try, as in the sheet
  if (!rapido.mesFijo || (rapido.mes !== YA && !cuentas.meses.includes(rapido.mes))) rapido.mes = cuentas.sugerido(rapido.quien);
  if (!rapido.monedaFija && !$('rapido-monto').value) rapido.moneda = monedaDe(rapido.quien, rapido.mes);
  pone($('rapido-quien'), mios().map((q) => `<button type="button" id="rapido-${q}" class="${tono(q)}" data-v="${q}" aria-pressed="${q === rapido.quien}">${cara(q)}<span>${seguro(nombre(q))}</span></button>`).join(''));
  for (const button of $('rapido-moneda').children) button.setAttribute('aria-pressed', button.dataset.v === rapido.moneda);
  if ($('rapido-mes').dataset.meses !== cuentas.meses.join()) {
    pone($('rapido-mes'), opcionesMes());
    $('rapido-mes').dataset.meses = cuentas.meses.join();
  }
  $('rapido-mes').value = rapido.mes;
  notaRapido();
}
function notaRapido() {
  const { quien, mes, moneda, monto } = enRapido();
  const plan = mes === YA ? null : datos.plan[quien][mes];
  const previsto = plan?.v && !(monto > 0) ? `previsto: ${plan.c === 'ARS' ? pesos(plan.v) : usd(plan.v)}.` : '';
  $('rapido-monto').removeAttribute('aria-invalid');
  nota(enPalabras(enRapido()) || previsto);
  $('rapido-dolar').hidden = moneda !== 'ARS';
}
$('rapido-quien').onclick = (event) => {
  const q = event.target.closest('button')?.dataset.v;
  if (!q) return;
  rapido.quien = q;
  pintaRapido();
};
$('rapido-moneda').onclick = (event) => {
  const moneda = event.target.closest('button')?.dataset.v;
  if (!moneda) return;
  Object.assign(rapido, { moneda, monedaFija: true });
  pintaRapido();
};
$('rapido-mes').onchange = (event) => {
  Object.assign(rapido, { mes: event.target.value, mesFijo: true });
  pintaRapido();
};
$('rapido-monto').oninput = notaRapido;
$('rapido-dolar').onclick = () => {
  abreAporte({ ...enRapido(), deRapido: true });
  $('cambio').select();
};
$('rapido').onsubmit = (event) => {
  event.preventDefault();
  anota(enRapido(), {
    boton: $('rapido-guardar'),
    avisa: nota,
    campo: { monto: $('rapido-monto') },
    alEntrar: vaciaRapido,
  });
};
// one way in at a time: the button of the bar shows up when the form is out of sight
new IntersectionObserver(([{ isIntersecting }]) => $('anotar').classList.toggle('fuera', isIntersecting), { rootMargin: '-70px 0px 0px' }).observe($('rapido'));

/* the full sheet */

function pintaAporte() {
  pone($('quien'), botones(form.quien));
  for (const button of $('moneda').children) button.setAttribute('aria-pressed', button.dataset.v === form.moneda);
  $('cambio-caja').hidden = form.moneda !== 'ARS';
  equivale();
}
const enHoja = () => ({
  id: form.id, nuevo: form.nuevo, quien: form.quien, moneda: form.moneda,
  mes: $('mes').value, monto: leerNumero($('monto').value), dolar: leerNumero($('cambio').value),
});
const equivale = () => aviso(enPalabras(enHoja()));

function abreAporte({ id = null, nuevo, quien, mes, monto, moneda, dolar, deRapido = false } = {}) {
  form = { id, quien: quien ?? este(), mesFijo: Boolean(mes), mesDe: mes, deRapido };
  const elegido = mes ?? cuentas.sugerido(form.quien);
  form.moneda = moneda ?? monedaDe(form.quien, elegido);
  form.nuevo = id ?? nuevo ?? nuevoId();   // the same id on every try: a retry never counts twice
  $('hoja-titulo').textContent = id ? 'corregir un aporte' : 'anotar un aporte';
  $('guardar').textContent = id ? 'guardar cambio' : 'anotar';
  $('monto').value = monto ? numero(monto, 2) : '';
  $('cambio').value = numero(dolar ?? datos.viaje.dolar, 2);
  pone($('mes'), opcionesMes());
  $('mes').value = elegido;
  pintaAporte();
  $('hoja').showModal();
  $('monto').focus();
}
$('anotar').onclick = () => abreAporte();
$('quien').onclick = (event) => {
  const q = event.target.closest('button')?.dataset.v;
  if (!q) return;
  form.quien = q;
  if (!form.mesFijo) $('mes').value = cuentas.sugerido(q);
  if (!form.id && !$('monto').value) form.moneda = monedaDe(q, $('mes').value);
  pintaAporte();
};
$('moneda').onclick = (event) => {
  const moneda = event.target.closest('button')?.dataset.v;
  if (!moneda) return;
  form.moneda = moneda;
  pintaAporte();
};
$('mes').onchange = () => {
  form.mesFijo = true;
  equivale();
};
$('monto').oninput = equivale;
$('cambio').oninput = equivale;

$('aporte').onsubmit = (event) => {
  event.preventDefault();
  anota(enHoja(), {
    boton: $('guardar'),
    avisa: aviso,
    campo: { monto: $('monto'), dolar: $('cambio') },
    alEntrar() {
      if (form.deRapido) vaciaRapido();
      $('hoja').close();
    },
  });
};

for (const button of document.querySelectorAll('[data-cerrar]')) button.onclick = () => button.closest('dialog').close();
for (const dialog of document.querySelectorAll('.hoja')) {
  dialog.addEventListener('click', (event) => {
    if (event.target !== dialog || dialog.id === 'presentacion') return;
    const box = dialog.getBoundingClientRect();
    if (event.clientY < box.top || event.clientY > box.bottom || event.clientX < box.left || event.clientX > box.right) dialog.close();
  });
  // the toast may be living in a sheet that closes
  dialog.addEventListener('close', () => dialog.contains($('toast')) && document.body.append($('toast')));
}

/* ——— Goals and data ——— */

const CAMPOS = [
  ['a', 'nombre', 'nombre del mono de la vincha'],
  ['b', 'nombre', 'nombre de la mona de la flor'],
  ['viaje', 'pasaje', 'pasaje, usd', 'ida y vuelta, por persona'],
  ['viaje', 'resto', 'resto del viaje, usd', 'alojamiento, trenes, comida, seguro e imprevistos'],
  ['a', 'compras', 'compras'],
  ['b', 'compras', 'compras'],
  ['a', 'inicial', 'saldo inicial'],
  ['b', 'inicial', 'saldo inicial'],
  ['viaje', 'dolar', 'dólar mep, en pesos', 'actualícenlo cuando se mueva'],
  ['viaje', 'limite', 'pasajes listos para'],
  ['viaje', 'viaje', 'mes en que viajan', 'el último aporte entra ese mes, antes de salir'],
];
const deDonde = (de) => (de === 'viaje' ? datos.viaje : datos.personas[de]);
/** What can be changed here: a newcomer, their own; and the lodging for three or four only when they are that many. */
function camposAca() {
  if (yo) return [[yo, 'nombre', 'tu nombre'], [yo, 'inicial', 'tu saldo inicial, usd', 'lo que ya tenías antes de empezar'], [yo, 'compras', 'para tus compras, usd', 'se suma a lo que cuesta tu viaje. solo lo ves vos']];
  if (!enGrupo()) return CAMPOS;
  const i = CAMPOS.findIndex(([, campo]) => campo === 'resto');
  return CAMPOS.toSpliced(i + 1, 0, ['viaje', `resto${somos()}`, `resto siendo ${cuantos(somos())}, usd`, 'por persona. si no lo tocan, es igual al anterior']);
}
// what is not set for that many is the same as for two
const valorDe = (de, campo) => deDonde(de)[campo] ?? (campo.startsWith('resto') ? datos.viaje.resto : undefined);

function metas() {
  const caja = $('metas');
  const lista = camposAca();
  const firma = lista.map(([de, campo]) => `${de}.${campo}`).join();
  if (yo) {
    const { pasaje, cuesta, imprevistos } = cuentas.desglose(yo);
    $('metas-ayuda').textContent = `tu viaje cuesta ${usd(pasaje)} de pasaje y ${usd(cuesta - pasaje)} de alojamiento, trenes, comida y demás.${imprevistos ? ` aparte van ${usd(imprevistos)} para imprevistos.` : ''} son estimados.`;
  }
  if (!yo) $('metas-ayuda').textContent = `los montos del viaje son estimados y por persona. al cambiar uno se recalcula todo para los ${cuantos(somos())}.`;
  if (caja.dataset.firma !== firma) {
    caja.dataset.firma = firma;
    const opciones = Array.from({ length: 59 }, (_, i) => sumarMes(datos.viaje.inicio, i + 1));
    caja.innerHTML = lista.map(([de, campo, texto, nota]) => {
      const id = `campo-${de}-${campo}`;
      const control = campo === 'limite' || campo === 'viaje'
        ? `<span class="elige"><select id="${id}">${opciones.map((mes) => `<option value="${mes}">${mesLargo(mes)}</option>`).join('')}</select></span>`
        : `<input id="${id}" ${campo === 'nombre' ? 'maxlength="24"' : 'inputmode="decimal"'} autocomplete="off" />`;
      return `<label><span>${texto}</span>${control}${nota ? `<small>${nota}</small>` : ''}</label>`;
    }).join('');
    for (const [de, campo] of lista) $(`campo-${de}-${campo}`).onchange = (event) => cambiaCampo(de, campo, event.target);
  }
  for (const [de, campo, texto] of lista) {
    const input = $(`campo-${de}-${campo}`);
    if (!yo && de !== 'viaje' && campo !== 'nombre') input.closest('label').firstElementChild.textContent = `${texto} de ${nombre(de)}, usd`;
    if (document.activeElement !== input) muestraCampo(input, valorDe(de, campo));
  }
  $('invitar').hidden = Boolean(yo) || Object.keys(datos.grupo?.otros ?? {}).length >= 2;
}
const muestraCampo = (input, value) => { input.value = typeof value === 'number' ? numero(value, 2) : value; };

async function cambiaCampo(de, campo, input) {
  const antes = valorDe(de, campo);
  let value = input.value.trim();
  if (typeof antes === 'number') value = leerNumero(value);
  const vale = typeof antes === 'number' ? value >= 0 && !(value === 0 && (campo === 'dolar' || campo === 'pasaje')) : value !== '';
  if (!vale || value === antes) return muestraCampo(input, antes);
  const op = (v) => (de === 'viaje' ? { type: 'viaje', campos: { [campo]: v } } : { type: 'persona', quien: de, campos: { [campo]: v } });
  const deshace = op(deDonde(de)[campo] ?? null);
  const ok = await guardar(op(/^resto\d/.test(campo) && value === datos.viaje.resto ? null : value));
  if (datos && $(input.id)) muestraCampo($(input.id), valorDe(de, campo));
  if (ok) toast('guardado.', deshace);
}

/* ——— Inviting, and who joined: only the owners get here ——— */

function tarjetas() {
  const otros = yo ? [] : Object.entries(datos.grupo?.otros ?? {});
  $('sumados').hidden = !otros.length;
  pone($('sumados'), otros.map(([q, x]) => `<article class="placa sumado">${x.pendiente ? '<i class="lugar-vacio"></i>' : cara(q)}
<div><h3>${x.pendiente ? 'un lugar guardado' : seguro(x.nombre)}</h3><p>${x.pendiente ? 'la invitación todavía no se usó.' : 'ya está en la pileta.'}</p></div>
<div class="acciones"><button type="button" class="boton" id="link-${q}" data-link="${q}">hacer un link nuevo</button><button type="button" class="boton callado" id="sacar-${q}" data-sacar="${q}">${x.pendiente ? 'cancelar la invitación' : 'sacar del viaje'}</button></div></article>`).join(''));
}

let alAceptar = null;
/** The sheet for all of it: what is about to happen, and one button that does it. */
function preguntaInvitar({ titulo, textos, boton, peligro = false, hace }) {
  $('invitar-titulo').textContent = titulo;
  pone($('invitar-cuerpo'), `${textos.map((x) => `<p>${x}</p>`).join('')}<p class="aviso" id="invitar-aviso" role="status"></p>
<div class="acciones"><button type="button" class="boton ${peligro ? 'rojo' : 'fuerte'}" data-acepta>${boton}</button><button type="button" class="boton suave" data-cierra>cancelar</button></div>`);
  alAceptar = hace;
  if (!$('hoja-invitar').open) $('hoja-invitar').showModal();
  $('invitar-titulo').focus();
}
function muestraLink(codigo, quien) {
  const link = `${location.origin}/#invitacion=${codigo}`;
  $('invitar-titulo').textContent = quien ? `el link nuevo de ${quien}` : 'la invitación está lista';
  pone($('invitar-cuerpo'), `<p>mandáselo solo a esa persona. le sirve para entrar ahora y para volver a entrar desde otro dispositivo, así que decile que lo guarde.</p>
<label class="campo">link<input id="invitar-link" readonly value="${seguro(link)}" /></label>
<p>no se vuelve a mostrar. si se pierde, hacé uno nuevo.</p>
<p class="aviso" id="invitar-aviso" role="status"></p>
<div class="acciones">${navigator.share ? '<button type="button" class="boton fuerte" data-comparte>mandar</button>' : ''}<button type="button" class="boton ${navigator.share ? 'suave' : 'fuerte'}" data-copia>copiar link</button><button type="button" class="boton callado" data-cierra>listo</button></div>`);
  $('invitar-titulo').focus();
}
const avisaInvitar = (texto, mal) => avisaEn('invitar-aviso')(texto, mal);

/** Makes a link: for someone new, or another one for `q`. */
async function pideLink(q) {
  const suyo = q && datos.grupo.otros[q];
  const { datos: nuevos, invitacion } = await pide({ type: 'invitar', ...(q && { lugar: q, ref: suyo.ref }) });
  recibe(nuevos, true);
  muestraLink(invitacion, suyo?.nombre);
}
$('invitar').onclick = () => preguntaInvitar({
  titulo: 'sumar a alguien al viaje',
  textos: ['le mandan un link. ahí arma su mono, cuenta cuánto tiene y cuánto puede poner, y se mete a la pileta con ustedes.', 'cada uno ve su plata y el total de todos. los recordatorios quedan solo para ustedes.'],
  boton: 'crear la invitación', hace: () => pideLink(),
});
$('sumados').onclick = (event) => {
  const { link, sacar } = event.target.closest('button')?.dataset ?? {};
  const q = link ?? sacar;
  if (!q) return;
  const { pendiente: sinUsar, ref, nombre: suyo } = datos.grupo.otros[q];
  if (link) {
    return preguntaInvitar({
      titulo: sinUsar ? 'hacer un link nuevo' : `un link nuevo para ${suyo}`,
      textos: [sinUsar ? 'el que hicieron antes deja de servir.' : `el link anterior deja de servir y ${seguro(suyo)} va a tener que entrar de nuevo con este. lo que anotó queda como está.`],
      boton: 'hacer el link', hace: () => pideLink(q),
    });
  }
  const quedan = somos() - 1;
  preguntaInvitar({
    titulo: sinUsar ? 'cancelar la invitación' : `sacar a ${suyo} del viaje`,
    textos: sinUsar ? ['el link deja de servir y el lugar queda libre.']
      : [`se borran su mono, su saldo, su plan y todo lo que anotó. no se puede deshacer.`, `la meta y el total pasan a ser de ustedes ${cuantos(quedan)}. lo que anotaron los demás no cambia.`],
    boton: sinUsar ? 'cancelar la invitación' : `sacar a ${seguro(suyo)}`, peligro: true,
    async hace() {
      const { datos: nuevos } = await pide({ type: 'sacar', lugar: q, ref, dentro: !sinUsar });
      $('hoja-invitar').close();
      recibe(nuevos, true);
      ($('invitar').hidden ? $('gente-titulo') : $('invitar')).focus({ preventScroll: true });
      toast(sinUsar ? 'invitación cancelada.' : `${suyo} ya no está en el viaje.`);
    },
  });
};
$('invitar-cuerpo').onclick = async (event) => {
  const boton = event.target.closest('button');
  if (!boton || boton.disabled) return;
  const { dataset } = boton;
  if ('cierra' in dataset) return $('hoja-invitar').close();
  const campo = $('invitar-link');
  if ('copia' in dataset) {
    try {
      await navigator.clipboard.writeText(campo.value);
      boton.textContent = 'copiado';
      avisaInvitar('ya lo pueden pegar donde quieran.');
      setTimeout(() => { boton.textContent = 'copiar link'; }, 2400);
    } catch {
      campo.select();
      avisaInvitar('no se pudo copiar solo. quedó elegido: cópienlo a mano.', true);
    }
    return;
  }
  if ('comparte' in dataset) {
    try {
      await navigator.share({ text: 'te invito a japón. abrí este link y armá tu mono. guardalo, que es tuyo:', url: campo.value });
    } catch (error) {
      if (error.name !== 'AbortError') avisaInvitar('no se pudo mandar. probá copiarlo.', true);
    }
    return;
  }
  boton.disabled = true;
  boton.classList.add('guardando');
  try {
    await alAceptar();
  } catch (error) {
    if (alCaer(error)) return;
    if (error.status === 409) {
      $('hoja-invitar').close();
      toast(CAMBIO);
      carga();
    } else avisaInvitar('no se guardó. revisá la conexión y tocá de nuevo.', true);
  } finally {
    boton.disabled = false;
    boton.classList.remove('guardando');
  }
};
// the code is not left behind in a closed sheet
$('hoja-invitar').addEventListener('close', () => { $('invitar-cuerpo').innerHTML = ''; });

/* ——— Changing one's own monkey ——— */

let taller = null;
/** What they have from the shop, over the monkey they are choosing: what they pick now goes in its place. */
function ropaCon(mono) {
  const puesto = ropaDe(yo);
  if (!puesto || mono.lleva === datos.personas[yo].mono.lleva) return puesto;
  const { [prendaDe(mono.lleva).lugar]: _, ...resto } = puesto;
  return Object.keys(resto).length ? resto : undefined;
}
$('cambiar-mono').onclick = () => {
  taller = crearTaller({ el: $('mono-taller'), id: 'mono-cambio', mono: datos.personas[yo].mono, quieto, ropa: ropaCon });
  avisaEn('mono-aviso')('');
  $('hoja-mono').showModal();
  $('mono-titulo').focus();
};
$('hoja-mono').addEventListener('close', () => { $('mono-taller').innerHTML = ''; });
$('mono').onsubmit = async (event) => {
  event.preventDefault();
  const boton = $('mono-guardar');
  if (boton.disabled) return;
  const antes = datos.personas[yo].mono;
  boton.disabled = true;
  boton.classList.add('guardando');
  const ok = await guardar({ type: 'persona', quien: yo, campos: { mono: taller.mono } });
  boton.disabled = false;
  boton.classList.remove('guardando');
  if (!ok) return;
  $('hoja-mono').close();
  toast('así quedó tu mono.', { type: 'persona', quien: yo, campos: { mono: antes } });
  await arriba();
  if (datos) escena.festeja(yo);
};

/* ——— In and out ——— */

$('tema').onclick = () => window.cambiarTema();
$('soy').onclick = (event) => {
  const q = event.target.closest('button')?.dataset.v;
  if (!q) return;
  recuerdo.guarda('quien', q);
  rapido.quien = q;
  pintaRapido();
  $('presentacion').close();
  escena.festeja(q);
};

$('entrar').onsubmit = async (event) => {
  event.preventDefault();
  const clave = $('clave').value.trim();
  const boton = event.target.querySelector('button');
  if (!clave || boton.disabled) return $('clave').focus();
  boton.disabled = true;
  boton.classList.add('guardando');
  event.target.classList.remove('mal');
  try {
    const invitacion = codigoDe(clave);
    await llamar({ type: 'sesion', ...(invitacion ? { invitacion } : { clave }) });
    $('clave').value = '';
    if (!invitacion) recuerdo.borra('invitado');
    // the page was already put together for someone else
    if (yo) return location.reload();
    estado('cargando');
    lineaDeEntrada();
    await carga();
  } catch (error) {
    $('entrar-linea').textContent = error.status === 401 ? (codigoDe(clave) ? 'esa invitación ya no sirve. pedí una nueva a quien te la mandó.' : 'esa no es. fijate y probá de nuevo.') : 'no se pudo entrar. revisá la conexión y probá de nuevo.';
    event.target.classList.add('mal');
    $('clave').select();
  } finally {
    boton.disabled = false;
    boton.classList.remove('guardando');
  }
};
$('salir').onclick = async () => {
  try {
    await llamar({ type: 'salir' });
  } catch {
    return toast('no se pudo salir. revisá la conexión y probá otra vez.');
  }
  mostrado = null;
  scrollTo({ top: 0 });
  alCaer({ status: 401 });
};

escena.pinta({ parte: 0.03, pasajes: 0.44, conPasajes: false, conViaje: false });
lineaDeEntrada();
if (!location.hash.startsWith('#invitacion')) lugaresGuardados();
porLink();
