// The shop: what the coins of saving can buy, tried on before anything. The rules are in monedas.js.
import { GRATIS, PRENDAS, VALE, RACHA, cuantosMeses, delMes, llevaPuesto, monedero, prendaDe } from './monedas.js';
import { seguro, usd } from './formato.js';
import { PIEZAS, crearFigura, enteroDe, loQueFlota, muestraDe, vestido } from './monos.js';
import { brinca } from './taller.js';

export const MONEDA = '<svg class="moneda" viewBox="0 0 24 24" aria-hidden="true"><circle class="moneda-canto" cx="12" cy="12.8" r="10.6"/><circle class="moneda-cara" cx="12" cy="11.600" r="10.600"/><circle class="moneda-surco" cx="12" cy="11.600" r="7.900"/><path class="moneda-sello" d="M12 16.400C9.300 14.400 7.500 12.800 7.500 10.700C7.500 8.300 10.700 7.600 12 9.800C13.300 7.600 16.500 8.300 16.500 10.700C16.500 12.800 14.700 14.400 12 16.400Z"/><path class="moneda-brillo" d="M4.300 9.200A8.200 8.200 0 0 1 9.300 4.100"/></svg>';
const TILDE = '<svg class="tienda-tilde" viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="9"/><path d="M5.800 10.400L8.800 13.300L14.300 7.300"/></svg>';
const SECCIONES = { peluca: 'pelucas', cabeza: 'cabeza', cara: 'cara', cuello: 'cuello', cuerpo: 'ropa', lado: 'compañía' };

export const monedas = (n) => `${n} ${n === 1 ? 'moneda' : 'monedas'}`;
const TODO = { ...PRENDAS, ...GRATIS };
/** Bought with coins the cheapest first; what is free, that was always there, at the end. */
const porPrecio = (lugar) => Object.keys(TODO).filter((id) => TODO[id].lugar === lugar).sort((x, y) => (TODO[x].precio ?? Infinity) - (TODO[y].precio ?? Infinity) || 0);

/**
 * `ve`: { datos, hoy, mios, yo } as they are now. `escribe` sends an operation and gives back the new data, `recibe`
 * puts them on the page, `recuerdo` keeps things on this device, and `alCaer` and `carga` deal with a session that ended and with old data.
 */
export function crearTiendita({ $, pone, quieto, ve, este, tono, cara, escribe, recibe, alCaer, carga, recuerdo }) {
  let quien = null;
  let lugar = 'peluca';
  let prueba = null;                   // what is being tried on
  let ocupado = false;
  let dibujado = '';
  let enPantalla = null;               // the balance on screen: { quien, n }
  let cuadro = 0;

  // What is new says so on the first visit where it is looked at, or until it is tried on. Which ones were seen stays
  // on this device.
  const vistas = new Set((recuerdo.lee('vistas') ?? '').split(','));
  const nuevas = new Set(Object.keys(PRENDAS).filter((id) => PRENDAS[id].tanda > 1 && !vistas.has(id)));
  const mira = new IntersectionObserver((entradas) => {
    const antes = vistas.size;
    for (const { target, isIntersecting } of entradas) if (isIntersecting && nuevas.has(target.dataset.id)) vistas.add(target.dataset.id);
    if (vistas.size === antes) return;
    recuerdo.guarda('vistas', [...vistas].filter(Boolean).join(','));
    pintaLugares();
  }, { threshold: 0.7 });

  const persona = () => ve().datos.personas[quien];
  const lleva = () => llevaPuesto(quien, persona().mono, persona().ropero?.puesto);
  const tiene = (id) => Object.hasOwn(GRATIS, id) || Boolean(persona().ropero?.tiene.includes(id));
  const bolsa = () => monedero(ve().datos, quien, ve().hoy);

  function figura() {
    const { mono, ropero } = persona();
    const puesto = { ...ropero?.puesto, ...(prueba && { [prendaDe(prueba).lugar]: prueba }) };
    const fig = mono ? crearFigura({ id: 'mono-tienda', mono, puesto }) : vestido(quien, puesto, { id: 'mono-tienda' });
    const flota = loQueFlota(fig);
    return `<svg class="a-solas" viewBox="-186 -430 372 452" aria-hidden="true"><ellipse class="piso" cx="0" cy="-6" rx="150" ry="17"/>${enteroDe(fig)}${flota && `<g transform="translate(126 0)"><g class="flota">${flota}</g></g>`}</svg>`;
  }

  /** The big one only changes if what it has on did, so its hair does not jump back at every refresh. */
  function pintaMono(conBrinco) {
    const nuevo = figura();
    if (nuevo !== dibujado) $('tienda-mono').innerHTML = dibujado = nuevo;
    if (conBrinco) brinca($('tienda-mono'), quieto);
  }

  /** The coins there are, counted up or down to the new figure. */
  function pintaSaldo() {
    const { saldo, deuda } = bolsa();
    const el = $('tienda-saldo');
    const desde = enPantalla?.quien === quien ? enPantalla.n : saldo;
    cancelAnimationFrame(cuadro);
    enPantalla = { quien, n: saldo };
    $('tienda-tiene').textContent = `${monedas(saldo)}`;
    $('tienda-deuda').hidden = !deuda;
    $('tienda-deuda').textContent = deuda ? `se borró un ahorro que ya se había gastado. lo comprado queda, pero faltan ${deuda} para volver a comprar.` : '';
    if (desde === saldo || quieto.matches || document.hidden) { el.textContent = saldo; return; }
    const inicio = performance.now();
    (function paso(ahora) {
      const x = Math.min(1, Math.max(0, (ahora - inicio) / 700));
      el.textContent = Math.round(desde + (saldo - desde) * (1 - (1 - x) ** 3));
      if (x < 1) cuadro = requestAnimationFrame(paso);
    })(inicio);
  }

  /** What this month has given and what it still can. */
  function pintaMes() {
    const m = delMes(ve().datos, quien, ve().hoy);
    const van = m.premio ? RACHA : m.racha % RACHA;
    const falta = RACHA - van;
    const filas = [
      [m.ahorro, 'anotar un ahorro', VALE.mes],
      ...(m.previsto > 0 ? [[m.llego, `llegar a lo previsto, ${usd(m.previsto)}`, VALE.plan]] : []),
      [m.premio, `${RACHA} meses seguidos${m.premio || !van ? '' : `, ${falta === 1 ? 'falta uno' : `faltan ${falta}`}`}`, VALE.racha],
    ];
    pone($('tienda-mes'), filas.map(([hecho, texto, n]) => `<li${hecho ? ' class="hecho"' : ''}>${hecho ? TILDE : '<i></i>'}<span>${texto}${hecho ? '<span class="oculto">, listo</span>' : ''}</span><strong>+${n}</strong></li>`).join(''));
  }

  /** Where to look, with a dot where there are new things that nobody has seen yet. */
  function pintaLugares() {
    for (const x of $('tienda-lugares').children) {
      const { v } = x.dataset;
      const hay = [...nuevas].some((id) => PRENDAS[id].lugar === v && !vistas.has(id) && !tiene(id));
      x.setAttribute('aria-pressed', v === lugar);
      x.classList.toggle('con-nuevo', hay);
      x.querySelector('.oculto').textContent = hay ? ', hay cosas nuevas' : '';
    }
  }

  function pintaLista() {
    const { saldo, deuda } = bolsa();
    const puesto = lleva();
    pintaLugares();
    pone($('tienda-lista'), porPrecio(lugar).map((id) => {
      const { nombre, precio } = TODO[id];
      const suyo = tiene(id);
      const falta = precio - saldo + deuda;
      const estado = puesto[lugar] === id ? `<span class="prenda-estado puesta">${TILDE}puesto</span>`
        : suyo ? `<span class="prenda-estado">${precio ? 'es tuyo' : 'gratis'}</span>`
          : `<span class="prenda-estado precio">${MONEDA}${precio}<span class="oculto"> monedas</span></span>${falta > 0 ? `<span class="prenda-falta">faltan ${falta}</span>` : '<span class="prenda-falta alcanza">alcanza</span>'}`;
      return `<button type="button" class="prenda" id="prenda-${id}" data-id="${id}" aria-pressed="${prueba === id}">
<svg class="a-solas" viewBox="${PIEZAS[id].caja.join(' ')}" aria-hidden="true">${muestraDe(id)}</svg>${nuevas.has(id) && !suyo ? '<span class="prenda-nueva">nuevo</span>' : ''}<span class="prenda-nombre">${nombre}</span><span class="prenda-pie">${estado}</span></button>`;
    }).join(''));
    mira.disconnect();
    for (const x of $('tienda-lista').children) mira.observe(x);
  }

  /** What can be done with what is being tried on. */
  function pintaAcciones() {
    const caja = $('tienda-acciones');
    if (!prueba) {
      const { saldo, deuda } = bolsa();
      const [proximo] = Object.keys(PRENDAS).filter((id) => !tiene(id) && PRENDAS[id].precio > saldo).sort((x, y) => PRENDAS[x].precio - PRENDAS[y].precio);
      const n = proximo && cuantosMeses(ve().datos, quien, ve().hoy, PRENDAS[proximo].precio - saldo + deuda);
      return pone(caja, `<p class="prueba-nombre">a probarse cosas</p><p class="prueba-dice">al tocar una se la pone para ver cómo queda.${n ? ` lo próximo que alcanza: ${PRENDAS[proximo].nombre}, ${enMeses(n)}.` : ''}</p>`);
    }
    const { nombre, precio, lugar: donde } = prendaDe(prueba);
    const { saldo, deuda } = bolsa();
    const suyo = tiene(prueba);
    const puesto = lleva()[donde] === prueba;
    const falta = suyo ? 0 : precio - saldo + deuda;
    const n = falta > 0 ? cuantosMeses(ve().datos, quien, ve().hoy, falta) : 0;
    const dice = puesto ? 'lo tiene puesto.' : suyo ? (precio ? 'ya está comprado.' : 'es gratis, siempre.')
      : falta > 0 ? `faltan ${monedas(falta)}.${n ? ` ahorrando lo previsto, se llega ${enMeses(n)}.` : ''}` : `le quedarían ${monedas(saldo - precio)}.`;
    const boton = (hace, texto, clase) => `<button type="button" class="boton ${clase}" id="tienda-${hace}" data-hace="${hace}">${texto}</button>`;
    pone(caja, `<p class="prueba-nombre">${nombre}</p><p class="prueba-dice">${dice}</p><div class="prueba-botones">${
      puesto ? boton('sacar', 'sacárselo', 'suave') : suyo ? boton('poner', 'ponérselo', 'fuerte') : falta > 0 ? '' : boton('comprar', `comprar por ${MONEDA}${precio}`, 'rojo')
    }${suyo && precio ? boton('regresar', `devolver por ${MONEDA}${precio}`, 'callado') : ''}${!puesto && !suyo ? boton('dejar', 'dejar de probar', 'callado') : ''}</div>`);
  }
  const enMeses = (n) => (n === 1 ? 'con este mes' : `en ${n} meses`);

  function pinta() {
    const { mios, yo } = ve();
    if (!mios.includes(quien)) { quien = este(); prueba = null; }
    $('tienda-quien').hidden = Boolean(yo);
    if (!yo) pone($('tienda-quien'), mios.map((q) => `<button type="button" id="tienda-${q}" class="${tono(q)}" data-v="${q}" aria-pressed="${q === quien}">${cara(q)}<span>${seguro(ve().datos.personas[q].nombre)}</span></button>`).join(''));
    pintaMono();
    pintaSaldo();
    pintaMes();
    pintaLista();
    if (!ocupado) pintaAcciones();
  }
  const avisa = (texto) => { $('tienda-aviso').textContent = texto; };

  /** Some coins go from the balance to the monkey, one after the other. */
  function pagan(precio) {
    if (quieto.matches) return;
    const de = $('tienda-bolsa').querySelector('.moneda').getBoundingClientRect();
    const a = $('tienda-mono').getBoundingClientRect();
    const [dx, dy] = [a.left + a.width / 2 - de.left - de.width / 2, a.top + a.height * 0.45 - de.top - de.height / 2];
    const capa = document.createElement('div');
    capa.className = 'vuelan';
    capa.innerHTML = MONEDA.repeat(Math.max(3, Math.min(8, Math.round(precio / 50))));
    $('tienda-bolsa').append(capa);
    const van = [...capa.children].map((x, i) => x.animate([
      { transform: 'none', opacity: 1 },
      { transform: `translate(${dx * 0.45 + (i % 2 ? 16 : -16)}px, ${dy * 0.55 - 34}px) scale(1.15)`, opacity: 1, offset: 0.5 },
      { transform: `translate(${dx}px, ${dy}px) scale(0.35)`, opacity: 0 },
    ], { duration: 620, delay: i * 65, easing: 'cubic-bezier(0.45, 0, 0.35, 1)', fill: 'both' }).finished);
    Promise.allSettled(van).then(() => capa.remove());
  }

  async function hace(cual, boton) {
    const id = prueba;
    const { lugar: donde, precio, nombre } = prendaDe(id);
    const op = {
      comprar: { type: 'comprar', quien, prenda: id }, regresar: { type: 'regresar', quien, prenda: id },
      poner: { type: 'vestir', quien, lugar: donde, prenda: id }, sacar: { type: 'vestir', quien, lugar: donde, prenda: null },
    }[cual];
    ocupado = true;
    avisa('');
    for (const x of boton.parentElement.children) x.disabled = true;
    boton.classList.add('guardando');
    let nuevos;
    try {
      nuevos = await escribe(op);
    } catch (error) {
      ocupado = false;
      if (alCaer(error)) return;
      pintaAcciones();
      avisa(error.status === 409 ? 'las monedas cambiaron desde otro dispositivo. fijate cómo quedó.' : 'no se guardó. revisá la conexión y tocá de nuevo.');
      if (error.status === 409) carga();
      else $(boton.id)?.focus({ preventScroll: true });
      return;
    }
    ocupado = false;
    if (cual === 'comprar') pagan(precio);
    if (cual === 'sacar' || cual === 'regresar') prueba = null;
    recibe(nuevos, true);
    pinta();                            // also when the answer was what the page already had
    pintaMono(true);
    $('tienda-voz').textContent = { comprar: `${nombre}: comprado y puesto.`, regresar: `${nombre}: devuelto, con todas sus monedas.`, poner: `${nombre}: puesto.`, sacar: `${nombre}: guardado.` }[cual];
    ($('tienda-acciones').querySelector('button') ?? $(`prenda-${id}`))?.focus({ preventScroll: true });
  }

  $('tienda-bolsa').querySelector('.moneda').outerHTML = MONEDA;
  $('tienda-lugares').innerHTML = Object.entries(SECCIONES).map(([v, texto]) => `<button type="button" data-v="${v}">${texto}<span class="oculto"></span></button>`).join('');
  $('tienda-lugares').onclick = ({ target }) => {
    const v = target.closest('button')?.dataset.v;
    if (!v) return;
    lugar = v;
    pintaLista();
  };
  $('tienda-quien').onclick = ({ target }) => {
    const v = target.closest('button')?.dataset.v;
    if (!v || ocupado || v === quien) return;
    quien = v;
    prueba = null;
    avisa('');
    pinta();
    pintaMono(true);
  };
  $('tienda-lista').onclick = ({ target }) => {
    const id = target.closest('button')?.dataset.id;
    if (!id || ocupado) return;
    prueba = prueba === id ? null : id;
    nuevas.delete(id);
    avisa('');
    pintaMono(true);
    pintaLista();
    pintaAcciones();
    if (prueba) $('tienda-voz').textContent = `${prendaDe(id).nombre}: ${$('tienda-acciones').querySelector('.prueba-dice').textContent}`;
  };
  $('tienda-acciones').onclick = ({ target }) => {
    const boton = target.closest('button');
    if (!boton || ocupado) return;
    if (boton.dataset.hace !== 'dejar') return hace(boton.dataset.hace, boton);
    const id = prueba;
    prueba = null;
    pintaMono();
    pintaLista();
    pintaAcciones();
    $(`prenda-${id}`)?.focus({ preventScroll: true });
  };

  return {
    pinta,
    /** Takes the reader there, to dress `q`. */
    abre(q) {
      if (ocupado) return;
      if (q !== quien) prueba = null;
      quien = q;
      pinta();
      $('tiendita').scrollIntoView({ behavior: quieto.matches ? 'instant' : 'smooth' });
      $('tiendita-titulo').focus({ preventScroll: true });
    },
    cierra() { quien = prueba = enPantalla = null; dibujado = ''; },
  };
}

/** The coins that a contribution just earned: they jump out of whoever saved and gather over their head. */
export function crearGanancia({ el, escena, formulario, quieto }) {
  let turno = 0;
  return function gana({ q, antes, ahora, motivos }) {
    const mio = ++turno;
    const caja = el.parentElement.getBoundingClientRect();
    const cabeza = escena.querySelector(`#mono-${q}-cabeza`)?.getBoundingClientRect();
    if (!cabeza) return;
    const n = ahora - antes;
    el.innerHTML = `<div class="gana-suma">${MONEDA}<strong>+${n}</strong></div><p>${motivos}</p><div class="gana-lluvia" aria-hidden="true">${MONEDA.repeat(Math.min(10, 4 + n / 50))}</div>`;
    el.hidden = false;
    // over the head, inside the picture
    const ancho = el.offsetWidth;
    const x = Math.min(caja.width - ancho / 2 - 12, Math.max(ancho / 2 + 12, cabeza.left + cabeza.width / 2 - caja.left));
    // on a phone the form is right above: they fit between the two
    const f = formulario.getBoundingClientRect();
    const techo = f.right - caja.left > x - ancho / 2 ? f.bottom - caja.top + 2 : 76;
    const y = Math.max(techo, cabeza.top - caja.top - el.offsetHeight - (techo > 76 ? -4 : 22));
    el.style.setProperty('--x', `${x}px`);
    el.style.setProperty('--y', `${y}px`);
    const dura = 4200;
    const fin = () => { if (mio === turno) { el.hidden = true; el.innerHTML = ''; } };
    if (quieto.matches) return void setTimeout(fin, dura + 800);
    const suma = el.querySelector('strong');
    const pildora = el.querySelector('.gana-suma');
    const lluvia = [...el.querySelector('.gana-lluvia').children];
    const baja = cabeza.top + cabeza.height * 0.55 - caja.top - y;
    lluvia.forEach((moneda, i) => {
      const lado = (i % 2 ? 1 : -1) * (26 + ((i * 37) % 60));
      moneda.animate([
        { transform: `translate(0, ${baja}px) scale(0.3)`, opacity: 0, easing: 'cubic-bezier(0.2, 0.7, 0.4, 1)' },
        { transform: `translate(${lado}px, ${baja * 0.1 - 14 - ((i * 23) % 30)}px) scale(1.1) rotate(${lado}deg)`, opacity: 1, offset: 0.55, easing: 'cubic-bezier(0.6, 0, 0.8, 0.5)' },
        { transform: 'translate(0, 14px) scale(0.6)', opacity: 1, offset: 0.97 },
        { transform: 'translate(0, 14px) scale(0.5)', opacity: 0 },
      ], { duration: 900, delay: i * 75, fill: 'both' });
    });
    pildora.animate([{ transform: 'scale(0.6)', opacity: 0 }, { transform: 'scale(1.06)', opacity: 1, offset: 0.6 }, { transform: 'none', opacity: 1 }], { duration: 460, delay: 620, easing: 'cubic-bezier(0.3, 0, 0.2, 1)', fill: 'both' });
    el.querySelector('p').animate([{ transform: 'translateY(-6px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 420, delay: 1250, easing: 'cubic-bezier(0.19, 1, 0.22, 1)', fill: 'both' });
    const inicio = performance.now() + 780;
    (function paso(t) {
      if (mio !== turno) return;
      const f = Math.min(1, Math.max(0, (t - inicio) / (lluvia.length * 75)));
      suma.textContent = `+${Math.round((n * f) / 10) * 10}`;
      if (f < 1) requestAnimationFrame(paso);
    })(performance.now());
    el.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(-10px)' }], { duration: 380, delay: dura, easing: 'ease-in', fill: 'forwards' }).finished.then((anim) => { fin(); anim.cancel(); });
  };
}
