// The way in for someone new: one thing at a time, and what was written stays if the phone locks or reloads.
import { leerNumero } from './cuentas.js';
import { mesLargo, numero, pesos, seguro, usd } from './formato.js';
import { pronostico } from './grupo.js';
import { crearTaller, retrato, sorpresa } from './taller.js';

const PASOS = ['nombre', 'mono', 'tiene', 'pone', 'listo'];
const FLECHA = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M12 4L6 10L12 16"/></svg>';

/** The new monkey starts with something of its own already. */
const vacio = () => ({ paso: 0, nombre: '', mono: sorpresa(), tiene: { texto: '', moneda: 'USD' }, pone: { texto: '', moneda: 'USD' } });

/**
 * `vista`: gives the data as they are now. `memoria`: { lee, guarda, borra } on this device.
 * `entra`: sends everything; throws if it did not get there. `atras`: back to the hello.
 */
export function crearLlegada({ el, pone, vista, hoy, invitan, memoria, entra, atras, quieto }) {
  let va = null;
  let taller = null;
  let ocupado = false;
  let vozTimer;

  function lee() {
    try {
      const antes = JSON.parse(memoria.lee());
      const base = vacio();
      const plata = (x) => ({ texto: String(x?.texto ?? '').slice(0, 20), moneda: x?.moneda === 'ARS' ? 'ARS' : 'USD' });
      return antes ? {
        paso: Math.min(PASOS.length - 1, Math.max(0, antes.paso | 0)), nombre: String(antes.nombre ?? '').slice(0, 24),
        mono: { ...base.mono, ...antes.mono }, tiene: plata(antes.tiene), pone: plata(antes.pone),
      } : null;
    } catch { return null; }
  }
  const guarda = () => memoria.guarda(JSON.stringify(va));
  const monto = ({ texto, moneda }) => ({ monto: texto.trim() ? leerNumero(texto) : 0, moneda });
  const cuenta = (pone = monto(va.pone)) => pronostico({ viaje: vista().viaje, tiene: monto(va.tiene), pone, hoy: hoy() });
  const enMoneda = (n, moneda) => (moneda === 'ARS' ? pesos(n) : usd(n));

  /* ——— Each step ——— */

  const pidePlata = (cual, etiqueta) => `
<div class="junto plata"><label class="oculto" for="paso-monto">${etiqueta}</label>
<input id="paso-monto" inputmode="decimal" placeholder="0" enterkeyhint="done" autocomplete="off" value="${seguro(va[cual].texto)}" aria-describedby="paso-aviso" />
<div class="segmentos" id="paso-moneda" role="group" aria-label="moneda">${[['USD', 'usd'], ['ARS', 'pesos']].map(([v, t]) => `<button type="button" data-v="${v}" aria-pressed="${va[cual].moneda === v}">${t}</button>`).join('')}</div></div>`;
  const quienVe = '<p class="quien-ve">esto lo ves solo vos. los demás ven nada más que el total de todos.</p>';

  const VISTAS = {
    nombre: () => `<h2 tabindex="-1">¿cómo te llamás?</h2>
<p class="ayuda">así te van a ver los demás.</p>
<label class="oculto" for="paso-nombre">tu nombre</label>
<input id="paso-nombre" class="paso-grande" maxlength="24" autocomplete="given-name" autocapitalize="words" spellcheck="false" enterkeyhint="next" placeholder="tu nombre" value="${seguro(va.nombre)}" aria-describedby="paso-aviso" />`,
    mono: () => '<h2 tabindex="-1">armá tu mono</h2><div id="paso-taller"></div>',
    tiene: () => `<h2 tabindex="-1">¿cuánto tenés hoy?</h2>
<p class="ayuda">lo que ya tengas guardado para el viaje. si arrancás de cero, está perfecto.</p>
${pidePlata('tiene', 'cuánto tenés hoy')}<p class="paso-nota" id="paso-nota"></p>${quienVe}`,
    pone: () => `<h2 tabindex="-1">¿cuánto podés poner por mes?</h2>
${pidePlata('pone', 'cuánto podés poner por mes')}<div id="paso-respuesta" class="respuesta"></div>${quienVe}`,
    listo: () => {
      const c = cuenta();
      const p = monto(va.pone);
      return `<h2 tabindex="-1">¿vamos, ${seguro(va.nombre)}?</h2>
<div class="resumen"><div class="resumen-mono">${retrato('mono-resumen', va.mono)}</div>
<ul class="datos"><li><span>hoy tenés</span><strong>${usd(c.inicial)}</strong></li>
<li><span>ponés por mes</span><strong>${enMoneda(p.monto, p.moneda)}</strong></li>
<li><span>juntás el pasaje</span><strong>${c.inicial >= vista().viaje.pasaje ? 'ya está' : c.pasaje ? mesLargo(c.pasaje) : 'más adelante lo vemos'}</strong></li>
<li><span>al viaje llegás con</span><strong>${usd(c.fin)}</strong></li></ul></div>
<p class="ayuda">tu mono se mete a la pileta con ${seguro(invitan())} y el agua sube con lo tuyo. todo esto lo podés cambiar después.</p>
<p class="quien-ve">guardá el link de la invitación: con él volvés a entrar desde otro dispositivo.</p>`;
    },
  };

  /** The answer to how much per month, live. */
  function responde() {
    const { moneda } = va.pone;
    const { monto: n } = monto(va.pone);
    const caja = el.querySelector('#paso-respuesta');
    const c = cuenta({ monto: n > 0 ? n : 0, moneda });
    const { viaje } = vista();
    const usa = `<button type="button" class="boton" id="paso-usar" data-n="${c.hace}">poner ${enMoneda(c.hace, moneda)} por mes</button>`;
    const pasaje = c.inicial >= viaje.pasaje ? 'el pasaje ya lo tenés.' : c.pasaje
      ? `el pasaje lo tenés en ${mesLargo(c.pasaje)}.${c.tarde ? ` conviene un poco antes, para ${mesLargo(viaje.limite)}.` : ''}` : '';
    const [titulo, texto, boton] = c.listo
      ? ['ya tenés todo tu viaje.', 'lo que pongas de ahora en más es para gastar allá.', '']
      : !(n > 0) ? [`${usd(c.hace === 0 ? 0 : c.meta)} es tu viaje completo.`, `pasaje, alojamiento, trenes y comida. ${c.meses === 1 ? 'queda un mes' : `quedan ${c.meses} meses`} para juntarlo.`, usa]
        : c.llega ? ['llegás.', `en ${mesLargo(viaje.viaje)} vas a tener ${usd(c.fin)} y tu viaje cuesta ${usd(c.meta)}. ${pasaje}`, '']
          : [`con eso juntás ${usd(c.fin)}.`, `tu viaje cuesta ${usd(c.meta)}. ${pasaje} con ${enMoneda(c.hace, moneda)} por mes llegás. también podés arrancar así e ir subiendo.`, usa];
    if (!caja.firstElementChild) caja.innerHTML = '<div class="avance"><span></span><i></i><b>pasaje</b></div><div></div>';
    const [barra, dice] = caja.children;
    barra.children[0].style.setProperty('--p', Math.min(100, (c.fin / c.meta) * 100));
    for (const x of [barra.children[1], barra.children[2]]) x.style.setProperty('--p', Math.min(92, (viaje.pasaje / c.meta) * 100));
    barra.className = `avance ${`tono-${va.mono.color}`}`;
    const foco = document.activeElement?.id === 'paso-usar';
    dice.innerHTML = `<p class="respuesta-titulo">${titulo}</p><p>${texto}</p>${boton}`;
    if (foco) (el.querySelector('#paso-usar') ?? el.querySelector('#paso-monto')).focus({ preventScroll: true });
    clearTimeout(vozTimer);
    vozTimer = setTimeout(() => { const voz = el.querySelector('#paso-voz'); if (voz) voz.textContent = `${titulo} ${texto}`; }, 900);
  }

  function enDolares() {
    const { monto: n, moneda } = monto(va.tiene);
    el.querySelector('#paso-nota').textContent = moneda === 'ARS' && n > 0 ? `son ${usd(n / vista().viaje.dolar)}.` : '';
  }

  function avisa(texto, campo) {
    el.querySelector('#paso-aviso').textContent = texto;
    const x = campo && el.querySelector(campo);
    if (!x) return;
    x.setAttribute('aria-invalid', 'true');
    x.focus();
  }

  function muestra(sentido = 0) {
    const cual = PASOS[va.paso];
    const ultimo = va.paso === PASOS.length - 1;
    pone(el, `<form class="paso" novalidate><div class="paso-cabeza"><button type="button" class="redondo" id="paso-atras" aria-label="volver">${FLECHA}</button>
<div class="paso-avance" role="img" aria-label="paso ${va.paso + 1} de ${PASOS.length}">${PASOS.map((_, i) => `<i${i <= va.paso ? ' class="hecho"' : ''}></i>`).join('')}</div></div>
<div class="paso-cuerpo paso-${cual}">${VISTAS[cual]()}</div>
<div class="paso-pie"><p class="aviso mal" id="paso-aviso" role="alert"></p><button class="boton ${ultimo ? 'rojo' : 'fuerte'}" id="paso-seguir">${ultimo ? 'meterme a la pileta' : 'seguir'}</button></div>
<p class="oculto" id="paso-voz" role="status"></p></form>`);
    taller = cual !== 'mono' ? null : crearTaller({
      el: el.querySelector('#paso-taller'), id: 'mono-propio', mono: va.mono, quieto,
      alCambiar: (mono) => { va.mono = mono; guarda(); },
    });
    if (cual === 'pone') responde();
    if (cual === 'tiene') enDolares();
    scrollTo({ top: 0, behavior: 'instant' });
    if (sentido && !quieto.matches) el.querySelector('.paso-cuerpo').animate([{ opacity: 0, transform: `translateX(${sentido * 28}px)` }, { opacity: 1, transform: 'none' }], { duration: 420, easing: 'cubic-bezier(0.19, 1, 0.22, 1)' });
    el.querySelector('h2').focus({ preventScroll: true });
  }

  function pasa(n) {
    va.paso += n;
    guarda();
    muestra(n);
  }

  async function sigue() {
    const cual = PASOS[va.paso];
    avisa('');
    if (cual === 'nombre') {
      va.nombre = va.nombre.trim().replace(/\s+/g, ' ');
      if (!va.nombre) return avisa('escribí tu nombre para seguir.', '#paso-nombre');
    }
    if (cual === 'tiene' || cual === 'pone') {
      const { monto: n, moneda } = monto(va[cual]);
      if (!(n >= 0)) return avisa('escribilo con números. si es nada, dejá 0.', '#paso-monto');
      if ((moneda === 'ARS' ? n / vista().viaje.dolar : n) > 1_000_000) return avisa('es demasiado. fijate si no sobran ceros.', '#paso-monto');
    }
    if (cual !== 'listo') return pasa(1);
    const boton = el.querySelector('#paso-seguir');
    ocupado = boton.disabled = true;
    boton.classList.add('guardando');
    const p = monto(va.pone);
    try {
      await entra({ type: 'unirse', nombre: va.nombre, mono: va.mono, inicial: Math.round(cuenta().inicial * 100) / 100, porMes: { v: p.monto, c: p.moneda } });
    } catch (error) {
      if (va) avisa(error.status === 400 ? 'hay un dato que no se pudo guardar. volvé y revisalo.' : 'no se pudo entrar. revisá la conexión y tocá de nuevo. lo que escribiste sigue acá.');
    } finally {
      ocupado = boton.disabled = false;
      boton.classList.remove('guardando');
    }
  }

  el.addEventListener('submit', (event) => { event.preventDefault(); if (!ocupado) sigue(); });
  el.addEventListener('input', ({ target }) => {
    target.removeAttribute('aria-invalid');
    el.querySelector('#paso-aviso').textContent = '';
    if (target.id === 'paso-nombre') va.nombre = target.value;
    if (target.id === 'paso-monto') {
      const cual = PASOS[va.paso];
      va[cual].texto = target.value;
      if (cual === 'pone') responde();
      else enDolares();
    }
    guarda();
  });
  el.addEventListener('click', ({ target }) => {
    const boton = target.closest('button');
    if (!boton || ocupado) return;
    if (boton.id === 'paso-atras') return va.paso ? pasa(-1) : atras();
    const cual = PASOS[va.paso];
    if (boton.id === 'paso-usar') {
      va.pone.texto = numero(Number(boton.dataset.n));
      el.querySelector('#paso-monto').value = va.pone.texto;
      guarda();
      return responde();
    }
    if (boton.closest('#paso-moneda')) {
      va[cual].moneda = boton.dataset.v;
      for (const x of boton.parentElement.children) x.setAttribute('aria-pressed', x === boton);
      guarda();
      if (cual === 'pone') responde();
      else enDolares();
    }
  });

  return {
    /** There is something half done on this device. */
    get empezada() { return Boolean(lee()); },
    get abierta() { return Boolean(va); },
    abre() {
      va = lee() ?? vacio();
      guarda();
      el.hidden = false;
      muestra(1);
    },
    cierra() {
      va = taller = null;
      clearTimeout(vozTimer);
      el.hidden = true;
      el.innerHTML = '';
    },
  };
}
