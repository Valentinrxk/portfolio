// Corre después de `vite build`: dibuja la app en cada idioma y la deja adentro
// del HTML, para que el texto esté sin ejecutar JavaScript. También escribe
// sitemap.xml, robots.txt y llms.txt, con los mismos textos del sitio.
import { readFile, rm, writeFile } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import react from '@vitejs/plugin-react';
import { build } from 'vite';

process.env.NODE_ENV = 'production';
const root = fileURLToPath(new URL('..', import.meta.url));
const dist = `${root}${process.argv[2] ?? 'dist'}`;
// adentro de node_modules: así encuentra las dependencias, y no se publica
const temp = `${root}node_modules/.prerender`;

await build({
  root,
  configFile: false,
  logLevel: 'warn',
  plugins: [react()],
  build: { ssr: 'src/entry-server.jsx', outDir: temp, emptyOutDir: true, copyPublicDir: false },
});
const app = await import(pathToFileURL(`${temp}/entry-server.js`).href);
const { DICT, EMAIL, LANGS, SITE, WORKS, render, urlOf, withHead } = app;

const shell = await readFile(`${dist}/index.html`, 'utf8');
const EMPTY = '<div id="root"></div>';
if (!shell.includes(EMPTY)) throw new Error('index.html no tiene el #root vacío');
for (const lang of LANGS) {
  const html = withHead(shell, lang).replace(EMPTY, () => `<div id="root">${render(lang)}</div>`);
  await writeFile(`${dist}/${lang === 'es' ? 'index' : lang}.html`, html);
}

const alternates = [...LANGS.map((l) => [l, urlOf(l)]), ['x-default', urlOf('en')]]
  .map(([l, href]) => `    <xhtml:link rel="alternate" hreflang="${l}" href="${href}"/>`)
  .join('\n');
await writeFile(
  `${dist}/sitemap.xml`,
  `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${LANGS.map((l) => `  <url>\n    <loc>${urlOf(l)}</loc>\n${alternates}\n  </url>`).join('\n')}
</urlset>
`,
);
await writeFile(`${dist}/robots.txt`, `User-agent: *\nAllow: /\n\nSitemap: ${SITE}/sitemap.xml\n`);

const t = DICT.en;
const ORGS = { oclu: 'OCLÜ', grip: 'grip studio', taxes: 'Taxes Software' };
await writeFile(
  `${dist}/llms.txt`,
  `# Valentín Romero

> Frontend and full stack developer in Buenos Aires, Argentina. Works in Spanish and English.

- Site in English: ${urlOf('en')}
- Site in Spanish: ${urlOf('es')}
- Email: ${EMAIL}

## Career

${Object.entries(t.experience.roles)
  .map(([key, r]) => `- ${ORGS[key]} (${r.when}), ${r.role}: ${r.sheet.title}. ${r.sheet.lines.join(' ')}`)
  .join('\n')}

## Works

${WORKS.map((w) => `- [${w.title}](${w.link}): ${t.projects.items[w.key]}`).join('\n')}
`,
);

await rm(temp, { recursive: true, force: true });
console.log(`prerender: ${LANGS.map((l) => urlOf(l)).join(' · ')}`);
