// The two owners and whoever joins them. What a newcomer has lives apart, in `invitados`, in the shape
// { ref, hash, persona?, plan?, aportes?, movidos? }: nothing of theirs is ever next to what is the owners'.
// Here is also what each one gets to see: only what these views name leaves the server.
import { PRENDAS, soloPuesto } from '../../public/js/monedas.js';
import { desglose } from '../../public/js/partes.js';

/** The places for newcomers. With the owners that makes 4: past that there is no checked price. */
export const LUGARES = ['c', 'd'];
const DUENOS = 2;

const centavos = (n) => Math.round(n * 100) / 100;
const adentro = (datos) => LUGARES.filter((q) => datos.invitados?.[q]?.persona);

/** What the trip costs besides the tickets, for each one, being that many. */
export const restoPara = (viaje, gente) => viaje[`resto${gente}`] ?? viaje.resto;
/** What it costs for all of them, `conAbrigo` of them with the warm clothes already. What each one sets aside for shopping is their own business. */
export const costoGrupo = (viaje, gente, conAbrigo = 0) =>
  gente * (viaje.pasaje + restoPara(viaje, gente)) - (conAbrigo && conAbrigo * desglose({ viaje, resto: restoPara(viaje, gente), abrigo: true }).menos);

const ahorrado = (personas, aportes) =>
  personas.reduce((sum, p) => sum + p.inicial, 0) + Object.values(aportes ?? {}).reduce((sum, x) => sum + x.usd, 0);

/** The figures of the group. `gente` when it is about to change. */
export function sumaGrupo(datos, gente = DUENOS + adentro(datos).length) {
  const ya = ahorrado(Object.values(datos.personas), datos.aportes)
    + adentro(datos).reduce((sum, q) => sum + ahorrado([datos.invitados[q].persona], datos.invitados[q].aportes), 0);
  const conAbrigo = adentro(datos).filter((q) => datos.invitados[q].persona.abrigo).length;
  return { gente, ya: centavos(ya), resto: restoPara(datos.viaje, gente), costo: conAbrigo ? centavos(costoGrupo(datos.viaje, gente, conAbrigo)) : costoGrupo(datos.viaje, gente) };
}

const enteros = ({ ya, ...suma }) => ({ ...suma, ya: Math.floor(ya) });
const parteVista = ({ nombre, usd, abrigo }) => ({ nombre, usd, ...(abrigo && { abrigo }) });
/** What the others see of someone's clothes: what is on, if they changed something. Nothing of what is only owned. */
const loPuesto = ({ ropero }) => {
  const puesto = soloPuesto(ropero?.puesto);
  return Object.keys(puesto).length ? { puesto } : {};
};
const suRopero = ({ tiene, puesto }) => ({ tiene: tiene.filter((id) => Object.hasOwn(PRENDAS, id)), puesto: soloPuesto(puesto) });
const desdeSuMes = ({ viaje, invitados }, q) => {
  const desde = invitados[q].persona?.desde ?? viaje.inicio;
  return desde > viaje.viaje ? viaje.viaje : desde;
};

/** The document as someone may see it. `yo` is the place of a newcomer, or null for the owners. */
export function vistaDe(datos, yo) {
  if (!datos?.invitados) return datos;
  if (!yo) {
    const { invitados, ...suyo } = datos;
    const otros = Object.fromEntries(LUGARES.filter((q) => invitados[q]).map((q) => {
      const { ref, persona } = invitados[q];
      return [q, persona ? { nombre: persona.nombre, mono: persona.mono, ref, ...loPuesto(persona) } : { pendiente: true, ref }];
    }));
    return { ...suyo, grupo: { ...enteros(sumaGrupo(datos)), otros } };
  }
  const { viaje, personas, invitados, recorrido, lugares } = datos;
  const mio = invitados[yo];
  const suma = sumaGrupo(datos, DUENOS + adentro(datos).length + (mio.persona ? 0 : 1));
  const otros = Object.fromEntries([
    ...Object.entries(personas).map(([q, persona]) => [q, { nombre: persona.nombre, ...loPuesto(persona) }]),
    ...adentro(datos).filter((q) => q !== yo).map((q) => [q, { nombre: invitados[q].persona.nombre, mono: invitados[q].persona.mono, ref: invitados[q].ref, ...loPuesto(invitados[q].persona) }]),
  ]);
  const vista = {
    yo,
    viaje: { inicio: desdeSuMes(datos, yo), viaje: viaje.viaje, limite: viaje.limite, pasaje: viaje.pasaje, resto: suma.resto, dolar: viaje.dolar, ...(viaje.partes && { partes: viaje.partes.map(parteVista) }) },
    grupo: { ...enteros(suma), otros },
  };
  if (!mio.persona) return { ...vista, pendiente: true };
  const { nombre, inicial, compras, mono, abrigo, ropero } = mio.persona;
  return {
    ...vista,
    personas: { [yo]: { nombre, inicial, compras, mono, ...(abrigo && { abrigo }), ...(ropero && { ropero: suRopero(ropero) }) } },
    plan: { [yo]: mio.plan },
    aportes: mio.aportes,
    ...(mio.movidos && { movidos: mio.movidos }),
    ...(recorrido && { recorrido }),
    ...(lugares && { lugares }),
  };
}

/** Runs a change on a document that only has what is theirs, and puts it back in its place. */
export function enLoSuyo(datos, yo, cambia) {
  const mio = datos.invitados[yo];
  const suyo = { viaje: { ...datos.viaje, inicio: desdeSuMes(datos, yo) }, personas: { [yo]: mio.persona }, plan: { [yo]: mio.plan }, aportes: mio.aportes, ...(mio.movidos && { movidos: mio.movidos }) };
  cambia(suyo);
  mio.persona = suyo.personas[yo];
  mio.plan = suyo.plan[yo];
  mio.aportes = suyo.aportes;
  if (suyo.movidos) mio.movidos = suyo.movidos;
  else delete mio.movidos;
}
