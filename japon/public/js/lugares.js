// The list of places, to find them from the street. What to show is worked out in listado.js.
import { DONDE_TODO, HOY, categoriasEn, diaEnJapon, encuentra, hayEn, quedan, simple } from './listado.js';
import { nombreMes, seguro } from './formato.js';
import { diaEnPalabras } from './recorrido.js';

/** Days in a line: 'mié 1 y vie 3 de mayo'. The month is said once, after the last of its days. */
export function enDias(dias) {
  const orden = [...dias].sort();
  const partes = orden.map((fecha, i) => {
    const { corto, numero } = diaEnPalabras(fecha);
    const mes = fecha.slice(0, 7);
    return `${corto} ${numero}${orden[i + 1]?.slice(0, 7) === mes ? '' : ` de ${nombreMes(mes)}`}`;
  });
  return partes.length > 1 ? `${partes.slice(0, -1).join(', ')} y ${partes.at(-1)}` : partes.join('');
}
export const enEstacion = (text) => (/^(estaci[oó]n|parada)/i.test(text) ? text : `estación ${text}`);
/** The text ready for the page, with its Japanese marked as such: another voice reads it, with its own letters. */
export const conJapones = (text) => seguro(text).replace(/[\u3005-\u30ff\u3400-\u9fff\uff00-\uffef]+/g, (x) => `<span lang="ja">${x}</span>`);

const enJapones = (text) => `<span lang="ja">${seguro(text)}</span>`;
// an address breaks after its prefecture, its city or its ward, not in the middle of a name
const porPartes = (text) => seguro(text).replace(/[都道府県市区町村郡](?=[^\d\s])|(\d+(?:-\d+)+)/g, (x, numeros) => (numeros ? `<span class="numeros">${x}</span>` : `${x}<wbr>`));
// and a name where it changes from one kind of letters to another, which is where its words tend to end
const porPalabras = (text) => seguro(text).replace(/([\u30a0-\u30ff])(?=[\u3041-\u309f\u3400-\u9fff])|([\u3041-\u309f\u3400-\u9fff])(?=[\u30a0-\u30ff])/g, '$&<wbr>');

// the row already says what it is: 'salida: salida norte' would say it twice
const sinRotulo = (rotulo, text) => text.replace(new RegExp(`^${rotulo}\\s+(?=\\S)`, 'i'), '');
const DATOS = [['llegar', 'cómo llegar'], ['salida', 'salida'], ['piso', 'piso'], ['horario', 'horario'], ['cierra', 'día de cierre'], ['direccion', 'dirección'], ['nota', 'nota']];

// some call themselves the same in Japan: once is enough
const conOtroNombre = ({ nombre, japones }) => japones && simple(japones) !== simple(nombre);

const PUNTA = '<svg class="sitio-punta" viewBox="0 0 12 12" aria-hidden="true"><path d="M2 4L6 8L10 4"/></svg>';
const PIN = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 14.500C5 11.300 3.200 8.900 3.200 6.500a4.800 4.800 0 0 1 9.600 0C12.800 8.900 11 11.300 8 14.500Z"/><circle cx="8" cy="6.500" r="1.600"/></svg>';

/** `cara()` gives the face for an empty search, or nothing if there is nobody to draw yet. `quieto`: the media query of reduced motion. */
export function crearLugares({ pone, quieto, cara }) {
  const $ = (id) => document.getElementById(id);
  const caja = $('zonas');
  const filtros = $('filtros');
  const marca = $('filtros-marca');       // its bottom is where the filters are before they get stuck
  const buscar = $('buscar');
  const cartel = $('mostrar');

  let datos = null;
  let firma = 'null';
  let hoy = '';
  const filtro = { donde: DONDE_TODO, categoria: null };
  const abiertos = new Set();

  const lugarDe = (el) => datos.lugares.find((l) => l.id === el.closest('.sitio').dataset.id);

  /* ——— Drawing it ——— */

  const duda = (l, campo) => (l.sinConfirmar?.includes(campo) ? ' <em class="sin-confirmar">sin confirmar</em>' : '');

  function detalle(l) {
    const filas = DATOS.filter(([campo]) => l[campo]).map(([campo, rotulo]) => `<div><dt>${rotulo}</dt><dd>${campo === 'direccion' ? enJapones(l.direccion) : conJapones(sinRotulo(campo, l[campo]))}${duda(l, campo)}</dd></div>`);
    if (l.fuente) filas.push(`<div><dt>fuente</dt><dd><a href="${seguro(l.fuente)}" target="_blank" rel="noopener noreferrer">${seguro(new URL(l.fuente).hostname.replace(/^www\./, ''))}</a></dd></div>`);
    return filas.join('');
  }

  function sitio(l) {
    const mas = detalle(l);
    const abierto = abiertos.has(l.id);
    const titulo = `<span><span class="sitio-nombre">${conJapones(l.nombre)}</span>${conOtroNombre(l) ? `<span class="oculto">, </span><span class="sitio-japones">${enJapones(l.japones)}${duda(l, 'japones')}</span>` : ''}</span>`;
    const pie = [
      l.estacion && `<span class="sitio-estacion">${conJapones(enEstacion(l.estacion))}${duda(l, 'estacion')}</span>`,
      l.dias.length && `<span data-dias="${l.dias.join(' ')}">${enDias(l.dias)}</span>`,
      l.opcional && '<span class="si-pinta">si pinta</span>',
    ].filter(Boolean).join(' ');
    return `<article class="sitio" data-id="${l.id}">
<h4>${mas ? `<button type="button" class="sitio-titulo" id="titulo-${l.id}" aria-expanded="${abierto}" aria-controls="mas-${l.id}">${titulo}${PUNTA}</button>` : `<span class="sitio-titulo">${titulo}</span>`}</h4>
<p class="sitio-que">${conJapones(l.que)}</p>
${pie && `<p class="sitio-datos">${pie}</p>`}
<div class="sitio-acciones"><a class="boton" href="${seguro(l.mapa)}" target="_blank" rel="noopener noreferrer">${PIN}abrir en el mapa<span class="oculto">: ${seguro(l.nombre)}</span></a>${l.japones || l.direccion ? `<button type="button" class="boton" id="mostrar-${l.id}" data-mostrar><span class="letra" lang="ja" aria-hidden="true">あ</span>mostrar<span class="oculto"> en japonés: ${seguro(l.nombre)}</span></button>` : ''}</div>
${mas && `<div class="sitio-mas" id="mas-${l.id}"${abierto ? '' : ' inert'}><div><dl>${mas}</dl></div></div>`}</article>`;
  }

  /** The zones in the order of the trip. A city they come back to shows up again. */
  function opciones(zonas) {
    const grupos = [];
    for (const z of zonas) {
      if (grupos.at(-1)?.ciudad !== z.ciudad) grupos.push({ ciudad: z.ciudad, zonas: [] });
      grupos.at(-1).zonas.push(z);
    }
    return `<option value="${DONDE_TODO}">${DONDE_TODO}</option>${grupos.map((g) => `<optgroup label="${seguro(g.ciudad)}">${g.zonas.map((z) => `<option value="${z.id}">${seguro(z.nombre)}</option>`).join('')}</optgroup>`).join('')}`;
  }

  function construye() {
    const zonas = datos.zonas.filter((z) => hayEn(datos, z.id));
    pone($('filtro-donde'), opciones(zonas));
    pone($('filtro-categoria'), ['', ...categoriasEn(datos)].map((c, i) => `<button type="button" id="ficha-${i}" data-v="${seguro(c)}">${seguro(c || 'todo')}</button>`).join(''));
    pone(caja, zonas.map((z) => `<section class="zona" aria-labelledby="zona-${z.id}">
<header><h2 id="zona-${z.id}">${conJapones(z.nombre)}</h2>${z.ciudad === z.nombre ? '' : `<p>${conJapones(z.ciudad)}</p>`}</header>
<div>${categoriasEn(datos, z.id).map((c) => `<div class="rubro"><h3>${seguro(c)}</h3><div class="sitios">${datos.lugares.filter((l) => l.zona === z.id && l.categoria === c).map(sitio).join('')}</div></div>`).join('')}</div></section>`).join(''));
    // said once, for whoever goes up one floor too many
    $('listado-pisos').hidden = !datos.lugares.some((l) => /numeraci[oó]n japonesa/i.test(l.piso ?? ''));
  }

  /* ——— Filtering: everything stays in the page, so what remains can move to its new place ——— */

  const DESLIZA = 'cubic-bezier(0.19, 1, 0.22, 1)';
  const enVista = ({ top, bottom, height }) => height > 0 && bottom > -200 && top < innerHeight + 200;

  function acomoda(cambia) {
    if (quieto.matches || !caja.offsetParent) return cambia();
    const piezas = [...caja.querySelectorAll('.zona > header, .rubro > h3, .sitio')];
    const mide = () => new Map(piezas.map((el) => [el, el.getBoundingClientRect()]).filter(([, r]) => enVista(r)));
    const antes = mide();
    for (const x of caja.getAnimations({ subtree: true })) if (x.id === 'filtro') x.cancel();
    cambia();
    let nuevos = 0;
    for (const [el, r] of mide()) {
      const de = antes.get(el);
      const [dx, dy] = de ? [de.left - r.left, de.top - r.top] : [0, 0];
      if (de && Math.abs(dx) + Math.abs(dy) < 1) continue;
      if (de) el.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], { id: 'filtro', duration: 520, easing: DESLIZA });
      else el.animate([{ opacity: 0, transform: 'translateY(14px)' }, { opacity: 1, transform: 'none' }], { id: 'filtro', duration: 460, delay: Math.min(nuevos++, 8) * 28, easing: DESLIZA, fill: 'backwards' });
    }
  }

  function aplica() {
    const { donde, categoria } = filtro;
    const texto = buscar.value.trim();
    const siguen = new Set(quedan(datos, { donde, categoria, texto, hoy }).map((l) => l.id));
    for (const el of caja.querySelectorAll('.sitio')) el.hidden = !siguen.has(el.dataset.id);
    for (const el of caja.querySelectorAll('.rubro, .zona')) el.hidden = !el.querySelector('.sitio:not([hidden])');

    $('filtro-donde').value = donde === HOY ? DONDE_TODO : donde;
    $('filtro-hoy').hidden = !hayEn(datos, HOY, hoy);
    $('filtro-hoy').setAttribute('aria-pressed', donde === HOY);
    const ofrece = categoriasEn(datos, donde, hoy);
    for (const boton of $('filtro-categoria').children) {
      boton.setAttribute('aria-pressed', boton.dataset.v === (categoria ?? ''));
      boton.hidden = Boolean(boton.dataset.v) && !ofrece.includes(boton.dataset.v);
    }
    $('buscar-borrar').hidden = !buscar.value;
    for (const el of caja.querySelectorAll('[data-dias]')) {
      const dias = el.dataset.dias.split(' ');
      el.classList.toggle('es-hoy', dias.includes(hoy));
      el.textContent = dias.includes(hoy) ? 'hoy' : enDias(dias);
    }

    const lugar = donde === DONDE_TODO ? '' : donde === HOY ? ' para hoy' : ` en ${datos.zonas.find((z) => z.id === donde).nombre}`;
    const nada = $('sin-resultados');
    nada.hidden = siguen.size > 0;
    if (!siguen.size) {
      const masAlla = (lugar || categoria) && quedan(datos, { texto }).length;
      pone(nada, `${cara()}<div><p class="calma">no hay nada con “${conJapones(texto)}”${conJapones(lugar)}${categoria ? `, en ${seguro(categoria)}` : ''}.</p>
<div class="acciones"><button type="button" class="boton fuerte" data-limpia="texto">borrar la búsqueda</button>${masAlla ? '<button type="button" class="boton" data-limpia="filtros">buscar en todo el viaje</button>' : ''}</div></div>`);
    }
    $('listado-voz').textContent = siguen.size ? `${siguen.size} ${siguen.size === 1 ? 'lugar' : 'lugares'}${lugar}${categoria ? `, ${categoria}` : ''}` : 'no hay nada con esa búsqueda';
  }

  const pegadoEn = () => parseFloat(getComputedStyle(filtros).top) || 0;
  // stuck, they cover what goes by behind the bar
  const mira = () => filtros.classList.toggle('pegados', marca.getBoundingClientRect().bottom - 1 < pegadoEn());

  function filtra(cambio = {}) {
    Object.assign(filtro, cambio);
    // a place without that category shows all it has, sooner than nothing
    if (filtro.categoria && !categoriasEn(datos, filtro.donde, hoy).includes(filtro.categoria)) filtro.categoria = null;
    acomoda(() => {
      aplica();
      // from further down, back to where the list starts, right under the filters
      const top = Math.max(0, Math.ceil(marca.getBoundingClientRect().bottom + scrollY - pegadoEn()));
      if (scrollY > top) scrollTo({ top, behavior: 'instant' });
      mira();
    });
  }

  $('filtro-donde').onchange = ({ target }) => {
    filtra({ donde: target.value });
    $('filtro-categoria').scrollTo({ left: 0 });
  };
  $('filtro-hoy').onclick = () => {
    filtra({ donde: filtro.donde === HOY ? DONDE_TODO : HOY });
    $('filtro-categoria').scrollTo({ left: 0 });
  };
  $('filtro-categoria').onclick = ({ target }) => {
    const boton = target.closest('button');
    if (!boton) return;
    filtra({ categoria: boton.dataset.v === filtro.categoria ? null : boton.dataset.v || null });
    // the chosen one comes whole into view, with a piece of the next
    const fila = $('filtro-categoria');
    const [r, f] = [boton.getBoundingClientRect(), fila.getBoundingClientRect()];
    fila.scrollTo({ left: fila.scrollLeft + r.left - f.left - (f.width - r.width) / 2, behavior: quieto.matches ? 'instant' : 'smooth' });
  };
  function borra() {
    buscar.value = '';
    filtra();
    buscar.focus({ preventScroll: true });
  }
  buscar.oninput = () => filtra();
  buscar.onkeydown = (event) => {
    // enter puts the keyboard of the phone away
    if (event.key === 'Enter') buscar.blur();
    if (event.key !== 'Escape' || !buscar.value) return;
    event.preventDefault();
    borra();
  };
  $('buscar-borrar').onclick = borra;
  $('sin-resultados').onclick = ({ target }) => {
    const { limpia } = target.closest('button')?.dataset ?? {};
    if (limpia === 'texto') borra();
    if (limpia !== 'filtros') return;
    filtra({ donde: DONDE_TODO, categoria: null });
    buscar.focus({ preventScroll: true });
  };

  addEventListener('scroll', () => { if (datos && caja.offsetParent) mira(); }, { passive: true });
  new ResizeObserver(() => document.documentElement.style.setProperty('--filtros', `${filtros.offsetHeight}px`)).observe(filtros);

  caja.onclick = ({ target }) => {
    if (target.closest('[data-mostrar]')) return muestra(lugarDe(target));
    const titulo = target.closest('button.sitio-titulo');
    if (!titulo) return;
    const { id } = lugarDe(titulo);
    const abre = !abiertos.has(id);
    if (abre) abiertos.add(id);
    else abiertos.delete(id);
    titulo.setAttribute('aria-expanded', abre);
    $(`mas-${id}`).inert = !abre;
  };

  /* ——— The card to show to someone ——— */

  let enCartel = null;
  let vuelta;
  const copia = $('cartel-copiar');
  const avisa = (text) => { $('cartel-aviso').textContent = text; };

  /** As big as it fits. */
  function ajusta() {
    const texto = $('cartel-texto');
    $('cartel-nombre').classList.remove('partido');
    for (let letra = Math.min(innerWidth * 0.3, 210); ; letra *= 0.94) {
      texto.style.setProperty('--letra', `${letra.toFixed(1)}px`);
      // a word is cut only when whole it would be too small
      if (letra < 46) $('cartel-nombre').classList.add('partido');
      if (letra < 30 || (texto.scrollHeight <= texto.clientHeight && texto.scrollWidth <= texto.clientWidth)) return;
    }
  }
  function reposo() {
    clearTimeout(vuelta);
    copia.classList.remove('copiado');
    copia.textContent = enCartel.direccion ? 'copiar la dirección' : 'copiar el nombre';
    const dudas = [['japones', 'el nombre'], ['direccion', 'la dirección']].filter(([campo]) => enCartel.sinConfirmar?.includes(campo)).map(([, x]) => x);
    avisa(dudas.length ? `${dudas.join(' y ')}, sin confirmar.` : '');
  }
  function muestra(l) {
    enCartel = l;
    $('cartel-texto').innerHTML = `<p class="cartel-nombre" id="cartel-nombre"${l.japones ? ' lang="ja"' : ''}>${l.japones ? porPalabras(l.japones) : conJapones(l.nombre)}</p>${l.direccion ? `<p class="cartel-direccion" lang="ja">${porPartes(l.direccion)}</p>` : ''}`;
    $('cartel-cual').innerHTML = conOtroNombre(l) ? conJapones(l.nombre) : '';
    reposo();
    cartel.showModal();
    ajusta();
  }
  copia.onclick = async () => {
    clearTimeout(vuelta);
    try {
      await navigator.clipboard.writeText(enCartel.direccion ?? enCartel.japones);
    } catch {
      getSelection().selectAllChildren($('cartel-texto').lastElementChild);
      avisa('no se pudo copiar solo. quedó elegido para copiarlo a mano.');
      return ajusta();
    }
    copia.textContent = enCartel.direccion ? 'dirección copiada' : 'nombre copiado';
    copia.classList.add('copiado');
    avisa('ya se puede pegar en otra app.');
    vuelta = setTimeout(reposo, 2600);
  };
  cartel.addEventListener('close', () => clearTimeout(vuelta));
  addEventListener('resize', () => cartel.open && ajusta());

  /** Another day in Japan: what is for today changes. */
  function alDia() {
    const nuevo = diaEnJapon(new Date());
    if (!datos || nuevo === hoy) return;
    hoy = nuevo;
    revisa();
    aplica();
  }
  /** What was chosen may not be there any more. */
  function revisa() {
    if (filtro.donde !== DONDE_TODO && !hayEn(datos, filtro.donde, hoy)) filtro.donde = DONDE_TODO;
    if (!categoriasEn(datos, filtro.donde, hoy).includes(filtro.categoria)) filtro.categoria = null;
  }
  document.addEventListener('visibilitychange', () => document.hidden || alDia());

  return {
    /** The places, or nothing. The same ones touch nothing: filters, open ones and scroll stay. */
    pinta(nuevos) {
      const nueva = JSON.stringify(nuevos ?? null);
      if (nueva === firma) return alDia();
      firma = nueva;
      datos = nuevos ?? null;
      if (datos) {
        hoy = diaEnJapon(new Date());
        revisa();
        construye();
        return aplica();
      }
      // signed out: nothing of it is left in the page
      if (cartel.open) cartel.close();
      for (const id of ['zonas', 'filtro-donde', 'filtro-categoria', 'sin-resultados', 'listado-voz', 'cartel-texto', 'cartel-cual']) $(id).textContent = '';
      Object.assign(filtro, { donde: DONDE_TODO, categoria: null });
      buscar.value = '';
      abiertos.clear();
      enCartel = null;
    },
    /** They are the ones kept on the device: the page could not ask for them. */
    sinConexion(si) { $('listado-nota').hidden = !si; },
    /** On screen, or not any more. */
    seVe(si) {
      if (si) {
        alDia();
        mira();
      } else if (cartel.open) cartel.close();
    },
  };
}
