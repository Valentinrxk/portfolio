// Where someone makes their own monkey: a big one that reacts, and what can be changed in it.
import { crearFigura, enteroDe } from './monos.js';

export const PARTES = {
  pelo: { titulo: 'pelo', opciones: { plata: 'plata', canela: 'canela', miel: 'miel', humo: 'humo' } },
  ojos: { titulo: 'ojos', opciones: { simples: 'simples', pestanas: 'con pestañas', dormilones: 'dormilones' } },
  lleva: { titulo: 'qué lleva', opciones: { bufanda: 'bufanda', anteojos: 'anteojos', panuelo: 'pañuelo', lazo: 'moño', aros: 'aros', flor: 'flor' } },
  color: { titulo: 'color', opciones: { verde: 'verde', mostaza: 'mostaza', violeta: 'violeta', rosa: 'rosa', petroleo: 'petróleo' } },
};

const alAzar = (lista) => lista[Math.floor(Math.random() * lista.length)];
/** Any monkey, but never the same one twice in a row. */
export function sorpresa(antes) {
  const mono = Object.fromEntries(Object.entries(PARTES).map(([parte, { opciones }]) => [parte, alAzar(Object.keys(opciones))]));
  return antes && Object.keys(mono).every((parte) => mono[parte] === antes[parte]) ? sorpresa(antes) : mono;
}

/** The whole monkey, alone. `id` has to be its own: two drawings with one id would share their insides. */
export const retrato = (id, mono, puesto) => {
  const fig = crearFigura({ id, mono, puesto });
  return `<svg class="a-solas retrato" viewBox="${puesto ? '-176 -422 352 440' : '-142 -340 284 358'}" aria-hidden="true">${enteroDe(fig)}</svg>`;
};

/** It blinks and gives a little jump, so it is clear that it liked it. */
export function brinca(dibujo, quieto) {
  const suyo = dibujo.querySelector('.mono');
  suyo.classList.add('pestanea');
  setTimeout(() => suyo.classList.remove('pestanea'), 190);
  if (quieto.matches) return;
  dibujo.firstElementChild.animate([
    { transform: 'none' }, { transform: 'scale(1.04, 0.95)', offset: 0.18 }, { transform: 'translateY(-14px) scale(0.98, 1.03)', offset: 0.5 },
    { transform: 'scale(1.025, 0.97)', offset: 0.82 }, { transform: 'none' },
  ], { duration: 460, easing: 'cubic-bezier(0.3, 0, 0.3, 1)' });
}

const boton = (parte, valor, texto) => (parte === 'pelo' || parte === 'color'
  ? `<button type="button" class="muestra" data-parte="${parte}" data-v="${valor}" aria-label="${texto}"><i class="${parte === 'pelo' ? 'pelo' : 'de'}-${valor}"></i></button>`
  : `<button type="button" data-parte="${parte}" data-v="${valor}">${texto}</button>`);

/** `el` gets the whole thing. `ropa`: what they have from the shop on, by what is chosen. Gives back how to read it. */
export function crearTaller({ el, id, mono, quieto, ropa = () => undefined, alCambiar = () => {} }) {
  let elegido = { ...mono };
  el.innerHTML = `<div class="taller">
<div class="taller-mono"><div class="taller-dibujo"></div><button type="button" class="boton" data-sorpresa>sorpresa</button></div>
<div class="taller-partes">${Object.entries(PARTES).map(([parte, { titulo, opciones }]) => `<div class="taller-parte ${parte === 'pelo' || parte === 'color' ? 'con-muestras' : `con-textos es-${parte}`}" role="group" aria-label="${titulo}"><span aria-hidden="true">${titulo}</span><div>${Object.entries(opciones).map(([valor, texto]) => boton(parte, valor, texto)).join('')}</div></div>`).join('')}</div>
<p class="oculto" role="status"></p></div>`;
  const dibujo = el.querySelector('.taller-dibujo');
  const voz = el.querySelector('[role=status]');

  function marca() {
    for (const x of el.querySelectorAll('[data-parte]')) x.setAttribute('aria-pressed', elegido[x.dataset.parte] === x.dataset.v);
  }
  const reacciona = () => brinca(dibujo, quieto);
  function cambia(nuevo) {
    elegido = nuevo;
    dibujo.innerHTML = retrato(id, elegido, ropa(elegido));
    marca();
    reacciona();
    alCambiar({ ...elegido });
  }
  el.firstElementChild.onclick = (event) => {
    const x = event.target.closest('button');
    if (!x) return;
    if (x.dataset.parte) {
      if (elegido[x.dataset.parte] === x.dataset.v) return reacciona();
      return cambia({ ...elegido, [x.dataset.parte]: x.dataset.v });
    }
    cambia(sorpresa(elegido));
    voz.textContent = Object.entries(PARTES).map(([parte, { titulo, opciones }]) => `${titulo}: ${opciones[elegido[parte]]}`).join(', ');
  };
  dibujo.innerHTML = retrato(id, elegido, ropa(elegido));
  marca();
  return { get mono() { return { ...elegido }; } };
}
