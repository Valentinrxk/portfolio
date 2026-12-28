// What someone's money covers and what it does not: the verdict in words, the bar and the list.
// The same on the way in and on the page of whoever joined.
import { numero, seguro, usd } from './formato.js';
import { enFila } from './grupo.js';

/** Whole dollars, but what is missing never reads as nothing: a trip that is 40 cents away is not covered. */
const falta = (n) => usd(Math.max(1, Math.round(n)));
const porciento = (x) => `${numero(Math.min(99, Math.max(1, Math.floor((x.tiene / x.usd) * 100))))}%`;

/** Names one after the other, also when they bring their own commas and their own "y". */
export function enLista(nombres) {
  const coma = nombres.some((x) => x.includes(','));
  if (nombres.length < 2 || !(coma || nombres.some((x) => / [ye] /.test(x)))) return enFila(nombres);
  // enFila knows when "y" turns into "e"
  const y = enFila(['', nombres.at(-1)]).trim();
  return `${nombres.slice(0, -1).join(coma ? '; ' : ', ')}${coma ? ';' : ','} ${y}`;
}

const cubiertos = (a) => [['pasaje', a.pasaje], ...a.partes.map((p) => [p.nombre, p])].filter(([, x]) => x.estado === 'todo').map(([nombre]) => nombre);
// one or two are named; more than that is what the list below is for
const queFalta = (a) => {
  const faltan = a.partes.filter((p) => p.falta).map((p) => p.nombre);
  return `te faltan ${falta(a.falta)} para ${faltan.length > 2 ? 'lo demás' : enLista(faltan)}`;
};
const deImprevistos = ({ imprevistos: x }) => (x.tiene < 1 ? `para imprevistos harían falta ${usd(x.usd)} más` : `para imprevistos te quedan ${usd(Math.min(x.tiene, x.usd - 1))} de ${usd(x.usd)}`);
const parteDe = (a) => (a.pasaje.falta ? `el ${porciento(a.pasaje)} del pasaje` : `el ${porciento({ tiene: a.fin, usd: a.cuesta })} del viaje`);

const TITULOS = { viaje: 'te alcanza para el viaje.', imprevistos: 'te alcanza y te queda para imprevistos.', compras: 'te sobra para compras.' };

/**
 * `hace`: what it takes per month for the next level, already in words. `meses`: how many there are left.
 * `listo`: what they have today covers everything.
 */
export function veredicto(a, { hace, meses, listo = false }) {
  if (a.nivel !== 'falta') {
    const sobra = a.sobra >= 1 ? `${usd(a.sobra)}` : '';
    const texto = listo ? 'ya lo tenés todo. lo que pongas de ahora en más es para gastar allá.'
      : a.imprevistos?.falta ? `${deImprevistos(a)}. con ${hace} por mes los cubrís.`
        : a.nivel === 'compras' ? `tenés todo cubierto y te quedan ${sobra} para gastar allá.`
          : sobra ? `y además te quedan ${sobra}.` : 'con eso tenés todo cubierto.';
    return { titulo: TITULOS[a.nivel], texto };
  }
  const quedan = meses === 1 ? 'queda un mes' : `quedan ${meses} meses`;
  if (a.fin < 1) return { titulo: `tu viaje cuesta ${usd(a.cuesta)}.`, texto: `${quedan} para juntarlo. con ${hace} por mes lo cubrís, y podés arrancar con menos e ir subiendo.` };
  const sigue = `con ${hace} por mes cubrís todo el viaje. podés arrancar así e ir subiendo.`;
  const titulo = `cubrís ${parteDe(a)}.`;
  if (a.pasaje.falta) {
    const demas = a.falta - a.pasaje.falta;
    return { titulo, texto: `te faltan ${falta(a.pasaje.falta)} para el pasaje${demas ? ` y ${falta(demas)} para lo demás` : ''}. ${sigue}` };
  }
  const ya = cubiertos(a);
  return { titulo, texto: `te alcanza para ${ya.length === 1 ? 'el pasaje' : enLista(ya)}. ${queFalta(a)}. ${sigue}` };
}

/** Only how far it goes, to put inside another sentence. */
export const cuantoCubre = (a) => (a.nivel !== 'falta' ? 'te alcanza para lo tuyo' : a.fin < 1 ? 'todavía no juntás lo tuyo' : `cubrís ${parteDe(a)}`);

/** The same in one line, after "con eso". `detalle`: also how much of the money for the unexpected there is. */
export function enUnaLinea(a, detalle = false) {
  if (a.nivel === 'falta') return a.fin < 1 ? 'todavía no juntás para el pasaje, y está bien: después podés ir subiendo.' : `cubrís ${parteDe(a)}. después podés ir subiendo.`;
  if (detalle && a.imprevistos?.falta) return `te alcanza para el viaje. ${deImprevistos(a)}.`;
  return TITULOS[a.nivel];
}
/** For the page: with the amounts, and without telling them what to do. */
export function conTuPlan(a) {
  if (a.nivel === 'falta') return a.fin < 1 ? 'tu plan todavía está en cero.' : `con tu plan de hoy cubrís ${parteDe(a)}. te faltan ${falta(a.falta)} para tenerlo todo.`;
  return `con tu plan de hoy ${a.nivel === 'compras' ? `${TITULOS.compras.slice(0, -1)}: te quedan ${usd(a.sobra)}.` : enUnaLinea(a, true)}`;
}

/* ——— The bar and the list ——— */

const MARCA = '<svg class="cubre-marca" viewBox="0 0 24 24" aria-hidden="true"><circle class="cubre-aro" cx="12" cy="12" r="9.500"/><circle class="cubre-arco" cx="12" cy="12" r="9.500" pathLength="100" transform="rotate(-90 12 12)"/><circle class="cubre-disco" cx="12" cy="12" r="11"/><path class="cubre-tilde" pathLength="100" d="M7 12.400L10.600 16L17.200 8.800"/></svg>';
const PARA_QUE = 'por si sube el dólar, el vuelo o surge algo allá. sin esto igual podés viajar, pero vas justo.';

const estadoDe = (x) => ({ todo: 'cubierto', parte: `faltan ${falta(x.falta)}`, nada: 'todavía no', tengo: 'no suma' })[x.estado];

/** The rows of the list. Shopping takes whatever is left, or what they set aside if that is more. */
function filasDe(a) {
  const { compras } = a;
  const deCompras = compras.falta ? compras : { usd: a.sobra, tiene: a.sobra, estado: a.sobra >= 1 ? 'todo' : 'nada', dice: a.sobra >= 1 ? 'para gastar allá' : 'todavía no' };
  return [
    { nombre: 'pasaje', ...a.pasaje },
    ...a.partes,
    ...(a.imprevistos ? [{ nombre: 'plata para imprevistos', nota: PARA_QUE, aparte: true, ...a.imprevistos }] : []),
    { nombre: 'para compras', aparte: !a.imprevistos, ultima: true, ...deCompras },
  ];
}

/**
 * Keeps the bar in `barra` and the list in `lista`. They are built once and then only change, so what moves can be seen.
 * `alTener(yes)`: they said they have the warm clothes, or that they do not.
 */
export function crearCobertura({ barra, lista, alTener }) {
  let firma;
  lista.addEventListener('click', ({ target }) => {
    const boton = target.closest('.cubre-tengo');
    if (boton) alTener(boton.getAttribute('aria-pressed') !== 'true');
  });

  function arma(filas) {
    const tramos = filas.filter((x) => !x.ultima);
    barra.setAttribute('aria-hidden', 'true');
    barra.innerHTML = `<div class="cubre-barra">${tramos.map((x) => `<i class="cubre-tramo${x.aparte ? ' cubre-aparte' : ''}"><b></b></i>`).join('')}</div><span class="cubre-hoy" hidden>hoy</span>`;
    lista.innerHTML = `<ul class="cubre-lista">${filas.map((x) => `<li class="cubre-fila${x.aparte ? ' cubre-aparte' : ''}">${MARCA}
<div class="cubre-nombre"><span>${seguro(x.nombre)}</span>${x.abrigo ? `<button type="button" class="cubre-tengo" aria-label="ya la tengo: ${seguro(x.nombre)}"><span>ya la tengo</span></button>` : ''}</div>
<div class="cubre-plata"><strong></strong><small></small></div>${x.nota ? `<small class="cubre-nota">${x.nota}</small>` : ''}</li>`).join('')}</ul>`;
    // from empty, so the first time it fills up too
    barra.firstElementChild.style.setProperty('--lleno', 0);
    void barra.offsetWidth;
  }

  /** `d` and `a` come from partes.js. `ya`: what they have saved today, to mark it on the bar. */
  return function pinta(d, a, { ya = 0 } = {}) {
    const filas = filasDe(a);
    const nueva = JSON.stringify(filas.map((x) => [x.nombre, x.abrigo, x.aparte]));
    if (nueva !== firma || !barra.firstElementChild) arma(filas);
    firma = nueva;
    const tramos = barra.firstElementChild;
    let desde = 0;
    filas.filter((x) => !x.ultima).forEach((x, i) => {
      const tramo = tramos.children[i];
      const fuera = x.estado === 'tengo';
      tramo.classList.toggle('cubre-fuera', fuera);
      tramo.style.setProperty('--mide', Math.max(0.01, x.usd));
      tramo.style.setProperty('--desde', desde);
      if (!fuera) desde += x.usd;
    });
    tramos.style.setProperty('--lleno', Math.min(d.meta, a.fin));
    const hoy = barra.lastElementChild;
    hoy.hidden = !(ya >= 1 && ya < d.meta);
    hoy.style.setProperty('--p', Math.min(100, (ya / d.meta) * 100));
    filas.forEach((x, i) => {
      const li = lista.firstElementChild.children[i];
      const [plata, estado] = li.querySelector('.cubre-plata').children;
      li.dataset.cubre = x.estado;
      li.firstElementChild.style.setProperty('--p', x.estado === 'parte' ? Math.max(4, (x.tiene / x.usd) * 100) : 0);
      plata.textContent = usd(x.usd);
      estado.textContent = x.dice ?? estadoDe(x);
      li.querySelector('.cubre-tengo')?.setAttribute('aria-pressed', x.estado === 'tengo');
    });
  };
}
