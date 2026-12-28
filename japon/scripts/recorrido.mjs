// Saves the route of the trip: node scripts/recorrido.mjs <address> <file.json>, with JAPON_KEY in the environment.
// The file is { "recorrido": { "paradas": […], "tramos": […] } }; see parseRecorrido in api/_lib/validate.js.
// It replaces the one that is there, so running it twice is safe. With null it takes it out.
import { parseRecorrido } from '../api/_lib/validate.js';
import { script } from './sesion.mjs';

await script('recorrido.mjs', async ({ archivo, entra }) => {
  // all of it is checked before anything is sent
  const recorrido = archivo?.recorrido === null ? null : parseRecorrido(archivo?.recorrido);
  const pide = await entra();
  const { recorrido: guardado } = await pide({ type: 'recorrido', recorrido });
  console.log(guardado ? `Saved: ${guardado.paradas.length} places, ${guardado.tramos.length} trains.` : 'Taken out.');
});
