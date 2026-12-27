import { llamar, nuevoId } from './api.js';
import { PERSONAS, crearCuentas, enCompras, leerNumero, mesDe, sumarMes } from './cuentas.js';
import { crearEscena } from './escena.js';
import { mesLargo, nombreMes, numero, pesos, seguro, usd } from './formato.js';

const $ = (id) => document.getElementById(id);
const quieto = matchMedia('(prefers-reduced-motion: reduce)');
const escena = crearEscena($('escena'));
const REFRESCO = 120_000;

let datos = null;
let cuentas = null;
let extra = { a: 0, b: 0 };
let form = { quien: 'a', moneda: 'USD', id: null };
let mesAbierto = null;                 // the month in the detail sheet
const abiertos = new Set();            // years unfolded in the list
let mostrado = null;                   // the big number on screen

/* ——— This device ——— */

const recuerdo = {
  lee(key) { try { return localStorage.getItem(`japon.${key}`); } catch { return null; } },
  guarda(key, value) { try { localStorage.setItem(`japon.${key}`, value); } catch { /* only for this visit */ } },
};

/* ——— Small helpers ——— */

const nombre = (q) => datos.personas[q].nombre;
const comun = () => datos.viaje.modo === 'com';
const cada = (fn) => ({ a: fn('a'), b: fn('b') });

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
const cara = (q) =>
  `<svg class="cara" viewBox="${q === 'a' ? '-130 -352 236 212' : '-114 -342 236 212'}" aria-hidden="true"><use href="#mono-${q}-cabeza"/></svg>`;

const botones = (elegido) =>
  PERSONAS.map((q) => `<button type="button" id="${elegido === undefined ? 'soy' : 'es'}-${q}" class="${q}" data-v="${q}"${elegido === undefined ? '' : ` aria-pressed="${q === elegido}"`}>${cara(q)}<span>${seguro(nombre(q))}</span></button>`).join('');

let toastTimer;
let deshacer = null;
function toast(text, undo = null) {
  const el = $('toast');
  clearTimeout(toastTimer);
  deshacer = undo;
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

/** New data on screen. The first time it just shows; after that, what grew gets its party. */
function recibe(nuevos) {
  const antes = datos;
  if (nuevos && antes && JSON.stringify(nuevos) === JSON.stringify(antes) && cuentas.hoy === mesDe(new Date())) return;
  datos = nuevos;
  if (!datos) {
    estado('vacio');
    $('grande').textContent = 'usd –';
    $('bajada').textContent = 'todavía no hay un plan cargado.';
    return;
  }
  const hoy = mesDe(new Date());
  cuentas = { ...crearCuentas(datos, hoy), hoy };
  estado('listo');
  pinta();
  if (antes) {
    const total = (d, q) => Object.values(d.aportes).filter((x) => x.quien === q).reduce((sum, x) => sum + x.usd, 0);
    for (const q of PERSONAS) if (total(datos, q) > total(antes, q)) escena.festeja(q);
  }
  revisaHitos();
  if (!recuerdo.lee('quien') && !$('presentacion').open) {
    pone($('soy'), botones());
    $('presentacion').showModal();
  }
}

const alCaer = (error) => {
  if (error.status !== 401) return false;
  datos = null;
  for (const dialog of document.querySelectorAll('dialog[open]')) dialog.close();
  $('escena').classList.remove('con-pasajes', 'con-viaje');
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
    estado('error');
    $('grande').textContent = 'usd –';
    $('bajada').textContent = 'no se pudieron cargar los datos. fijate si tenés conexión.';
    $('reintentar').hidden = false;
  }
}
$('reintentar').onclick = () => {
  estado('cargando');
  $('bajada').textContent = 'probando de nuevo.';
  carga();
};

// one write after the other, so answers never arrive crossed
let cola = Promise.resolve();
let enCola = 0;
function guardar(body) {
  enCola++;
  const turno = cola.then(async () => {
    try {
      const { datos: nuevos } = await llamar(body);
      return { nuevos };
    } catch (error) {
      if (!alCaer(error)) toast(error.status === 400 ? 'ese dato no se puede guardar así.' : 'no se guardó. revisá la conexión y probá otra vez.');
      return null;
    } finally {
      enCola--;
    }
  });
  cola = turno;
  return turno.then((result) => {
    if (!result) return false;
    recibe(result.nuevos);
    return true;
  });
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
  const ya = c.a.ya + c.b.ya;
  const meta = c.a.meta + c.b.meta;
  return {
    c, ya, meta,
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
    : `de ${usd(r.meta)} para viajar los dos en ${mesLargo(viaje.viaje)}. cuando la pileta se llene, nos vamos.`;
  escena.pinta({ parte: r.ya / r.meta, pasajes: (2 * viaje.pasaje) / r.meta, conPasajes: r.conPasajes, conViaje: r.conViaje });
  hitos(r);
  gente(r);
  masExtra();
  meses(r);
  metas();
  if (mesAbierto) anotados();
}

/* ——— What is coming: each prize is on show before it is won ——— */

function hitos(r) {
  const { viaje } = datos;
  const cuando = (() => {
    const pas = cuentas.meses.find((mes) => cuentas.hayPasajes(r.c.a.ac[mes], r.c.b.ac[mes]));
    if (!pas) return 'con el plan de hoy todavía no llegan antes del viaje.';
    return `con el plan de hoy los juntan en ${mesLargo(pas)}${pas > viaje.limite ? ', más tarde de lo que conviene' : ''}.`;
  })();
  const sobra = comun() ? r.c.a.sobra + r.c.b.sobra : Math.min(r.c.a.sobra, r.c.b.sobra);
  const billete = (q, x, y, giro) => `
<g transform="translate(${x} ${y}) rotate(${giro})"><path class="billete" d="M12 0H288A12 12 0 0 1 300 12V44A9 9 0 0 0 300 62V98A12 12 0 0 1 288 110H12A12 12 0 0 1 0 98V62A9 9 0 0 0 0 44V12A12 12 0 0 1 12 0Z"/><path class="dibujo corte" d="M214 10V100"/>
<g class="tinta-billete"><text x="22" y="82">eze</text><path class="dibujo" d="M78 73h44m-8-6 8 6-8 6"/><text x="136" y="82">tyo</text><text class="chico" x="22" y="32">${seguro(nombre(q))}</text><text class="chico" x="230" y="86">${viaje.viaje.slice(5)}/${viaje.viaje.slice(2, 4)}</text><circle class="sello" cx="256" cy="42" r="19"/><path class="sello" d="M247 42l7 7 12-13"/></g></g>`;

  pone($('hitos'), `
<article class="placa hito ${r.conPasajes ? '' : 'pendiente'}">
<svg viewBox="0 0 400 190" aria-hidden="true">${billete('b', 76, 4, 3)}${billete('a', 24, 72, -3)}</svg>
<h3>los dos pasajes</h3>
<p>${r.conPasajes ? '<strong>ya están.</strong> el avión pasa por arriba de la pileta y los billetes tienen sus nombres.' : `<strong>faltan ${usd(r.faltaPasajes)}.</strong> ${cuando} ese día se imprimen con sus nombres y pasa el avión.`}</p>
<button type="button" class="boton" id="ver-pasajes" data-hito="pasajes">${r.conPasajes ? 'verlo de nuevo' : 'espiar ese día'}</button></article>
<article class="placa hito ${r.conViaje ? '' : 'pendiente'}">
<svg viewBox="0 0 400 190" aria-hidden="true"><circle class="sol-chico" cx="200" cy="74" r="62"/><path class="monte-chico" d="M20 180C100 168 142 124 172 78Q178 70 186 73L193 69L200 73L207 69L214 73Q222 70 228 78C258 124 300 168 380 180Z"/><path class="dibujo" d="M150 108l12-3 9 14 13-16 14 20 13-18 13 15 10-14 16 4"/></svg>
<h3>todo el viaje</h3>
<p>${r.conViaje ? '<strong>la pileta está llena.</strong> salió el sol atrás del fuji y se quedan ahí hasta viajar.' : `<strong>faltan ${usd(r.faltaViaje)}.</strong> ${sobra >= 0 ? 'con el plan de hoy llegan a tiempo.' : 'con el plan de hoy no alcanza todavía.'} ese día la pileta se llena y sale el sol atrás del fuji.`}</p>
<button type="button" class="boton" id="ver-viaje" data-hito="viaje">${r.conViaje ? 'verlo de nuevo' : 'espiar ese día'}</button></article>`);
}

const arriba = () => {
  const visto = scrollY < 140;
  scrollTo({ top: 0 });
  return new Promise((resolve) => setTimeout(resolve, visto || quieto.matches ? 60 : 700));
};

let espiando;
async function muestraHito(cual, espiar) {
  await arriba();
  escena.hito(cual);
  if (!espiar) return;
  // peek: the water goes up to the mark and comes back
  const r = resumen();
  const pasajes = (2 * datos.viaje.pasaje) / r.meta;
  const hasta = cual === 'viaje' ? 1 : Math.max(pasajes, r.ya / r.meta);
  escena.pinta({ parte: hasta, pasajes, conPasajes: r.conPasajes, conViaje: r.conViaje });
  clearTimeout(espiando);
  espiando = setTimeout(() => datos && pinta(), 6600);
}
$('hitos').onclick = (event) => {
  const cual = event.target.closest('[data-hito]')?.dataset.hito;
  if (cual) muestraHito(cual, true);
};

/** Each milestone is celebrated once per device, the first time it shows up done. */
function revisaHitos() {
  const r = resumen();
  for (const [cual, listo] of [['viaje', r.conViaje], ['pasajes', r.conPasajes]]) {
    const visto = recuerdo.lee(`hito.${cual}`) === 'si';
    if (listo && !visto) {
      if (cual === 'viaje') recuerdo.guarda('hito.pasajes', 'si');
      recuerdo.guarda(`hito.${cual}`, 'si');
      setTimeout(() => {
        muestraHito(cual, false);
        toast(cual === 'viaje' ? 'llegaron a japón. ya está todo.' : 'ya tienen los dos pasajes.');
      }, 1500);
      return;
    }
    if (!listo && visto) recuerdo.guarda(`hito.${cual}`, 'no');
  }
}

/* ——— Each one ——— */

function gente(r) {
  const { viaje } = datos;
  for (const button of $('modo').children) button.setAttribute('aria-pressed', button.dataset.v === viaje.modo);
  pone($('gente'), PERSONAS.map((q) => {
    const k = r.c[q];
    const proximo = cuentas.libres(q)[0];
    const pasaje = k.ya >= viaje.pasaje ? 'listo' : k.pas ? `${mesLargo(k.pas)}${k.pas > viaje.limite ? ', tarde' : ''}` : 'no llega con este plan';
    const dif = Math.round(k.dif);
    return `<article class="placa persona ${q}">
<div class="persona-cabeza">${cara(q)}<h3>${seguro(nombre(q))}</h3></div>
<p class="cifra">${usd(k.ya)} <small>de ${usd(k.meta)}</small></p>
<div class="avance"><span data-vars="--p:${Math.min(100, (k.ya / k.meta) * 100)}"></span><i data-vars="--p:${Math.min(100, (viaje.pasaje / k.meta) * 100)}"></i><b data-vars="--p:${Math.min(92, (viaje.pasaje / k.meta) * 100)}">pasaje</b></div>
<ul class="datos">
<li><span>falta para el pasaje</span><strong>${k.ya >= viaje.pasaje ? 'ya está' : usd(viaje.pasaje - k.ya)}</strong></li>
<li><span>junta el pasaje</span><strong>${pasaje}</strong></li>
<li><span>próximo aporte</span><strong>${proximo ? `${nombreMes(proximo)}, ${usd(cuentas.previsto(q, proximo))}<small>${pesos(cuentas.previsto(q, proximo) * viaje.dolar)}</small>` : 'no quedan meses'}</strong></li>
<li><span>contra lo previsto</span><strong>${dif ? `${usd(Math.abs(dif))} ${dif > 0 ? 'arriba' : 'abajo'}` : 'al día'}</strong></li>
<li><span>al viaje llega con</span><strong>${usd(k.fin)}</strong></li></ul></article>`;
  }).join(''));
  const total = r.c.a.sobra + r.c.b.sobra;
  const sobra = (n) => (n >= 0 ? `le sobran ${usd(n)}` : `le faltan ${usd(-n)}`);
  $('veredicto').textContent = comun()
    ? `con el plan de hoy, entre los dos ${total >= 0 ? `llegan y sobran ${usd(total)}` : `faltan ${usd(-total)}`} para cubrir todo.`
    : `con el plan de hoy, a ${nombre('a')} ${sobra(r.c.a.sobra)} y a ${nombre('b')} ${sobra(r.c.b.sobra)}.`;
}
$('modo').onclick = (event) => {
  const modo = event.target.closest('button')?.dataset.v;
  if (modo && modo !== datos.viaje.modo) guardar({ type: 'viaje', campos: { modo } });
};

/* ——— What if we put in more ——— */

function masExtra() {
  for (const q of PERSONAS) {
    const range = $(`extra-${q}`);
    range.value = extra[q];
    range.style.setProperty('--v', (extra[q] / range.max) * 100);
    range.setAttribute('aria-valuetext', `${usd(extra[q])} más por mes`);
    pone($(`extra-${q}-texto`), `${seguro(nombre(q))} <strong>+ ${usd(extra[q])}</strong> por mes (${pesos(extra[q] * datos.viaje.dolar)})`);
  }
  const base = cada((q) => cuentas.persona(q));
  const k = cada((q) => cuentas.persona(q, extra[q]));
  const suma = PERSONAS.reduce((sum, q) => sum + extra[q] * cuentas.libres(q).length, 0);
  const total = k.a.sobra + k.b.sobra;
  const alcanza = (n) => (n >= 0 ? `${usd(enCompras(n))} para compras` : `todavía faltan ${usd(-n)}`);
  const frases = [];
  if (suma) frases.push(`suman ${usd(suma)} más hasta el viaje.`);
  if (comun()) frases.push(total >= 0 ? `entre los dos quedan unos ${usd(enCompras(total / 2))} para compras cada uno.` : `entre los dos todavía faltan ${usd(-total)}.`);
  else frases.push(...PERSONAS.map((q) => `${nombre(q)}: ${alcanza(k[q].sobra)}.`));
  for (const q of PERSONAS) if (extra[q] && k[q].pas && k[q].pas !== base[q].pas) frases.push(`${nombre(q)} junta el pasaje en ${mesLargo(k[q].pas)}.`);
  $('resultado').textContent = frases.join(' ');
  $('usar').disabled = !suma;
  $('cero').disabled = !extra.a && !extra.b;
}
for (const q of PERSONAS) {
  $(`extra-${q}`).oninput = (event) => {
    extra[q] = Number(event.target.value);
    masExtra();
  };
}
$('cero').onclick = () => {
  extra = { a: 0, b: 0 };
  masExtra();
};

/** The plan as it is now in those months, to be able to go back. */
const planActual = (q, lista) => Object.fromEntries(lista.map((mes) => [mes, { ...(datos.plan[q][mes] ?? { v: 0, c: 'USD' }) }]));

$('usar').onclick = async () => {
  const antes = {};
  const nuevo = {};
  for (const q of PERSONAS) {
    const libres = cuentas.libres(q);
    if (!extra[q] || !libres.length) continue;
    antes[q] = planActual(q, libres);
    nuevo[q] = Object.fromEntries(Object.entries(antes[q]).map(([mes, { v, c }]) => [mes, { v: Math.round(v + extra[q] * (c === 'ARS' ? datos.viaje.dolar : 1)), c }]));
  }
  $('usar').disabled = true;
  if (await guardar({ type: 'plan', meses: nuevo })) {
    extra = { a: 0, b: 0 };
    toast('plan actualizado.', { type: 'plan', meses: antes });
  }
  if (datos) masExtra();
};

/* ——— Month by month ——— */

function meses(r) {
  const { viaje, personas } = datos;
  const maximo = Math.max(1, ...cuentas.meses.flatMap((mes) => PERSONAS.flatMap((q) => [cuentas.previsto(q, mes), cuentas.aportado(q, mes)])));
  const inicial = personas.a.inicial + personas.b.inicial;
  const anios = Map.groupBy ? Map.groupBy(cuentas.meses, (mes) => mes.slice(0, 4)) : cuentas.meses.reduce((map, mes) => map.set(mes.slice(0, 4), [...(map.get(mes.slice(0, 4)) ?? []), mes]), new Map());
  if (!abiertos.size) abiertos.add((cuentas.meses.find(cuentas.abierto) ?? cuentas.meses.at(-1)).slice(0, 4));

  let conPasajes = false;
  let html = inicial ? `<p class="arranque">arrancan con ${usd(inicial)}: ${PERSONAS.filter((q) => personas[q].inicial).map((q) => `${seguro(nombre(q))} ${usd(personas[q].inicial)}`).join(' y ')}.</p>` : '';
  for (const [anio, lista] of anios) {
    let filas = '';
    let nota = '';
    for (const mes of lista) {
      const celdas = PERSONAS.map((q) => {
        const real = cuentas.aportado(q, mes);
        const prev = cuentas.previsto(q, mes);
        const texto = real ? `<b>${usd(real)}</b> <em>de ${numero(Math.round(prev))}</em>` : cuentas.abierto(mes) ? `${usd(prev)} <em>previsto</em>` : '<em>sin anotar</em>';
        return `<span class="celda ${q}">${seguro(nombre(q))} ${texto}<i data-vars="--prev:${(prev / maximo) * 100};--real:${(real / maximo) * 100}"></i></span>`;
      }).join('');
      filas += `<button type="button" class="mes" id="mes-${mes}" data-mes="${mes}"><b>${nombreMes(mes)}</b>${celdas}<span class="total">${usd(r.c.a.ac[mes] + r.c.b.ac[mes])}</span></button>`;
      if (!conPasajes && cuentas.hayPasajes(r.c.a.ac[mes], r.c.b.ac[mes])) {
        conPasajes = true;
        nota = `, con los pasajes desde ${nombreMes(mes)}`;
        filas += '<p class="marca-mes">acá ya tienen la plata de los dos pasajes</p>';
      }
      if (mes === viaje.limite) filas += `<p class="marca-mes">desde acá conviene tenerla lista: los pasajes salen a la venta cerca de ${nombreMes(sumarMes(mes, 1))}</p>`;
    }
    if (lista.at(-1) === cuentas.meses.at(-1)) filas += `<p class="marca-mes">${mesLargo(viaje.viaje)}: japón</p>`;
    const fin = r.c.a.ac[lista.at(-1)] + r.c.b.ac[lista.at(-1)];
    html += `<details class="placa anio" data-anio="${anio}"${abiertos.has(anio) ? ' open' : ''}><summary id="anio-${anio}"><b>${anio}</b><span>terminan con ${usd(fin)}${nota}</span></summary><div class="filas">${filas}</div></details>`;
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
  for (const q of PERSONAS) {
    const { v, c } = datos.plan[q][mes] ?? { v: 0, c: 'USD' };
    $(`prev-${q}`).value = numero(v, 2);
    $(`prev-${q}`).removeAttribute('aria-invalid');
    $(`prev-${q}-texto`).textContent = `previsto de ${nombre(q)}, ${c === 'ARS' ? 'pesos' : 'usd'}`;
  }
  anotados();
  $('detalle').showModal();
};

function anotados() {
  const lista = cuentas.lista.filter((x) => x.mes === mesAbierto);
  pone($('anotados'), lista.length
    ? lista.map((x) => `<div class="anotado ${x.quien}"><span><strong>${seguro(nombre(x.quien))}</strong> ${x.moneda === 'ARS' ? `${pesos(x.monto)} (${usd(x.usd)})` : usd(x.usd)}</span><span class="acciones"><button type="button" class="boton" data-corregir="${x.id}">corregir</button><button type="button" class="boton callado" data-borrar="${x.id}">borrar</button></span></div>`).join('')
    : '<p>todavía no hay aportes anotados en este mes.</p>');
}
$('detalle').onclose = () => { mesAbierto = null; };
$('anotados').onclick = async (event) => {
  const { corregir, borrar } = event.target.closest('button')?.dataset ?? {};
  const id = corregir ?? borrar;
  if (!id) return;
  const aporte = datos.aportes[id];
  $('detalle').close();
  if (corregir) return abreAporte({ ...aporte, id });
  if (await guardar({ type: 'aporte', id, aporte: null })) toast('aporte borrado.', { type: 'aporte', id, aporte: sinUsd(aporte) });
};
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
  for (const q of PERSONAS) {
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

const aviso = (text, mal = false) => {
  $('aviso').textContent = text;
  $('aviso').classList.toggle('mal', mal);
};

function pintaAporte() {
  pone($('quien'), botones(form.quien));
  for (const button of $('moneda').children) button.setAttribute('aria-pressed', button.dataset.v === form.moneda);
  $('cambio-caja').hidden = form.moneda !== 'ARS';
  equivale();
}
function equivale() {
  const monto = leerNumero($('monto').value);
  const cambio = leerNumero($('cambio').value);
  aviso(form.moneda === 'ARS' && monto > 0 && cambio > 0 ? `son ${usd(monto / cambio)}.` : '');
}
const monedaDe = (q, mes) => datos.plan[q][mes]?.c ?? 'USD';

function abreAporte({ id = null, quien, mes, monto, moneda, dolar } = {}) {
  const hoyOprimero = cuentas.meses.find(cuentas.abierto) ?? cuentas.meses.at(-1);
  const elegido = mes ?? hoyOprimero;
  form = { id, quien: quien ?? (recuerdo.lee('quien') === 'b' ? 'b' : 'a') };
  form.moneda = moneda ?? monedaDe(form.quien, elegido);
  form.nuevo = id ?? nuevoId();       // the same id on every try: a retry never counts twice
  $('hoja-titulo').textContent = id ? 'corregir un aporte' : 'anotar un aporte';
  $('guardar').textContent = id ? 'guardar cambio' : 'anotar';
  $('monto').value = monto ? numero(monto, 2) : '';
  $('cambio').value = numero(dolar ?? datos.viaje.dolar, 2);
  pone($('mes'), cuentas.meses.map((m) => `<option value="${m}">${mesLargo(m)}</option>`).join(''));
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
  if (!form.id && !$('monto').value) form.moneda = monedaDe(q, $('mes').value);
  pintaAporte();
};
$('moneda').onclick = (event) => {
  const moneda = event.target.closest('button')?.dataset.v;
  if (!moneda) return;
  form.moneda = moneda;
  pintaAporte();
};
$('monto').oninput = equivale;
$('cambio').oninput = equivale;

$('aporte').onsubmit = async (event) => {
  event.preventDefault();
  if ($('guardar').disabled) return;
  const monto = leerNumero($('monto').value);
  const cambio = leerNumero($('cambio').value);
  if (!(monto > 0)) {
    aviso('escribí un monto mayor que cero.', true);
    return $('monto').focus();
  }
  if (form.moneda === 'ARS' && !(cambio > 0)) {
    aviso('escribí a cuánto está el dólar.', true);
    return $('cambio').focus();
  }
  const antes = form.id && datos.aportes[form.id];
  const aporte = { quien: form.quien, mes: $('mes').value, monto, moneda: form.moneda, ...(form.moneda === 'ARS' && { dolar: cambio }) };
  const id = form.nuevo;
  const button = $('guardar');
  button.disabled = true;
  button.classList.add('guardando');
  enCola++;
  let nuevos;
  try {
    ({ datos: nuevos } = await cola.then(() => llamar({ type: 'aporte', id, aporte })));
  } catch (error) {
    if (!alCaer(error)) aviso('no se guardó. revisá la conexión y tocá de nuevo.', true);
    return;
  } finally {
    enCola--;
    button.disabled = false;
    button.classList.remove('guardando');
  }
  $('hoja').close();
  // back to the pool first: the best part is seeing the water go up
  await arriba();
  recibe(nuevos);
  toast(`${nombre(aporte.quien)}: ${usd(nuevos.aportes[id].usd)} en ${nombreMes(aporte.mes)}.`, { type: 'aporte', id, aporte: antes ? sinUsd(antes) : null });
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

const COMPRAS = 'si pasa de usd 500, se suma la aduana';
const CAMPOS = [
  ['a', 'nombre', 'nombre del mono de la vincha'],
  ['b', 'nombre', 'nombre de la mona de la flor'],
  ['viaje', 'pasaje', 'pasaje, usd', 'ida y vuelta, por persona'],
  ['viaje', 'resto', 'resto del viaje, usd', 'alojamiento, trenes, comida, seguro y colchón'],
  ['a', 'compras', 'compras', COMPRAS],
  ['b', 'compras', 'compras', COMPRAS],
  ['a', 'inicial', 'saldo inicial'],
  ['b', 'inicial', 'saldo inicial'],
  ['viaje', 'dolar', 'dólar mep, en pesos', 'actualícenlo cuando se mueva'],
  ['viaje', 'limite', 'pasajes listos para'],
  ['viaje', 'viaje', 'mes en que viajan', 'el último aporte entra ese mes, antes de salir'],
];
const deDonde = (de) => (de === 'viaje' ? datos.viaje : datos.personas[de]);

function metas() {
  const caja = $('metas');
  if (!caja.childElementCount) {
    const opciones = Array.from({ length: 59 }, (_, i) => sumarMes(datos.viaje.inicio, i + 1));
    caja.innerHTML = CAMPOS.map(([de, campo, texto, nota]) => {
      const id = `campo-${de}-${campo}`;
      const control = campo === 'limite' || campo === 'viaje'
        ? `<span class="elige"><select id="${id}">${opciones.map((mes) => `<option value="${mes}">${mesLargo(mes)}</option>`).join('')}</select></span>`
        : `<input id="${id}" ${campo === 'nombre' ? 'maxlength="24"' : 'inputmode="decimal"'} autocomplete="off" />`;
      return `<label><span>${texto}</span>${control}${nota ? `<small>${nota}</small>` : ''}</label>`;
    }).join('');
    for (const [de, campo] of CAMPOS) $(`campo-${de}-${campo}`).onchange = (event) => cambiaCampo(de, campo, event.target);
  }
  for (const [de, campo, texto] of CAMPOS) {
    const input = $(`campo-${de}-${campo}`);
    if (de !== 'viaje' && campo !== 'nombre') input.closest('label').firstElementChild.textContent = `${texto} de ${nombre(de)}, usd`;
    if (document.activeElement !== input) muestraCampo(input, deDonde(de)[campo]);
  }
}
const muestraCampo = (input, value) => { input.value = typeof value === 'number' ? numero(value, 2) : value; };

async function cambiaCampo(de, campo, input) {
  const antes = deDonde(de)[campo];
  let value = input.value.trim();
  if (typeof antes === 'number') value = leerNumero(value);
  const vale = typeof antes === 'number' ? value >= 0 && !(value === 0 && (campo === 'dolar' || campo === 'pasaje')) : value !== '';
  if (!vale || value === antes) return muestraCampo(input, antes);
  const op = (v) => (de === 'viaje' ? { type: 'viaje', campos: { [campo]: v } } : { type: 'persona', quien: de, campos: { [campo]: v } });
  const ok = await guardar(op(value));
  if (datos) muestraCampo(input, deDonde(de)[campo]);
  if (ok) toast('guardado.', op(antes));
}

/* ——— In and out ——— */

$('tema').onclick = () => window.cambiarTema();
$('soy').onclick = (event) => {
  const q = event.target.closest('button')?.dataset.v;
  if (!q) return;
  recuerdo.guarda('quien', q);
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
    await llamar({ type: 'sesion', clave });
    $('clave').value = '';
    estado('cargando');
    $('entrar-linea').textContent = 'es solo para nosotros dos. poné la clave y este dispositivo queda adentro.';
    await carga();
  } catch (error) {
    $('entrar-linea').textContent = error.status === 401 ? 'esa no es. fijate y probá de nuevo.' : 'no se pudo entrar. revisá la conexión y probá de nuevo.';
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
carga();
