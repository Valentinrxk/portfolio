// The reminders, without the page: how each period is said, and what goes first.
// A date is a month, 'YYYY-MM', or a day, 'YYYY-MM-DD'.
import { mesLargo, nombreMes } from './formato.js';

const dos = (n) => String(n).padStart(2, '0');
export const diaDe = (date) => `${date.getFullYear()}-${dos(date.getMonth() + 1)}-${dos(date.getDate())}`;
export const esDia = (fecha) => fecha.length === 10;
const mesDe = (dia) => dia.slice(0, 7);
const ultimoDe = (mes) => `${mes}-${new Date(Date.UTC(mes.slice(0, 4), mes.slice(5), 0)).getUTCDate()}`;
const siguienteDia = (dia) => new Date(Date.parse(dia) + 86_400_000).toISOString().slice(0, 10);

/** First and last day of a reminder. */
export const primero = ({ desde }) => (esDia(desde) ? desde : `${desde}-01`);
export function ultimo({ desde, hasta = desde }) {
  return esDia(hasta) ? hasta : ultimoDe(hasta);
}

const diaCorto = (dia) => `${Number(dia.slice(8))} de ${nombreMes(mesDe(dia))}`;
const diaLargo = (dia) => `${diaCorto(dia)} de ${dia.slice(0, 4)}`;
const mismoAnio = (a, b) => a.slice(0, 4) === b.slice(0, 4);

export function cuandoEs({ desde, hasta = desde }) {
  if (desde === hasta) return esDia(desde) ? diaLargo(desde) : mesLargo(desde);
  if (!esDia(desde) && !esDia(hasta)) {
    const pasos = (hasta.slice(0, 4) - desde.slice(0, 4)) * 12 + (hasta.slice(5) - desde.slice(5));
    const inicio = mismoAnio(desde, hasta) ? nombreMes(desde) : mesLargo(desde);
    return pasos === 1 ? `${inicio} o ${mesLargo(hasta)}` : `de ${inicio} a ${mesLargo(hasta)}`;
  }
  const [a, b] = [primero({ desde }), ultimo({ desde: hasta })];
  if (a === b) return diaLargo(a);
  const inicio = mesDe(a) === mesDe(b) ? Number(a.slice(8)) : mismoAnio(a, b) ? diaCorto(a) : diaLargo(a);
  return `del ${inicio} al ${diaLargo(b)}`;
}

/** 'tarde', 'hoy', 'ahora' or 'viene'. */
function estadoDe(r, hoy) {
  const [a, b] = [primero(r), ultimo(r)];
  if (b < hoy) return 'tarde';
  if (a > hoy) return 'viene';
  return a === b ? 'hoy' : 'ahora';
}

/** How it stands today: until when there is time, said the way one would. */
export function plazo(r, hoy) {
  const estado = estadoDe(r, hoy);
  const fin = ultimo(r);
  if (estado === 'tarde') return 'quedó pendiente';
  if (estado === 'hoy') return 'es hoy';
  if (estado === 'viene') return primero(r) === fin && fin === siguienteDia(hoy) ? 'es mañana' : '';
  if (fin === hoy) return 'hoy es el último día';
  if (fin === siguienteDia(hoy)) return 'hasta mañana';
  if (!r.hasta && !esDia(r.desde)) return 'es este mes';
  const anio = mismoAnio(fin, hoy) ? '' : ` de ${fin.slice(0, 4)}`;
  if (esDia(r.hasta)) return `hasta el ${diaCorto(fin)}${anio}`;
  return mesDe(fin) === mesDe(hoy) ? 'hasta fin de este mes' : `hasta fin de ${nombreMes(mesDe(fin))}${anio}`;
}

const compara = (...claves) => (x, y) => {
  for (const clave of claves) {
    const [a, b] = [clave(x), clave(y)];
    if (a !== b) return a < b ? -1 : 1;
  }
  return 0;
};
const creado = (x) => x.creado ?? '';

/** The ones of the same period go together, under its name. */
function agrupa(items, hoy) {
  const grupos = new Map();
  for (const item of items) {
    const cuando = cuandoEs(item);
    if (!grupos.has(cuando)) grupos.set(cuando, { cuando, estado: estadoDe(item, hoy), plazo: plazo(item, hoy), items: [] });
    grupos.get(cuando).items.push(item);
  }
  return [...grupos.values()];
}

/** What is for now, by what ends sooner; what comes, by when it starts; and the done ones, the last one first. */
export function ordena(recordatorios = {}, hoy) {
  const todos = Object.entries(recordatorios).map(([id, r]) => ({ ...r, id }));
  const faltan = todos.filter((r) => !r.hecho);
  const espera = (r) => estadoDe(r, hoy) === 'viene';
  return {
    ahora: agrupa(faltan.filter((r) => !espera(r)).sort(compara(ultimo, primero, creado)), hoy),
    viene: agrupa(faltan.filter(espera).sort(compara(primero, ultimo, creado)), hoy),
    hechos: todos.filter((r) => r.hecho).sort(compara(primero, creado)).sort((x, y) => (x.hecho < y.hecho ? 1 : x.hecho > y.hecho ? -1 : 0)),
  };
}
