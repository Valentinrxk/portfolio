// La app dibujada en el build, una vez por idioma: ver scripts/prerender.mjs
import { renderToString } from 'react-dom/server';
import App from './App.jsx';

export { DICT, EMAIL } from './i18n';
export { WORKS } from './data/works';
export { LANGS, SITE, urlOf, withHead } from './seo';

// Scramble escribe su texto recién al montar: acá se completa, para que los
// títulos estén en el HTML (una vez: donde hay copia sr-only, la reemplaza)
const fill = (html) =>
  html
    .replace(/<span class="sr-only">([^<]*)<\/span>(<span[^>]*><span) aria-hidden="true">(?=<\/span>)/g, '$2>$1')
    .replace(/(aria-label="([^"]*)"[^>]*><span aria-hidden="true">)(?=<\/span>)/g, '$1$2');

export const render = (lang) => fill(renderToString(<App lang={lang} />));
