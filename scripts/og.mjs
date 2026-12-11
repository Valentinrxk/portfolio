// Las imágenes para compartir, una por idioma: npm run og (necesita Chrome).
// Es la hoja impresa de Oficio, con el mono colgado del borde de la imagen.
// Todo entra en el cuadrado central de 630, que es lo que recorta WhatsApp.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { MONKEYS, monkeyLines } from '../src/components/oficio/monkeys.js';

const CHROME = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const publicDir = new URL('../public/', import.meta.url).pathname;
const ROLE = {
  es: 'desarrollador full stack',
  en: 'full stack developer',
};

const monkey = JSON.stringify({ lines: monkeyLines('grip'), red: MONKEYS.grip.red });
const page = (role) => `<!doctype html><meta charset="utf-8"><style>
  * { margin: 0; box-sizing: border-box }
  body { position: relative; width: 1200px; height: 630px; overflow: hidden; color: #232327;
    background: repeating-linear-gradient(#e3e4e8 0 45px, #dadbe1 45px 90px);
    font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; -webkit-font-smoothing: antialiased }
  .strip { position: absolute; inset: 0 auto 0 0; width: 64px; border-right: 2px dashed #2323272e;
    background: radial-gradient(circle at 32px 22.5px, #232327 9px, #e3e4e8 10px) 0 0 / 64px 45px }
  .strip + .strip { inset: 0 0 0 auto; border: 0; border-left: 2px dashed #2323272e }
  canvas { position: absolute; left: 0; top: 0 }
  .text { position: absolute; left: 0; right: 0; bottom: 40px; text-align: center }
  h1 { font-size: 74px; line-height: 1; letter-spacing: -.045em }
  h1 b { color: #e10600 }
  p { margin-top: 6px; font-size: 36px; line-height: 1.15; letter-spacing: -.025em; font-weight: 500; color: #4c4d55 }
</style><div class="strip"></div><div class="strip"></div><canvas width="1200" height="630"></canvas>
<div class="text"><h1>Valentín Romero<b>.</b></h1><p>${role}</p></div>
<script>
  // como en sheet.js: cada carácter más grande que su celda, así la masa queda maciza
  const { lines, red } = ${monkey};
  const c = document.querySelector('canvas').getContext('2d');
  const size = 11, mono = "ui-monospace, Menlo, monospace";
  c.font = '700 ' + size + 'px ' + mono;
  const step = c.measureText('M').width;
  const from = Math.min(...lines.filter((l) => l.trim()).map((l) => l.search(/\\S/)));
  const to = Math.max(...lines.map((l) => l.trimEnd().length));
  const left = 600 - ((from + to) / 2) * step;
  c.font = '700 ' + size * 1.16 + 'px ' + mono;
  c.textBaseline = 'top';
  lines.forEach((line, row) => [...line].forEach((ch, col) => {
    c.fillStyle = red.some(([r, a, b]) => r === row && col >= a && col <= b) ? '#e10600' : '#232327';
    if (ch !== ' ') c.fillText(ch, left + col * step, row * size * 0.96);
  }));
</script>`;

const temp = mkdtempSync(join(tmpdir(), 'og-'));
for (const [lang, role] of Object.entries(ROLE)) {
  const html = join(temp, `${lang}.html`);
  writeFileSync(html, page(role));
  execFileSync(CHROME, [
    '--headless=new', '--hide-scrollbars', '--force-device-scale-factor=1', '--window-size=1200,630',
    `--user-data-dir=${join(temp, 'profile')}`, `--screenshot=${join(publicDir, `og-${lang}.png`)}`, `file://${html}`,
  ], { stdio: 'ignore' });
}
rmSync(temp, { recursive: true, force: true });
