// The way in for someone new: one thing at a time, and what was written stays if the phone locks or reloads.
import { crearCobertura, enUnaLinea, veredicto } from './cobertura.js';
import { leerNumero } from './cuentas.js';
import { mesLargo, numero, pesos, seguro, usd } from './formato.js';
import { pronostico } from './grupo.js';
import { crearTaller, retrato, sorpresa } from './taller.js';

const PASOS = ['nombre', 'mono', 'tiene', 'pone', 'listo'];
const FLECHA = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M12 4L6 10L12 16"/></svg>';

/** The new monkey starts with something of its own already. */
const vacio = () => ({ paso: 0, nombre: '', mono: sorpresa(), tiene: { texto: '', moneda: 'USD' }, pone: { texto: '', moneda: 'USD' }, abrigo: false });

/**
 * `vista`: gives the data as they are now. `memoria`: { lee, guarda, borra } on this device.
 * `entra`: sends everything; throws if it did not get there. `atras`: back to the hello.
 */
export function crearLlegada({ el, pone, vista, hoy, invitan, memoria, entra, atras, quieto }) {
  let va = null;
  let taller = null;
  let cobertura = null;
  let nivel = null;                    // of the last answer, to tell when it changes
  let ocupado = false;
  let vozTimer;

  function lee() {
    try {
      const antes = JSON.parse(memoria.lee());
      const base = vacio();
      const plata = (x) => ({ texto: String(x?.texto ?? '').slice(0, 20), moneda: x?.moneda === 'ARS' ? 'ARS' : 'USD' });
      return antes ? {
        paso: Math.min(PASOS.length - 1, Math.max(0, antes.paso | 0)), nombre: String(antes.nombre ?? '').slice(0, 24),
        mono: { ...base.mono, ...antes.mono }, tiene: plata(antes.tiene), pone: plata(antes.pone), abrigo: antes.abrigo === true,
      } : null;
    } catch { return null; }
  }
  const guarda = () => memoria.guarda(JSON.stringify(va));
  const monto = ({ texto, moneda }) => ({ monto: texto.trim() ? leerNumero(texto) : 0, moneda });
  // only if there is such a part in the trip
  const tieneAbrigo = () => va.abrigo && Boolean(vista().viaje.partes?.some((p) => p.abrigo));
  const cuenta = (pone = monto(va.pone)) => pronostico({ viaje: vista().viaje, tiene: monto(va.tiene), pone, hoy: hoy(), abrigo: tieneAbrigo() });
  const enMoneda = (n, moneda) => (moneda === 'ARS' ? pesos(n) : usd(n));

  /* ——— Each step ——— */

  const pidePlata = (cual, etiqueta) => `
<div class="junto plata"><label class="oculto" for="paso-monto">${etiqueta}</label>
<input id="paso-monto" inputmode="decimal" placeholder="0" enterkeyhint="done" autocomplete="off" value="${seguro(va[cual].texto)}" aria-describedby="paso-aviso paso-nota" />
<div class="segmentos" id="paso-moneda" role="group" aria-label="moneda">${[['USD', 'usd'], ['ARS', 'pesos']].map(([v, t]) => `<button type="button" data-v="${v}" aria-pressed="${va[cual].moneda === v}">${t}</button>`).join('')}</div></div>
<p class="paso-nota" id="paso-nota"></p>`;
  const quienVe = '<p class="quien-ve">esto lo ves solo vos. los demás ven nada más que el total de todos.</p>';

  const VISTAS = {
    nombre: () => `<h2 tabindex="-1">¿cómo te llamás?</h2>
<p class="ayuda">así te van a ver los demás.</p>
<label class="oculto" for="paso-nombre">tu nombre</label>
<input id="paso-nombre" class="paso-grande" maxlength="24" autocomplete="given-name" autocapitalize="words" spellcheck="false" enterkeyhint="next" placeholder="tu nombre" value="${seguro(va.nombre)}" aria-describedby="paso-aviso" />`,
    mono: () => '<h2 tabindex="-1">armá tu mono</h2><div id="paso-taller"></div>',
    tiene: () => `<h2 tabindex="-1">¿cuánto tenés hoy?</h2>
<p class="ayuda">lo que ya tengas guardado para el viaje. si arrancás de cero, está perfecto.</p>
${pidePlata('tiene', 'cuánto tenés hoy')}${quienVe}`,
    pone: () => `<h2 tabindex="-1">¿cuánto podés poner por mes?</h2>
${pidePlata('pone', 'cuánto podés poner por mes')}<div id="paso-respuesta" class="respuesta"><p class="respuesta-titulo" id="paso-veredicto" tabindex="-1"></p><div id="paso-barra"></div>
<div class="respuesta-dice"><div><p></p><p></p><button type="button" class="boton" id="paso-usar" hidden></button></div></div><div id="paso-lista"></div></div>${quienVe}`,
    listo: () => {
      const c = cuenta();
      const p = monto(va.pone);
      return `<h2 tabindex="-1">¿vamos, ${seguro(va.nombre)}?</h2>
<div class="resumen"><div class="resumen-mono">${retrato('mono-resumen', va.mono)}</div>
<ul class="datos"><li><span>hoy tenés</span><strong>${usd(c.inicial)}</strong></li>
<li><span>ponés por mes</span><strong>${enMoneda(p.monto, p.moneda)}</strong></li>
<li><span>juntás el pasaje</span><strong>${c.inicial >= vista().viaje.pasaje ? 'ya está' : c.pasaje ? mesLargo(c.pasaje) : 'más adelante lo vemos'}</strong></li>
<li><span>al viaje llegás con</span><strong>${usd(c.fin)}</strong></li></ul></div>
<p class="resumen-dice">con eso ${enUnaLinea(c.alcance)}</p>
<p class="ayuda">tu mono se mete a la pileta con ${seguro(invitan())} y el agua sube con lo tuyo. todo esto lo podés cambiar después.</p>
<p class="quien-ve">guardá el link de la invitación: con él volvés a entrar desde otro dispositivo.</p>`;
    },
  };

  /** The answer to how much per month, live: how far it goes, on the bar, in words and part by part. */
  function responde() {
    const { moneda } = va.pone;
    const { monto: n } = monto(va.pone);
    const c = cuenta({ monto: n > 0 ? n : 0, moneda });
    const { viaje } = vista();
    const a = c.alcance;
    const hace = a.nivel === 'falta' ? c.haceViaje : a.imprevistos?.falta ? c.hace : null;
    const { titulo, texto } = veredicto(a, { hace: enMoneda(hace ?? 0, moneda), meses: c.meses, listo: c.listo });
    const pasaje = c.inicial >= viaje.pasaje ? 'el pasaje ya lo tenés.' : c.pasaje
      ? `el pasaje lo tenés en ${mesLargo(c.pasaje)}.${c.tarde ? ` conviene un poco antes, para ${mesLargo(viaje.limite)}.` : ''}` : '';
    const caja = el.querySelector('#paso-respuesta');
    const dice = caja.querySelector('.respuesta-dice');
    const [dentro] = dice.children;
    const [frase, delPasaje, usar] = dentro.children;
    const { height: antes } = dice.getBoundingClientRect();
    const estaba = nivel;
    nivel = `${a.nivel} ${a.fin < 1}`;
    caja.querySelector('#paso-veredicto').textContent = titulo;
    frase.textContent = texto;
    delPasaje.textContent = pasaje;
    delPasaje.hidden = !pasaje;
    const conFoco = document.activeElement === usar;
    usar.hidden = hace === null;
    usar.dataset.n = hace ?? '';
    usar.textContent = `poner ${enMoneda(hace ?? 0, moneda)} por mes`;
    // it did its work and it is gone: the focus goes to what it says now, not to the keyboard of the phone
    if (conFoco && usar.hidden) caja.querySelector('#paso-veredicto').focus({ preventScroll: true });
    caja.className = `respuesta tono-${va.mono.color}`;
    cobertura(c.desglose, a);
    deCambio();
    if (estaba !== null && !quieto.matches) {
      // what is below slides instead of jumping
      const { height } = dentro.getBoundingClientRect();
      if (Math.abs(height - antes) > 1) dice.animate([{ height: `${antes}px` }, { height: `${height}px` }], { duration: 360, easing: 'cubic-bezier(0.19, 1, 0.22, 1)' });
      if (estaba !== nivel) caja.querySelector('#paso-veredicto').animate([{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], { duration: 420, easing: 'cubic-bezier(0.19, 1, 0.22, 1)' });
    }
    clearTimeout(vozTimer);
    vozTimer = setTimeout(() => { const voz = el.querySelector('#paso-voz'); if (voz) voz.textContent = `${titulo} ${texto} ${pasaje}`; }, 900);
  }

  /** At how much the pesos are taken, whenever there are pesos in it. */
  function deCambio() {
    const { dolar } = vista().viaje;
    const { monto: n, moneda } = monto(va.tiene);
    const aca = PASOS[va.paso] === 'tiene';
    const hay = moneda === 'ARS' && (aca || n > 0);
    const son = aca && hay && n > 0 ? `son ${usd(n / dolar)}. ` : '';
    el.querySelector('#paso-nota').textContent = hay || (!aca && va.pone.moneda === 'ARS')
      ? `${son}tomamos el dólar a ${pesos(dolar)}. si sube, tus pesos rinden menos.` : '';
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
    nivel = null;
    cobertura = cual !== 'pone' ? null : crearCobertura({
      barra: el.querySelector('#paso-barra'), lista: el.querySelector('#paso-lista'),
      alTener: (abrigo) => { va.abrigo = abrigo; guarda(); responde(); },
    });
    if (cual === 'pone') responde();
    if (cual === 'tiene') deCambio();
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
      await entra({ type: 'unirse', nombre: va.nombre, mono: va.mono, inicial: Math.round(cuenta().inicial * 100) / 100, porMes: { v: p.monto, c: p.moneda }, ...(tieneAbrigo() && { abrigo: true }) });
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
      else deCambio();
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
      else deCambio();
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
      va = taller = cobertura = null;
      clearTimeout(vozTimer);
      el.hidden = true;
      el.innerHTML = '';
    },
  };
}
