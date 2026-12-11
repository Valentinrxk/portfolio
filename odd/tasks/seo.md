# seo

## Objective
Apply the user's SEO guide (`seo-strategy.md`, 2026-12-04, written for Polypets, OCLÜ, Feedmakers and ilove3d) to this portfolio.

## Problem and why
User (2026-12-11): "quiero que apliques la guia de este md". The portfolio was a SPA: a bot got 72 words, all inside `<noscript>`. The English version only existed as `?lang=en` with Spanish HTML.

## Constraints
- No new pages, FAQ or visible sections: simplicity is a hard constraint (`simplify.md`).
- Same components and phrases in the served HTML and in the app (no cloaking). No invented facts.
- Work on main, uncommitted. Code comments in Spanish.

## Decisions
- `/` is Spanish, `/en` is English. The path alone decides the language. `x-default` points to `/en`.
- The build prerenders the real React tree; the client still mounts with `createRoot` and replaces it.
- One metadata source, `src/seo.js`: build, dev and client. Sitemap, robots.txt and llms.txt come out of the build.
- No `lastmod`: there is no real date to give.
- People whose browser is not in Spanish go from `/` to `/en` (307), never bots and never after choosing a language (`vr-lang` cookie).
- Share image composed inside the central 630 × 630 (WhatsApp crops to it).
- Hero (user, 2026-12-11): the eyebrow "/// valentín romero, desarrollador en buenos aires" read as repetitive and AI slop. It is gone. The role sits next to the mail, like a signature, and is the `h1` (the name is in it as sr-only text).

## Tasks
- [x] S1 Check against `dist`, written first (RED).
- [x] S2 `src/seo.js`, path-based language, HUD links, cookie.
- [x] S3 Prerender, sitemap, robots, llms.txt.
- [x] S4 Hero: no eyebrow, role as `h1` beside the mail.
- [x] S5 Share images per language.
- [x] S6 `vercel.json`, IndexNow script and key (not run).
- [x] S7 Browser checks.

Route: one delegated writer (2+ non-trivial files).

## Progress
- 2026-12-11: document created.

## Cierre (2026-12-11)

- Chequeo en Node sobre `dist`: antes 0 de 9, después 9 de 9. Palabras sin JavaScript: 72 en producción (en el `noscript`), ahora 461 (es) y 441 (en).
- Títulos de 56 y 52 caracteres; descripciones de 155 y 154. Imágenes para compartir de 182 kB.
- Navegador a 1440 y 390, en `/` y `/en`: sin errores de consola fuera de los 404 de `/_vercel`, sin desborde, sin destello en el primer segundo con CPU 4x.
- Cambio de idioma ida y vuelta sin recargar: URL, `head`, contenido y cookie. Movimiento reducido y JavaScript apagado, revisados.
- Firma del hero: la declaración conserva los estilos calculados del `h1` anterior (comparado contra un build de HEAD en los dos anchos y los dos idiomas).
- `vercel.json` se probó con un servidor local que imita sus reglas. Falta probarlo en Vercel.
- IndexNow no se corrió. Sin commits.
- Copia en Engram: pendiente (la hace el padre).
