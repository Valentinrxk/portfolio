// First load: node scripts/importar.mjs <address> <file.json>, with JAPON_KEY in the environment.
// It only works while the store is empty, so it can never overwrite anything.
import { readFile } from 'node:fs/promises';

const [address, file] = process.argv.slice(2);
const clave = process.env.JAPON_KEY;
if (!address || !file || !clave) {
  console.error('JAPON_KEY=… node scripts/importar.mjs https://address file.json');
  process.exit(1);
}

const url = new URL('/api/ahorro', address);
const send = async (body, headers = {}) => {
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw new Error(`${response.status}: ${(await response.json().catch(() => ({}))).error ?? 'no answer'}`);
  return response;
};

try {
  const datos = JSON.parse(await readFile(file, 'utf8'));
  const session = await send({ type: 'sesion', clave });
  const cookie = session.headers.get('set-cookie').split(';')[0];
  const { datos: saved } = await (await send({ type: 'importar', datos }, { cookie })).json();
  console.log(`Loaded: ${Object.keys(saved.plan.a).length} months of plan, ${Object.keys(saved.aportes).length} contributions.`);
} catch (error) {
  console.error(error.message);
  process.exit(1);
}
