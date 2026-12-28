// What the loading scripts share: the address, the file and the key, and a session with the page.
import { readFile } from 'node:fs/promises';

/**
 * Reads `<address> <file.json>` and JAPON_KEY, and runs `carga({ archivo, entra })`.
 * `entra()` signs in and gives back `pide`: the data without a body, an operation with one.
 */
export async function script(nombre, carga) {
  const [address, file] = process.argv.slice(2);
  const clave = process.env.JAPON_KEY;
  if (!address || !file || !clave) {
    console.error(`JAPON_KEY=… node scripts/${nombre} https://address file.json`);
    process.exit(1);
  }
  const url = new URL('/api/ahorro', address);
  const manda = async (body, headers = {}) => {
    const response = await fetch(url, body
      ? { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body) }
      : { headers });
    if (!response.ok) throw new Error(`${response.status}: ${(await response.json().catch(() => ({}))).error ?? 'no answer'}`);
    return response;
  };
  try {
    await carga({
      archivo: JSON.parse(await readFile(file, 'utf8')),
      async entra() {
        const cookie = (await manda({ type: 'sesion', clave })).headers.get('set-cookie').split(';')[0];
        return async (body) => (await (await manda(body, { cookie })).json()).datos;
      },
    });
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }
}
