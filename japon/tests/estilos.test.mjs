import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';

const leer = (path) => readFile(new URL(`../public/${path}`, import.meta.url), 'utf8');

/** Classes whose own rule applies anywhere on the page: `.name { … }` with nothing around it. */
const sueltas = (css) =>
  new Set(
    [...css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{/g)]
      .flatMap(([, selector]) => selector.split(','))
      .map((selector) => selector.trim().match(/^\.([\w-]+)$/)?.[1])
      .filter(Boolean),
  );

// Both sheets load on the same page: a rule for the page with a name from the drawing erased the eyes and the mouths.
test('the page never styles a class of the drawing', async () => {
  const pagina = sueltas((await Promise.all(['css/estilo.css', 'css/mapa.css', 'css/grupo.css', 'css/tiendita.css', 'css/lugares.css'].map(leer))).join('\n'));
  const dibujo = (await Promise.all(['js/monos.js', 'js/pelaje.js', 'js/escena.js', 'js/prendas.js', 'js/prendas-mas.js'].map(leer))).join('\n');
  const usadas = new Set([...dibujo.matchAll(/class="([^"]+)"/g)].flatMap(([, names]) => names.split(/\s+/)));
  assert.ok(usadas.has('ojo') && pagina.size > 20);
  assert.deepEqual([...usadas].filter((name) => pagina.has(name)), []);
});

// the policy of the page blocks them, so they would be lost without a word
test('the markup made by the page has no inline styles', async () => {
  const pagina = (await Promise.all(['js/app.js', 'js/mapa.js', 'js/recorrido.js', 'js/monos.js', 'js/escena.js', 'js/taller.js', 'js/llegada.js', 'js/cobertura.js', 'js/tiendita.js', 'js/lugares.js', 'js/prendas.js', 'js/prendas-mas.js'].map(leer))).join('\n');
  assert.doesNotMatch(pagina, /\sstyle=/);
});

// `c` is the colour of the big show, not the third person: with it, their card would change its greys
test('nobody is styled by the letter of their place', async () => {
  const app = (await Promise.all(['js/app.js', 'js/llegada.js', 'js/taller.js', 'js/cobertura.js', 'js/tiendita.js', 'js/lugares.js'].map(leer))).join('\n');
  assert.doesNotMatch(app, /class="(?:[^"]* )?\$\{(?:q|yo|x\.quien)\}/);
});
