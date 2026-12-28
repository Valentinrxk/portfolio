// First load: node scripts/importar.mjs <address> <file.json>, with JAPON_KEY in the environment.
// It only works while the store is empty, so it can never overwrite anything.
import { script } from './sesion.mjs';

await script('importar.mjs', async ({ archivo, entra }) => {
  const pide = await entra();
  const saved = await pide({ type: 'importar', datos: archivo });
  console.log(`Loaded: ${Object.keys(saved.plan.a).length} months of plan, ${Object.keys(saved.aportes).length} contributions.`);
});
