// Las imágenes para compartir, una por idioma: npm run og (necesita Chrome).
// Todo entra en el cuadrado central de 630, que es lo que recorta WhatsApp.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const CHROME = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const publicDir = new URL('../public/', import.meta.url).pathname;
const ROLE = {
  es: ['desarrollador frontend', 'buenos aires'],
  en: ['frontend developer', 'buenos aires'],
};

// el retrato ASCII sale de og.png a tamaño real: reescalado hace moiré
const portrait = `data:image/png;base64,${readFileSync(join(publicDir, 'og.png')).toString('base64')}`;
const page = ([role, city]) => `<!doctype html><meta charset="utf-8"><style>
  * { margin: 0; box-sizing: border-box }
  body { width: 1200px; height: 630px; display: flex; align-items: center; justify-content: center; gap: 34px;
    background: radial-gradient(circle at 50% 45%, #dcdde1, #bfc0c7 75%); color: #232327;
    font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; -webkit-font-smoothing: antialiased }
  h1 { font-size: 72px; line-height: .94; letter-spacing: -.045em }
  h1 b { color: #e10600 }
  p { margin-top: 22px; font-size: 25px; line-height: 1.25; letter-spacing: -.02em; font-weight: 500; color: #4b4b51 }
  .frame { margin-right: 10px; padding: 10px; background: #232327;
    box-shadow: 10px 10px 0 -2px #cfd0d5, 10px 10px 0 0 #e10600, 0 34px 50px -12px #23232766 }
  .portrait { width: 248px; height: 400px; background: url(${portrait}) -806px -112px }
</style><div><h1>Valentín<br>Romero<b>.</b></h1><p>${role}<br>${city}</p></div>
<div class="frame"><div class="portrait"></div></div>`;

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
