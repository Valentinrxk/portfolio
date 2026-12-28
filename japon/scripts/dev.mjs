// Local server: the page with the headers of vercel.json and the API over memory.
// node scripts/dev.mjs [--port 5400] [--datos file.json]. Everything is lost on exit.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { createHandlers } from '../api/_lib/handlers.js';
import { DATOS } from '../api/_lib/storage.js';
import { parseDatos } from '../api/_lib/validate.js';
import { createMemoryStorage } from './memoria.mjs';

const { values } = parseArgs({ options: { port: { type: 'string', default: '5400' }, datos: { type: 'string' } } });
const key = process.env.JAPON_KEY ?? 'clave-de-prueba';
const root = fileURLToPath(new URL('../public', import.meta.url));
const config = JSON.parse(await readFile(new URL('../vercel.json', import.meta.url), 'utf8'));
const headers = Object.fromEntries(config.headers[0].headers.map((h) => [h.key, h.value]));
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.webmanifest': 'application/manifest+json' };

const storage = createMemoryStorage();
if (values.datos) await storage.write(DATOS, parseDatos(JSON.parse(await readFile(values.datos, 'utf8'))), null);
const api = createHandlers({ storage, key });

createServer(async (req, res) => {
  const { pathname } = new URL(req.url, 'http://localhost');
  if (pathname === '/api/ahorro') {
    const hasBody = req.method === 'POST';
    const request = new Request(`http://localhost${req.url}`, {
      method: req.method,
      headers: req.headers,
      ...(hasBody && { body: req, duplex: 'half' }),
    });
    const response = api[req.method] ? await api[req.method](request) : new Response(null, { status: 405 });
    res.writeHead(response.status, { ...headers, ...Object.fromEntries(response.headers) });
    res.end(Buffer.from(await response.arrayBuffer()));
    return;
  }
  const path = normalize(join(root, pathname === '/' ? 'index.html' : pathname));
  try {
    if (!path.startsWith(root)) throw new Error('outside');
    const body = await readFile(path);
    res.writeHead(200, { ...headers, 'Content-Type': TYPES[extname(path)] ?? 'application/octet-stream' });
    res.end(body);
  } catch {
    res.writeHead(404, headers).end('Not found');
  }
}).listen(Number(values.port), () => console.log(`http://localhost:${values.port} · ${key}`));
