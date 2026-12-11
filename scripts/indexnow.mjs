// Avisa a Bing y a los demás buscadores de IndexNow que las dos páginas
// cambiaron. Se corre a mano, después de publicar: npm run indexnow
import { LANGS, SITE, urlOf } from '../src/seo.js';

// la clave es pública por diseño: prueba que el dominio es propio
const key = '484ac04c2458c0550e293bef9122ec75';

const res = await fetch('https://api.indexnow.org/indexnow', {
  method: 'POST',
  headers: { 'content-type': 'application/json; charset=utf-8' },
  body: JSON.stringify({
    host: new URL(SITE).host,
    key,
    keyLocation: `${SITE}/${key}.txt`,
    urlList: LANGS.map(urlOf),
  }),
});
console.log(`IndexNow: ${res.status} ${res.statusText}`);
if (!res.ok) process.exitCode = 1;
