// Las obras: la fuente de la banda de "obras".
// Ficha técnica por capa, el back primero: lo que no se ve en el reel
export const WORKS = [
  {
    key: 'riestra',
    title: 'deportivo riestra',
    domain: 'deportivoriestra.com.ar',
    stack: [
      ['back', 'postgresql + rls · supabase · cloudflare workers · astro ssr'],
      ['front', 'astro · gsap · lenis'],
      ['infra', 'vercel · cloudflare'],
    ],
    video: '/works/riestra.mp4',
    poster: '/works/riestra.jpg',
    link: 'https://deportivoriestra.com.ar/',
  },
  {
    key: 'oclucrm',
    title: 'oclucrm',
    domain: 'oclucrm.com',
    stack: [
      ['back', 'php 8 · laravel · mysql · redis · multi-tenant · api rest · afip · openai'],
      ['front', 'vue 3 · three.js · dicom'],
      ['infra', 'docker · aws s3 · sentry · bitbucket ci'],
    ],
    video: '/works/oclucrm.mp4',
    poster: '/works/oclucrm.jpg',
    link: 'https://www.oclucrm.com/',
  },
  {
    key: 'grip',
    title: 'grip studio',
    domain: 'gripppp.com',
    stack: [['front', 'vite · javascript']],
    video: '/works/grip.mp4',
    poster: '/works/grip.jpg',
    link: 'https://gripppp.com/',
  },
  {
    key: 'julieta',
    title: 'julieta ledesma',
    domain: 'julietaledesma.com.ar',
    stack: [
      ['front', 'astro · gsap · lenis · three.js · web audio'],
      ['infra', 'vercel'],
    ],
    video: '/works/julieta.mp4',
    poster: '/works/julieta.jpg',
    link: 'https://julietaledesma.com.ar/',
  },
  {
    key: 'feedmakers',
    title: 'feedmakers',
    domain: 'feedmakers.app',
    stack: [['front', 'next.js · tailwind']],
    video: '/works/feedmakers.mp4',
    poster: '/works/feedmakers.jpg',
    link: 'https://feedmakers.app/',
  },
];
