// Saves the trip: node scripts/viaje.mjs <address> <file.json>, with JAPON_KEY in the environment.
// The file is { "recorrido"?: { "paradas", "tramos" }, "lugares"?: { "zonas", "categorias", "lugares" } }; see parseRecorrido
// and parseLugares in api/_lib/validate.js. Each one replaces the one that is there, so running it twice is safe; null
// takes it out, and one that is not in the file stays as it is.
import { parseLugares, parseRecorrido } from '../api/_lib/validate.js';
import { script } from './sesion.mjs';

const PIEZAS = {
  recorrido: { parse: parseRecorrido, nombre: 'Route', cuenta: (x) => `${x.paradas.length} places, ${x.tramos.length} trains` },
  lugares: { parse: parseLugares, nombre: 'Places', cuenta: (x) => `${x.lugares.length}, in ${x.zonas.length} zones and ${x.categorias.length} categories` },
};

await script('viaje.mjs', async ({ archivo, entra }) => {
  const trae = Object.keys(archivo ?? {});
  const ajena = trae.find((name) => !Object.hasOwn(PIEZAS, name));
  if (ajena !== undefined) throw new Error(`The file has "${ajena}": it can only have ${Object.keys(PIEZAS).join(' and ')}`);
  if (!trae.length) throw new Error(`The file has neither ${Object.keys(PIEZAS).join(' nor ')}`);
  // all of it is checked before anything is sent
  const ops = Object.keys(PIEZAS).filter((name) => trae.includes(name)).map((name) => ({ type: name, [name]: archivo[name] === null ? null : PIEZAS[name].parse(archivo[name]) }));
  const pide = await entra();
  for (const op of ops) {
    const { [op.type]: guardado } = await pide(op);
    const { nombre, cuenta } = PIEZAS[op.type];
    console.log(`${nombre}: ${guardado ? cuenta(guardado) : 'taken out'}.`);
  }
});
