// Saves what the rest of the trip is made of: node scripts/partes.mjs <address> <file.json>, with JAPON_KEY in the environment.
// The file is { "partes": [{ "nombre", "usd", "abrigo"? }] }, per person and in the order they get covered; see parsePartes
// in api/_lib/validate.js. It replaces the ones that are there, so running it twice is safe. With null it takes them out.
import { parsePartes } from '../api/_lib/validate.js';
import { script } from './sesion.mjs';

await script('partes.mjs', async ({ archivo, entra }) => {
  // all of it is checked before anything is sent
  const partes = archivo?.partes === null ? null : parsePartes(archivo?.partes);
  const pide = await entra();
  const { viaje } = await pide({ type: 'viaje', campos: { partes } });
  console.log(viaje.partes ? `Saved: ${viaje.partes.length} parts.` : 'Taken out.');
});
