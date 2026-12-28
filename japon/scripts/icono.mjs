// The home screen icon: the two of them hugging in front of the sun, with the same drawing as the page.
// node scripts/icono.mjs. Needs Google Chrome and sips, so it runs on a Mac; the PNGs are kept in public/iconos.
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cabezaDe, cuerpo, encimaDelCuerpo } from '../public/js/monos.js';

const CHROME = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const LADO = 1024;
const TAMANOS = [180, 192, 512];

const css = readFileSync(new URL('../public/css/escena.css', import.meta.url), 'utf8');
const mono = (q, x, y, k, giro) =>
  `<g class="abrazo" transform="translate(${x} ${y}) scale(${k})">${cuerpo(q)}${encimaDelCuerpo(q)}<g transform="rotate(${giro} 0 -240)">${cabezaDe(q)}</g></g>`;

const html = `<!DOCTYPE html><meta charset="utf-8"><style>${css}
:root { --f0: #3f4048; } html, body { margin: 0; } svg { display: block; }</style>
<svg width="${LADO}" height="${LADO}" viewBox="0 0 400 400">
<defs><linearGradient id="plata" x2="0" y2="1"><stop stop-color="#eceef1"/><stop offset="1" stop-color="#b9bcc2"/></linearGradient></defs>
<rect width="400" height="400" fill="url(#plata)"/>
<circle cx="200" cy="172" r="146" fill="#e10600"/>
${mono('b', 283, 466, 1.04, -7)}${mono('a', 141, 478, 1.04, 5)}
<path d="M0 352Q50 342 100 352T200 352T300 352T400 352V400H0Z" fill="#8fa3b1"/><path d="M0 352Q50 342 100 352T200 352T300 352T400 352" fill="none" stroke="#f6f8fa" stroke-width="5"/>
</svg>`;

const taller = mkdtempSync(join(tmpdir(), 'icono-'));
const pagina = join(taller, 'icono.html');
const grande = join(taller, 'icono.png');
writeFileSync(pagina, html);
execFileSync(CHROME, ['--headless=new', '--hide-scrollbars', '--force-color-profile=srgb', `--user-data-dir=${join(taller, 'perfil')}`, `--window-size=${LADO},${LADO}`, `--screenshot=${grande}`, `file://${pagina}`], { stdio: 'ignore', timeout: 60_000 });
const destino = fileURLToPath(new URL('../public/iconos/', import.meta.url));
mkdirSync(destino, { recursive: true });
for (const lado of TAMANOS) execFileSync('sips', ['-z', lado, lado, grande, '--out', join(destino, `japon-${lado}.png`)].map(String), { stdio: 'ignore' });
