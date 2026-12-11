// La única fuente de los metadatos: la usan el build (scripts/prerender.mjs),
// el servidor de desarrollo (vite.config.js) y la app al cambiar de idioma.

// Dominio de producción: canonical y og:url apuntan siempre acá, aunque el
// sitio se esté viendo en un preview de Vercel
export const SITE = 'https://valentinromero.com';
export const LANGS = ['es', 'en'];

// El idioma sale de la ruta y de nada más: así cada uno tiene su dirección
const PATHS = { es: '/', en: '/en' };
const DEFAULT = 'en'; // x-default: para quien no busca en ninguno de los dos

export const pathOf = (lang) => PATHS[lang];
export const urlOf = (lang) => SITE + PATHS[lang];
export const langOf = (url) => (/^\/en\/?$/.test(new URL(url, SITE).pathname) ? 'en' : 'es');

// Título: la frase primero y el nombre al final, hasta 60 caracteres.
// Descripción: hasta 155, con la frase en la primera oración.
// Imagen: subir el ?v= al regenerarla, o WhatsApp y LinkedIn muestran la guardada.
const META = {
  es: {
    title: 'Desarrollador full stack en Buenos Aires · Valentín Romero',
    description:
      'Desarrollador full stack en Buenos Aires. React, Vue, Laravel y 3D en la web, con software en producción desde 2023. Mirá las obras y escribime.',
    locale: 'es_AR',
    image: '/og-es.png?v=2',
    alt: 'Valentín Romero, desarrollador full stack en Buenos Aires, con un mono en ASCII colgado del borde de la hoja',
    job: 'Desarrollador full stack',
  },
  en: {
    title: 'Full stack developer in Buenos Aires · Valentín Romero',
    description:
      'Full stack developer in Buenos Aires. React, Vue, Laravel and 3D on the web, with software in production since 2023. See the work and say hi.',
    locale: 'en_US',
    image: '/og-en.png?v=2',
    alt: 'Valentín Romero, full stack developer in Buenos Aires, with an ASCII monkey hanging from the edge of the page',
    job: 'Full stack developer',
  },
};

const jsonLd = (lang) => {
  const m = META[lang];
  const id = (name) => `${SITE}/#${name}`;
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'ProfilePage',
        '@id': `${urlOf(lang)}#profile`,
        url: urlOf(lang),
        name: m.title,
        description: m.description,
        inLanguage: lang,
        isPartOf: { '@id': id('website') },
        mainEntity: { '@id': id('person') },
      },
      {
        '@type': 'Person',
        '@id': id('person'),
        name: 'Valentín Romero',
        url: `${SITE}/`,
        image: SITE + m.image,
        email: 'mailto:hi@valentinromero.com',
        jobTitle: m.job,
        address: { '@type': 'PostalAddress', addressLocality: 'Buenos Aires', addressCountry: 'AR' },
        sameAs: ['https://www.linkedin.com/in/valentin-romero-61b089139/', 'https://github.com/valentinrxk'],
        worksFor: [
          { '@type': 'Organization', name: 'OCLÜ', url: 'https://www.oclucrm.com/' },
          { '@type': 'Organization', name: 'Taxes Software', url: 'https://www.taxes.com.ar/' },
          { '@type': 'Organization', name: 'grip studio', url: 'https://gripppp.com/' },
        ],
        knowsAbout: [
          'JavaScript', 'TypeScript', 'React', 'Vue.js', 'React Native', 'Astro', 'Three.js',
          'PHP', 'Laravel', 'Node.js', 'Java', 'MySQL', 'PostgreSQL', 'Redis',
        ],
        knowsLanguage: LANGS,
      },
      {
        '@type': 'WebSite',
        '@id': id('website'),
        url: `${SITE}/`,
        name: 'Valentín Romero',
        inLanguage: LANGS,
        author: { '@id': id('person') },
      },
    ],
  };
};

const esc = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

/** Todo lo que cambia con el idioma dentro de <head>. */
export function headHtml(lang) {
  const m = META[lang];
  const other = META[lang === 'es' ? 'en' : 'es'];
  const meta = (key, content) =>
    `<meta ${/^og:/.test(key) ? 'property' : 'name'}="${key}" content="${esc(content)}" data-seo />`;
  return [
    `<title data-seo>${esc(m.title)}</title>`,
    meta('description', m.description),
    `<link rel="canonical" href="${urlOf(lang)}" data-seo />`,
    ...LANGS.map((l) => `<link rel="alternate" hreflang="${l}" href="${urlOf(l)}" data-seo />`),
    `<link rel="alternate" hreflang="x-default" href="${urlOf(DEFAULT)}" data-seo />`,
    meta('og:type', 'profile'),
    meta('og:site_name', 'Valentín Romero'),
    meta('og:url', urlOf(lang)),
    meta('og:title', m.title),
    meta('og:description', m.description),
    meta('og:image', SITE + m.image),
    meta('og:image:width', '1200'),
    meta('og:image:height', '630'),
    meta('og:image:alt', m.alt),
    meta('og:locale', m.locale),
    meta('og:locale:alternate', other.locale),
    meta('twitter:card', 'summary_large_image'),
    `<script type="application/ld+json" data-seo>${JSON.stringify(jsonLd(lang)).replace(/</g, '\\u003c')}</script>`,
  ].join('\n    ');
}

/** index.html con los metadatos de un idioma, entre sus dos marcas. */
export const withHead = (html, lang) =>
  html
    .replace(/<html lang="\w+"/, `<html lang="${lang}"`)
    .replace(/<!--seo-->[\s\S]*<!--\/seo-->/, () => `<!--seo-->\n    ${headHtml(lang)}\n    <!--/seo-->`);

/** En el navegador, al cambiar de idioma. */
export function syncHead(lang) {
  document.documentElement.lang = lang;
  document.head.querySelectorAll('[data-seo]').forEach((el) => el.remove());
  document.head.insertAdjacentHTML('beforeend', headHtml(lang));
}
