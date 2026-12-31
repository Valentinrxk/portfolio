// The places of the trip, without the page: which ones to show, and in what order. It imports nothing.

/** Besides the id of a zone, where to look: everywhere, or in what is for today. No id has a space. */
export const DONDE_TODO = 'todo el viaje';
export const HOY = 'lo de hoy';

/** The day it is in Japan, wherever the phone thinks it is. */
export const diaEnJapon = (date) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Tokyo' }).format(date);

/**
 * A text as it is compared: no capitals, no accents, and the wide letters of Japanese keyboards as the usual ones.
 * Only the accents of Latin letters go. The marks of kana are another sound, not an accent.
 */
export const simple = (text) => text.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').normalize('NFC').toLowerCase();

/** Every word of `texto` is somewhere in what is known of the place. */
export function encuentra(lugar, zona, texto) {
  const palabras = simple(texto).split(/\s+/).filter(Boolean);
  if (!palabras.length) return true;
  const { nombre, japones, que, categoria, estacion } = lugar;
  const todo = simple([nombre, japones, que, categoria, estacion, zona.nombre, zona.ciudad].filter(Boolean).join('\n'));
  return palabras.every((palabra) => todo.includes(palabra));
}

const esta = (lugar, donde, hoy) => donde === DONDE_TODO || (donde === HOY ? lugar.dias.includes(hoy) : lugar.zona === donde);

export const hayEn = ({ lugares }, donde, hoy) => lugares.some((lugar) => esta(lugar, donde, hoy));
/** The categories with something there, in their order. */
export const categoriasEn = ({ categorias, lugares }, donde = DONDE_TODO, hoy = '') =>
  categorias.filter((nombre) => lugares.some((lugar) => lugar.categoria === nombre && esta(lugar, donde, hoy)));

/** The places that pass the filters, as they come. */
export function quedan({ zonas, lugares }, { donde = DONDE_TODO, categoria = null, texto = '', hoy = '' } = {}) {
  const porId = new Map(zonas.map((zona) => [zona.id, zona]));
  return lugares.filter((lugar) => esta(lugar, donde, hoy) && (!categoria || lugar.categoria === categoria) && encuentra(lugar, porId.get(lugar.zona), texto));
}
