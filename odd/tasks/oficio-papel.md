# oficio-papel

## Objective
Clicking a job plate in Oficio prints it: the plate is a 90s dot-matrix printer and 3D continuous paper comes out of its bottom edge, printed with the monkey doing that job in large ASCII plus what the user did there.

## Problem and why
User (2026-12-11): the plates look clickable but nothing happens; wants something spectacular, at the level of the 3D TV and the gorilla. Plan approved the same day.

## Relation to earlier decisions
- `simplify.md` S3 ("one line per role; details live only in obras"): at rest Oficio is unchanged. The detail appears on demand, which supersedes "only in obras".
- `ascii-emblems.md` was rejected for repeating obras: no screenshots, reels or tech lists here.
- `tv-3d.md`: 3D was desktop-only for the TV. Here it also runs on phones, because three loads only on demand.

## Constraints
- Work on main, uncommitted. Code comments in Spanish. All UI text in `src/i18n.jsx`, es and en.
- Opens inside the page flow (disclosure). No modal, scroll lock or focus trap.
- No small mono text: mono only for the ASCII drawing, Helvetica for reading text.
- Silver paper and graphite ink in both themes; red only for the print light and one accent. No background gradients.
- three stays lazy (hover or touch). Initial JS stays near 58.9 kB gz.
- Reduced motion or no WebGL: the same sheet, flat, in HTML.
- Headless Chrome over CDP for checks; the user rejected the claude-in-chrome tool.

## Tasks
- [x] T1 Proof with oclü, end to end, provisional monkey: `paper.js` (physics, check written first), `sheet.js`, `stage.js`, `Experience.jsx/.css`, i18n. Route: delegated writer (2+ non-trivial files). **Stop here for the user to look at it.**
- [x] T2 The three monkeys (`monkeys.js`) and the copy for the three jobs.
- [x] T3 Tear-off, wind and the jump to obras (`Projects.jsx`).
- [x] T4 Phone, reduced motion, light theme, performance.

## Acceptance
- The plate is a real button: Enter, Space and Escape work, the custom cursor opens its brackets.
- Paper prints in about 2 s, settles readable, reacts to scroll and mouse, tears off on close.
- Switching jobs does not make the clicked plate jump.
- Hero, obras, adn and contact still start correctly with the longer page.

## Checks
- Node check of `paper.js`: stretch ≤ 2 %, no NaN, settles, falls completely when torn.
- `npm run build` with chunk sizes before and after.
- Captures at 1440 and 390 px, dark and light, es and en; a recording of the sequence.
- ≥ 55 fps (4× CPU throttle on phone); no WebGL context left after closing.

## Delivery
User override: no branches, commits or PRs. The user reviews the working tree.

## Progress
- 2026-12-11: plan approved; document created.
- 2026-12-11: T1 done. Files: `src/components/oficio/{paper,monkeys,sheet,stage}.js`, `PrintPlate.jsx/.css`; `Experience.jsx`, `i18n.jsx`. `Experience.css` was not touched. Basic tear-off, wind and mouse (part of T3) are in, because the proof needs them.
  - Adding a job is data only: `monkey` in `ROLES`, `sheet` in i18n, a drawing in `MONKEYS`.
  - Physics check (Node, written first; RED: module not found, 0/6; GREEN: 6/6): max stretch 1.70 % printing, 0.68 % at rest, 1.39 % held; settles; falls out of frame in about 2 s; no NaN.
  - Build ok, gzip: initial `index` chunk 60.84 → 62.89 kB; CSS 7.73 → 8.47 kB; lazy `stage` (paper) 6.36 kB; three split into a chunk shared with the TV, 140.32 kB, still lazy.
  - Headless Chrome on Metal: 60 fps at 1440; about 56 fps at 390×844 with 4× CPU throttle, with one 170-180 ms frame when the print starts.
  - Enter opens, Escape closes; six fast clicks and eight open/close cycles leave no extra canvas or live WebGL context; es → en with the paper out rehangs it; HUD navigation lands on the other four sections with the paper open.
  - Console: only motion's "non-static position" warning (its source is the existing `useScroll` calls; not checked against the base).
  - Not checked: Safari, Firefox, a real phone, resizing with the paper open.
- Engram mirror: PENDING. Auto mode refuses `mem_save` because a hook changes its input.
- 2026-12-11: the user approved the idea: keep the still sheet as is; the fall looked like cloth, not paper; the lip could improve.
- 2026-12-11: T2-T4 done. The writer was cut off by a usage limit during final verification; the parent reviewed the code, re-ran every check and closed it.
  - Fall: `fall.js`, a rigid sheet bending around one axis with marked folds; glides side to side, shows its back, varies each time. Held paper goes taut.
  - Lip: the real bottom edge of the sheet, one hole per margin, feeds out and leans to the cursor. On the three plates.
  - Three monkeys (`monkeys.js`), copy es/en, "verlo en obras" through `asciiCut` and `jumpToWork` (`Projects.jsx`).
  - Copy comes from old bullets the user has NOT confirmed as current.
  - Parent fix: switching jobs mid-print jumped the clicked plate 413 px in one frame (the room collapsed before its transition applied); now 50 px at most, following the glide.
  - Observed: physics 6/6 and fall 8/8 in Node; 58 fps printing at 1440 and at 390 with 4x CPU throttle (worst frame 83 and 67 ms), 60 at rest and falling; Space, Enter, Tab order and Escape; theme, language and resize with the paper out; six fast switches leave 0 canvases and 0 live WebGL contexts; reduced motion uses the flat sheet.
  - Build gzip: initial `index` 63.63 kB (60.84 before the feature); lazy paper 8.28, monkeys 3.71, three 140.33 kB.
  - Not checked: Safari, Firefox, a real phone.
- 2026-12-11: job copy rewritten (es/en) at the user's request: no "front-line support"; AI assistant, Shopify, Tiendanube and Mercado Libre, voice quotes, lab module, migrations, WebGL. Checked against the code of each product. Build passes; the six sheets checked at 1440 and 390 px in both languages, no overflow, no console errors.
- Open: the oclü plate note mentions MCP servers, which git shows as mostly the team's work. The user decides.
- 2026-12-11: fix (user report): scrolling after the tear left the falling sheet cut off mid-page, because the canvas scrolled with the page. Now `stage.tear()` pins the canvas to the viewport (`position: fixed`; no ancestor has a transform) and grows it to the bottom edge when needed, so the sheet always exits through the bottom of the screen. Checked in headless Chrome at 1440 and 390 px: tear, then scroll 900 px; the sheet falls over obras and leaves through the bottom; afterwards 0 canvases, no console errors. Route: inline (one file).
- Next: the user publishes.
