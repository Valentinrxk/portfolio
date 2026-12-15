import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { LANGS, pathOf, syncHead } from './seo';

export const EMAIL = 'hi@valentinromero.com';

export const DICT = {
  es: {
    nav:{ hero: 'inicio', experience: 'oficio', projects: 'obras', skills: 'adn', contact: 'contacto' },
    theme: { dark: 'noche' },
    intro: { sign: 'valentín romero' },
    hero: {
      role: 'desarrollador en buenos aires',
      statement: 'el criterio no se descarga',
    },
    experience: {
      title: 'oficio',
      works: 'verlo en obras',
      lead: 'desde 2023 haciendo software que se usa todos los días: clínicas, estudios contables, una agencia de diseño y un club de primera.',
      roles: {
        oclu: {
          when: 'may 2025 — hoy',
          role: 'full stack developer',
          note: 'ia en producción: servidores mcp y presupuestos dictados por voz.',
          sheet: {
            title: 'crm para clínicas dentales',
            lines: [
              'presupuestos por voz: el odontólogo habla y se arman en pantalla.',
              'el módulo de laboratorio: órdenes de trabajo, facturas y stock.',
              'migraciones desde otros sistemas, con historias clínicas y estudios.',
            ],
          },
        },
        grip: {
          when: '2025 — hoy',
          role: 'frontend developer',
          sheet: {
            title: 'los sitios y landings de la agencia',
            lines: [
              'miles de partículas en webgl que arman la marca al scrollear.',
              'shaders propios, animación y sonido.',
              'de punta a punta: del diseño al deploy.',
            ],
          },
        },
        taxes: {
          when: '2023 — hoy',
          role: 'full stack developer',
          sheet: {
            title: 'software contable para estudios y pymes',
            lines: [
              'un asistente con ia que conoce los números y contesta por voz.',
              'integraciones con shopify, tiendanube y mercado libre.',
              'dos apps en react native: watax y taxes app.',
            ],
          },
        },
      },
    },
    tv: {
      hint: 'deslizá para cambiar de canal',
      hintDesktop: '← → cambiar de canal',
      prev: 'canal anterior',
      next: 'canal siguiente',
      channel: 'canal',
      power: 'encender / apagar',
      film: 'ver en letterboxd',
      alt: 'un televisor viejo que pasa ascii, de noche. canal 1, リリイ・シュシュのすべて (all about lily chou-chou, de shunji iwai): un arrozal verde que el viento peina, una figura lejana con auriculares y un foro que se escribe solo; inclinar el teléfono o arrastrar de costado hace soplar el viento. canal 2, 回路 (kairo, de kiyoshi kurosawa): puntos que se buscan cuando están solos y mueren cuando se tocan; el dedo es un punto que no muere. canal 3, キュア (cure, de kiyoshi kurosawa): la llama de un encendedor sobre agua derramada; el dedo lo sostiene y, quieto, entra en trance; a veces, una x roja dura un solo cuadro.',
      channels: [
        { name: 'all about lily chou-chou', director: 'shunji iwai', year: '2001', url: 'https://letterboxd.com/film/all-about-lily-chou-chou/' },
        { name: 'pulse', director: 'kiyoshi kurosawa', year: '2001', url: 'https://letterboxd.com/film/pulse-2001/' },
        { name: 'cure', director: 'kiyoshi kurosawa', year: '1997', url: 'https://letterboxd.com/film/cure/' },
      ],
    },
    projects: {
      title: 'obras',
      view: 'ver ⟶',
      missing: 'falta la tuya.',
      write: 'escribime',
      kinds: {
        riestra: 'sitio + panel de prensa',
        oclucrm: 'saas multi-tenant',
        grip: 'landing + branding',
        julieta: 'sitio + 3d',
        feedmakers: 'landing saas',
      },
      items: {
        oclucrm: 'crm para clínicas: pacientes, turnos y administración en una sola pantalla.',
        grip: 'landing para grip®, agencia de marketing de buenos aires.',
        julieta: 'sitio de julieta ledesma, directora de bhakti gong meditación®: un paisaje nocturno en 3d, sus conciertos por la paz y un gong que suena al tocarlo.',
        riestra: 'sitio del club deportivo riestra, de la d a primera. la página es la camiseta: escudo, sponsor y el partido en vivo.',
        feedmakers: 'landing de feedmakers: escribís la idea en una línea y la ia arma el post de instagram con el estilo de tu marca.',
      },
    },
    skills: {
      lines: ['nunca', 'lo mismo', 'dos veces.'],
    },
    contact: {
      kicker: '¿tenés un proyecto?',
    },
  },
  en: {
    nav: { hero: 'home', experience: 'career', projects: 'works', skills: 'dna', contact: 'contact' },
    theme: { dark: 'night' },
    intro: { sign: 'valentín romero' },
    hero: {
      role: 'developer in buenos aires',
      statement: "taste can't be downloaded",
    },
    experience: {
      title: 'career',
      works: 'see it in works',
      lead: 'shipping software people use every day since 2023: clinics, accounting firms, a design agency and a top-flight football club.',
      roles: {
        oclu: {
          when: 'may 2025 — now',
          role: 'full stack developer',
          note: 'ai in production: mcp servers and voice-dictated quotes.',
          sheet: {
            title: 'a crm for dental clinics',
            lines: [
              'quotes by voice: the dentist talks and they build on screen.',
              'the lab module: work orders, invoices and stock.',
              'migrations from other systems, medical records and scans included.',
            ],
          },
        },
        grip: {
          when: '2025 — now',
          role: 'frontend developer',
          sheet: {
            title: 'the agency’s sites and landing pages',
            lines: [
              'thousands of webgl particles that form the brand as you scroll.',
              'custom shaders, animation and sound.',
              'end to end: from design to deploy.',
            ],
          },
        },
        taxes: {
          when: '2023 — now',
          role: 'full stack developer',
          sheet: {
            title: 'accounting software for firms and small businesses',
            lines: [
              'an ai assistant that knows the numbers and answers out loud.',
              'shopify, tiendanube and mercado libre integrations.',
              'two react native apps: watax and taxes app.',
            ],
          },
        },
      },
    },
    tv: {
      hint: 'swipe to change channel',
      hintDesktop: '← → change channel',
      prev: 'previous channel',
      next: 'next channel',
      channel: 'channel',
      power: 'power on / off',
      film: 'see on letterboxd',
      alt: 'an old television showing ascii, late at night. channel 1, リリイ・シュシュのすべて (all about lily chou-chou, by shunji iwai): a green rice field combed by the wind, a distant figure with headphones and a forum that writes itself; tilting the phone or dragging sideways makes the wind blow. channel 2, 回路 (kairo, by kiyoshi kurosawa): dots that seek each other when alone and die when they touch; your finger is a dot that never dies. channel 3, キュア (cure, by kiyoshi kurosawa): a lighter flame over spilled water; your finger holds it and, held still, falls into a trance; now and then a red x lasts a single frame.',
      channels: [
        { name: 'all about lily chou-chou', director: 'shunji iwai', year: '2001', url: 'https://letterboxd.com/film/all-about-lily-chou-chou/' },
        { name: 'pulse', director: 'kiyoshi kurosawa', year: '2001', url: 'https://letterboxd.com/film/pulse-2001/' },
        { name: 'cure', director: 'kiyoshi kurosawa', year: '1997', url: 'https://letterboxd.com/film/cure/' },
      ],
    },
    projects: {
      title: 'works',
      view: 'view ⟶',
      missing: 'yours is missing.',
      write: 'write me',
      kinds: {
        riestra: 'site + press panel',
        oclucrm: 'multi-tenant saas',
        grip: 'landing + branding',
        julieta: 'site + 3d',
        feedmakers: 'saas landing',
      },
      items: {
        oclucrm: 'clinic crm: patients, appointments and admin on a single screen.',
        grip: 'landing for grip®, a buenos aires marketing agency.',
        julieta: 'site for julieta ledesma, director of bhakti gong meditación®: a night landscape in 3d, her peace concerts and a gong that rings when you touch it.',
        riestra: 'site for club deportivo riestra, from the fifth division to the top flight. the page is the jersey: crest, sponsor, live match.',
        feedmakers: "landing for feedmakers: write the idea in one line and the ai builds the instagram post in your brand's style.",
      },
    },
    skills: {
      lines: ['never', 'the same', 'thing twice.'],
    },
    contact: {
      kicker: 'got a project?',
    },
  },
};

const LangContext = createContext({ lang: 'es', setLang: () => {}, t: DICT.es });

/** La elección queda en una cookie: con ella, la raíz no manda a /en (vercel.json). */
export const rememberLang = (lang) => {
  document.cookie = `vr-lang=${lang}; path=/; max-age=31536000; samesite=lax`;
};

/** `initial`: el idioma de la dirección (en el build, el de cada página). */
export function LangProvider({ initial, children }) {
  const [lang, setLangState] = useState(initial);

  // Elegir idioma cambia la dirección, sin recargar: el link compartido abre igual
  const setLang = (next) => {
    if (!LANGS.includes(next)) return;
    rememberLang(next);
    const url = new URL(window.location.href);
    url.pathname = pathOf(next);
    url.searchParams.delete('lang');
    window.history.replaceState(window.history.state, '', url);
    setLangState(next);
  };

  // el primero ya vino en el HTML
  const head = useRef(initial);
  useEffect(() => {
    if (head.current === lang) return;
    head.current = lang;
    syncHead(lang);
  }, [lang]);

  return (
    <LangContext.Provider value={{ lang, setLang, t: DICT[lang] }}>
      {children}
    </LangContext.Provider>
  );
}

export function useLang() {
  return useContext(LangContext);
}
