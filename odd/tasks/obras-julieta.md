# obras: julietaledesma.com.ar replaces taxes

## Objective
In the obras band, remove the taxes piece and add julietaledesma.com.ar in its slot.

## Why
The user asked for it (2026-12-11). The site is the user's own work: every commit in `../julietaledesma` is theirs.

## Scope
- New piece `julieta`: `public/works/julieta.mp4`, `public/works/julieta.jpg`, `src/assets/works/julieta-frames.json`, entry in `src/data/works.js` (stack read from the julietaledesma repo), `WORK_FRAMES` in `Projects.jsx`, i18n `kinds`/`items` es and en, noscript list in `index.html` if the works are listed there.
- Remove taxes from obras: its entry, frames import, i18n `kinds`/`items`, and its files `public/works/taxes.{mp4,jpg}` and `src/assets/works/taxes-frames.json`.
- Oficio: the taxes job stays (it is a job, not a work) but loses its "verlo en obras" link; the sheet stays the same otherwise.
- Out of scope: the taxes job, the JSON-LD `worksFor`, `public/taxes.png`.

## Constraints
- Recipe: video h264 1280×760, 30 fps, ~10 s, ~1.6 Mbps, faststart, no audio, a smooth scroll through the live site with no browser UI; frames `{fps:6, cols:130, rows:48, frames}` from every 5th frame, BT.601 gray, Lanczos to 130×48, ramp ` .:-=+*#%@` at `floor(L*10/256)`.
- The site opens behind a gate ("Entrar con sonido / Entrar sin sonido"): enter without sound.
- UI copy lowercase, es and en, short, no AI-sounding phrasing. Code comments in Spanish.

## Tasks
- [x] T1 Record the reel and poster, generate the ASCII frames. Route: delegated writer (several files plus a capture pipeline).
  - Evidence: headless Chrome (metal GPU) screencast of julietaledesma.com.ar at 1280×760 after "Entrar sin sonido", Lenis `scrollTo(4600, linear, 10 s)`; 300 frames picked by `scrollOffsetY` (0 duplicates, max frame gap 50 ms). Covers hero → "el arte del gong" → trayectoria with its first works. ffprobe: h264, 1280×760, 30 fps, 300 frames, 10.0 s, 1.60 Mbps, yuv420p, no audio stream. Poster = hero frame, 93 kB (grip 92 kB). Frames JSON: fps 6, cols 130, rows 48, 60 frames, joined strings like grip.
  - Helper scripts (not in the repo): scratchpad `julieta/` (cdp.mjs, record.mjs, pick.mjs, encode.sh, ascii.mjs, verify.mjs).
- [x] T2 Wire the piece in, remove taxes from obras, drop the Oficio link for taxes. Route: delegated writer.
  - Files: `src/data/works.js`, `src/components/sections/Projects.jsx`, `src/i18n.jsx`, `src/components/sections/Experience.jsx`, `src/components/oficio/PrintPlate.jsx`, `src/components/oficio/sheet.js`; added `public/works/julieta.{mp4,jpg}`, `src/assets/works/julieta-frames.json`; deleted `public/works/taxes.{mp4,jpg}`, `src/assets/works/taxes-frames.json`. `index.html` needed no change (its noscript holds no works list).
  - Stack: front `astro · gsap · lenis · three.js · web audio`, infra `vercel` (static Astro, no back).
  - Oficio: `work` is optional; without it `layoutSheet` returns `link: null`, draws no link and drops the 44 px link row in the narrow layout; PrintPlate renders no hit button and no flat-sheet button.
- [x] T3 Build and check obras at 1440 and 390 px in es and en, the Oficio sheets, prerender and llms.txt. Route: delegated writer.
  - `npm run build` passes, prerender prints both URLs; `dist/llms.txt` keeps only the taxes career line and lists julieta; `rg "works/taxes|taxes-frames|kinds.*taxes" src index.html` is empty.
  - `vite preview` headless at 1440×900 and 390×844 DPR 2, es and en: julieta reel plays at center (is-live, playing), shows its ASCII canvas off-center; taxes sheet opens with no `.xp__works` and no focusable inside; grip sheet keeps its link, which jumps to grip centered and live. No console errors.

## Acceptance criteria
- Obras shows riestra, oclucrm, grip, julieta, feedmakers; the julieta reel plays and its ASCII cut works.
- No reference to the taxes piece remains; the taxes job sheet has no link and no layout gap.
- `npm run build` passes; no console errors.

## Progress
- 2026-12-11: document created.
- 2026-12-11: T1–T3 done by a delegated writer; not committed (user reviews and pushes).

## Next step
User reviews the reel and copy in the running site.
