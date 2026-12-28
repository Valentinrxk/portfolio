// Adds reminders: node scripts/recordatorios.mjs <address> <file.json>, with JAPON_KEY in the environment.
// The file is { "recordatorios": { "<16 hex>": { "texto", "nota"?, "desde", "hasta"? } } }.
// One whose id is there already is left as it is, so running it twice is safe.
import { fileURLToPath } from 'node:url';
import { parseRecordatorios } from '../api/_lib/validate.js';
import { script } from './sesion.mjs';

/** Which of the file are missing in the store, and how many are there. */
export function separa(datos, recordatorios) {
  const nuevos = Object.fromEntries(Object.entries(recordatorios).filter(([id]) => !Object.hasOwn(datos.recordatorios ?? {}, id)));
  return { nuevos, estaban: Object.keys(recordatorios).length - Object.keys(nuevos).length };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await script('recordatorios.mjs', async ({ archivo, entra }) => {
    // all of it is checked before anything is sent
    const recordatorios = parseRecordatorios(archivo?.recordatorios);
    const pide = await entra();
    const antes = await pide();
    if (!antes) throw new Error('Nothing loaded yet: run importar.mjs first');
    const { nuevos, estaban } = separa(antes, recordatorios);
    if (Object.keys(nuevos).length) await pide({ type: 'recordatorios', recordatorios: nuevos });
    console.log(`Added: ${Object.keys(nuevos).length}. Already there: ${estaban}.`);
  });
}
