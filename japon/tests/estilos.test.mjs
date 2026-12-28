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
  const pagina = sueltas((await Promise.all(['css/estilo.css', 'css/mapa.css'].map(leer))).join('\n'));
  const dibujo = (await Promise.all(['js/monos.js', 'js/pelaje.js', 'js/escena.js'].map(leer))).join('\n');
  const usadas = new Set([...dibujo.matchAll(/class="([^"]+)"/g)].flatMap(([, names]) => names.split(/\s+/)));
  assert.ok(usadas.has('ojo') && pagina.size > 20);
  assert.deepEqual([...usadas].filter((name) => pagina.has(name)), []);
});

// the policy of the page blocks them, so they would be lost without a word
test('the markup of the map has no inline styles', async () => {
  const mapa = (await Promise.all(['js/mapa.js', 'js/recorrido.js'].map(leer))).join('\n');
  assert.doesNotMatch(mapa, /\sstyle=/);
});
