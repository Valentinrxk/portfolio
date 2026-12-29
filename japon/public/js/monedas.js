// The toy coins of the shop: what there is to buy, how coins are earned, and what each one has on. No page in it, and
// nothing imported: the server uses it as well, so the rules are in one place.
// There is no balance stored anywhere. It always comes from the contributions, the plan and what is owned.

const INICIO = 100;                    // to be able to buy something on the first day
const POR_MES = 100;                   // a month with savings, whatever the amount
const POR_PLAN = 50;                   // and reaching what was planned for it
const POR_RACHA = 100;                 // every time a run of months gets to a multiple of:
export const RACHA = 3;
export const VALE = { mes: POR_MES, plan: POR_PLAN, racha: POR_RACHA };

/** Where things go, one in each place. */
export const LUGARES_ROPA = ['peluca', 'cabeza', 'cara', 'cuello', 'cuerpo', 'lado'];
/** Taken off on purpose, also what they came with. */
export const NADA = 'nada';

/** `tanda`: 2 for what came after the first day, so the page can say it is new. */
export const PRENDAS = {
  coletas: { lugar: 'peluca', nombre: 'coletas turquesa', precio: 380 },
  rodetes: { lugar: 'peluca', nombre: 'rodetes rosas', precio: 240 },
  melenita: { lugar: 'peluca', nombre: 'melenita lila', precio: 260 },
  rulos: { lugar: 'peluca', nombre: 'rulos rubios', precio: 320 },
  frutilla: { lugar: 'cabeza', nombre: 'hebilla de frutilla', precio: 60 },
  brote: { lugar: 'cabeza', nombre: 'brotecito', precio: 80 },
  monio: { lugar: 'cabeza', nombre: 'moño gigante', precio: 120 },
  gato: { lugar: 'cabeza', nombre: 'orejas de gato', precio: 150 },
  conejo: { lugar: 'cabeza', nombre: 'orejas de conejo', precio: 180 },
  pollito: { lugar: 'cabeza', nombre: 'pollito dormido', precio: 240 },
  estrellita: { lugar: 'cara', nombre: 'estrellita', precio: 40 },
  corazones: { lugar: 'cara', nombre: 'anteojos de corazón', precio: 190 },
  babero: { lugar: 'cuello', nombre: 'babero', precio: 90 },
  cascabel: { lugar: 'cuello', nombre: 'collar con cascabel', precio: 110 },
  pulover: { lugar: 'cuerpo', nombre: 'pulóver con corazón', precio: 260 },
  jardinero: { lugar: 'cuerpo', nombre: 'jardinero', precio: 340 },
  frutillita: { lugar: 'cuerpo', nombre: 'pulóver de frutilla', precio: 380 },
  alitas: { lugar: 'cuerpo', nombre: 'alitas', precio: 460 },
  patito: { lugar: 'lado', nombre: 'patito de goma', precio: 90 },
  globo: { lugar: 'lado', nombre: 'globo de corazón', precio: 220 },
  peluche: { lugar: 'lado', nombre: 'conejito de peluche', precio: 320 },
  nube: { lugar: 'lado', nombre: 'nubecita', precio: 560 },
  carre: { lugar: 'peluca', nombre: 'carré menta', precio: 280, tanda: 2 },
  trenzas: { lugar: 'peluca', nombre: 'trenzas con moños', precio: 300, tanda: 2 },
  ondas: { lugar: 'peluca', nombre: 'ondas rosa pastel', precio: 480, tanda: 2 },
  cerezas: { lugar: 'cabeza', nombre: 'cerecitas', precio: 50, tanda: 2 },
  margaritas: { lugar: 'cabeza', nombre: 'corona de margaritas', precio: 130, tanda: 2 },
  ranita: { lugar: 'cabeza', nombre: 'ranita', precio: 210, tanda: 2 },
  auriculares: { lugar: 'cabeza', nombre: 'auriculares crema', precio: 300, tanda: 2 },
  curita: { lugar: 'cara', nombre: 'curita de osito', precio: 30, tanda: 2 },
  satin: { lugar: 'cuello', nombre: 'moño de satén', precio: 70, tanda: 2 },
  pompones: { lugar: 'cuello', nombre: 'bufanda con pompones', precio: 160, tanda: 2 },
  pijama: { lugar: 'cuerpo', nombre: 'pijama de lunas', precio: 240, tanda: 2 },
  vestidito: { lugar: 'cuerpo', nombre: 'vestido con moño', precio: 290, tanda: 2 },
  abejita: { lugar: 'cuerpo', nombre: 'traje de abejita', precio: 360, tanda: 2 },
  ovejita: { lugar: 'cuerpo', nombre: 'traje de ovejita', precio: 420, tanda: 2 },
  honguito: { lugar: 'lado', nombre: 'honguito', precio: 80, tanda: 2 },
  pinguino: { lugar: 'lado', nombre: 'pingüinito', precio: 200, tanda: 2 },
  tacita: { lugar: 'lado', nombre: 'gatito en su taza', precio: 280, tanda: 2 },
  monito: { lugar: 'lado', nombre: 'mini mono', precio: 520, tanda: 2 },
};
/** What there always was: free for everybody. */
export const GRATIS = {
  vincha: { lugar: 'cabeza', nombre: 'vincha' },
  'flor-azul': { lugar: 'cabeza', nombre: 'flor azul' },
  lazo: { lugar: 'cabeza', nombre: 'moño' },
  flor: { lugar: 'cabeza', nombre: 'flor' },
  anteojos: { lugar: 'cara', nombre: 'anteojos' },
  aros: { lugar: 'cara', nombre: 'aros' },
  bufanda: { lugar: 'cuello', nombre: 'bufanda' },
  panuelo: { lugar: 'cuello', nombre: 'pañuelo' },
};
/** Anything that can be worn, or undefined. */
export const prendaDe = (id) => (Object.hasOwn(PRENDAS, id) ? PRENDAS[id] : Object.hasOwn(GRATIS, id) ? GRATIS[id] : undefined);

/** What someone came with: the headband, the flower, or what a newcomer chose for their monkey. */
export const deFabrica = (quien, mono) => (quien === 'a' ? 'vincha' : quien === 'b' ? 'flor-azul' : mono?.lleva);

/** What someone has on, by place. `puesto` is what they changed. */
export function llevaPuesto(quien, mono, puesto = {}) {
  const suyo = deFabrica(quien, mono);
  const todo = suyo ? { [prendaDe(suyo).lugar]: suyo } : {};
  for (const [lugar, id] of Object.entries(soloPuesto(puesto))) {
    if (id === NADA) delete todo[lugar];
    else todo[lugar] = id;
  }
  return todo;
}

/** Only what is known, each thing in its place. */
export const soloPuesto = (puesto) => Object.fromEntries(LUGARES_ROPA
  .filter((lugar) => Object.hasOwn(puesto ?? {}, lugar) && (puesto[lugar] === NADA || prendaDe(puesto[lugar])?.lugar === lugar))
  .map((lugar) => [lugar, puesto[lugar]]));

/* ——— Coins ——— */

const orden = (mes) => mes.slice(0, 4) * 12 + Number(mes.slice(5));
const siguiente = (mes) => (mes.slice(5) === '12' ? `${Number(mes.slice(0, 4)) + 1}-01` : `${mes.slice(0, 5)}${String(Number(mes.slice(5)) + 1).padStart(2, '0')}`);

/** The months someone saved in, up to `hoy`, with their dollars. In order. */
function mesesCon({ aportes }, quien, hoy) {
  const meses = new Map();
  for (const x of Object.values(aportes ?? {})) if (x.quien === quien && x.mes <= hoy) meses.set(x.mes, (meses.get(x.mes) ?? 0) + x.usd);
  return new Map([...meses].sort(([x], [y]) => (x < y ? -1 : 1)));
}
const previstoDe = ({ plan, viaje }, quien, mes) => {
  const entry = plan?.[quien]?.[mes];
  return !entry ? 0 : entry.c === 'ARS' ? entry.v / (viaje.dolar || 1) : entry.v;
};
// both are told in whole dollars on the page: what reads as reached, counts as reached
const llega = (usd, previsto) => previsto > 0 && Math.round(usd) >= Math.round(previsto);

/** How long the run of months that ends in each one is. */
function rachas(meses) {
  const largo = new Map();
  let antes = null;
  for (const mes of meses) {
    largo.set(mes, antes && orden(mes) === orden(antes) + 1 ? largo.get(antes) + 1 : 1);
    antes = mes;
  }
  return largo;
}

/** Every coin someone earned up to the month `hoy`. */
export function ganadas(datos, quien, hoy) {
  const meses = mesesCon(datos, quien, hoy);
  let total = INICIO + meses.size * POR_MES;
  for (const [mes, usd] of meses) if (llega(usd, previstoDe(datos, quien, mes))) total += POR_PLAN;
  for (const n of rachas(meses.keys()).values()) if (n % RACHA === 0) total += POR_RACHA;
  return total;
}

/** What there is to spend. `deuda`: how many are missing to be at zero, when a contribution went away after buying. */
export function monedero(datos, quien, hoy) {
  const suman = ganadas(datos, quien, hoy);
  const gastadas = (datos.personas[quien]?.ropero?.tiene ?? []).reduce((sum, id) => sum + (Object.hasOwn(PRENDAS, id) ? PRENDAS[id].precio : 0), 0);
  return { ganadas: suman, gastadas, saldo: Math.max(0, suman - gastadas), deuda: Math.max(0, gastadas - suman) };
}

/** How the month of `hoy` is going. `racha`: the run so far, with this month in it only once there are savings. */
export function delMes(datos, quien, hoy) {
  const meses = mesesCon(datos, quien, hoy);
  const ahorro = meses.has(hoy);
  const previsto = previstoDe(datos, quien, hoy);
  const largo = rachas(meses.keys());
  const [ultimo] = [...largo.keys()].slice(-1);
  const racha = ultimo && orden(hoy) - orden(ultimo) <= 1 ? largo.get(ultimo) : 0;
  return { ahorro, previsto, llego: ahorro && llega(meses.get(hoy), previsto), racha, premio: ahorro && racha % RACHA === 0 };
}

/** In how many months there would be `faltan` more coins, saving what was planned in each. This one counts if it still gives. */
export function cuantosMeses(datos, quien, hoy, faltan) {
  const antes = ganadas(datos, quien, hoy);
  const aportes = { ...datos.aportes };
  let mes = hoy;
  for (let n = 0, i = 0; i < 120; i++, mes = siguiente(mes)) {
    const previo = ganadas({ ...datos, aportes }, quien, mes);
    aportes[`si-${i}`] = { quien, mes, usd: Math.max(1, previstoDe(datos, quien, mes)) };
    const ahora = ganadas({ ...datos, aportes }, quien, mes);
    if (ahora > previo) n++;
    if (ahora - antes >= faltan) return n;
  }
  return null;
}
