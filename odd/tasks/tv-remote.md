# tv-remote

## Objective
Replace the TV footer (the "← → cambiar de canal" hint and the ◁ ▷ ↗ buttons) with a 3D remote control. The user asked (2026-12-15): "esto cambiemoslo por una especie de control remoto en 3d".

## Decisions (parent)
- **Where it applies:** the desktop 3D mode (>= 640px with WebGL2). It lives in the same three.js scene as the TV, with the same lights, shadow and theme, so there is no second canvas or context.
- **Phones keep their current controls.** They never download three.js (user decision in `tv-3d.md`), they are operated by swiping, and the quoted text is the desktop one.
- **The flat and no-WebGL fallbacks keep the current footer**, so no one is left without controls.
- **Pose:** in the foreground, lower right, propped up towards the viewer so the keys can be read. Lying flat at the scene's camera height would hide them. It must not cover the TV picture or its keys.
- **Keys:** power (red), CH up / CH down, direct 1 · 2 · 3, and one key that opens the film on Letterboxd. Each does something real; no decorative keys.
- **Feedback:** the pressed key sinks and the remote's infrared tip blinks; the TV reacts as it does today. Keyboard arrows also press the matching key on the remote.
- **Real HTML controls on top of the keys**, the pattern already used for the TV's own keys: buttons plus a real link, with names, visible focus and a logical tab order.
- **No hint text.** The remote explains itself; the arrow keys keep working.

## Constraints
- Late 90s / early 2000s product, in the family of the TV: graphite in dark, silver in light. Subtle depth, nothing toy-like.
- Reduced motion: static pose, no key travel, no blink.
- Keep the perf guards: render only while something moves, dpr <= 2, lazy three, full dispose.
- Interface text in Spanish and English through `i18n.jsx`. Code comments in Spanish.
- No commits and no branches; the user reviews and pushes.

## Tasks
- [x] **T1.** Remote model and its place in the stage: geometry, materials, palettes, camera fit at 640 to 1920px wide. Route: delegated writer (2+ non-trivial files).
- [x] **T2.** Behaviour: hit areas over the keys, direct channel change, press and infrared feedback, power, film link, keyboard, reduced motion; footer removed in 3D mode only. Route: same writer.
- [x] **T3.** Checks by the parent: build, captures in both themes and several widths, every key clicked, phone and fallback unchanged.

## Checks
- There is no test runner in this repo, so there is no RED/GREEN step. Proof is the build plus a headless walkthrough in Chrome.

## Progress
- 2026-12-15: plan written.
- 2026-12-15: T1 and T2 done by the writer, uncommitted on main. New `crt/remote.js`; changes in `crt/stage.js`, `crt/model.js`, `crt/textures.js`, `tv/shell.js`, `Trasnoche.jsx`, `Trasnoche.css`, `i18n.jsx`. Evidence: `npm run build` passes; headless walkthrough of every key, arrows, tab order, theme, reduced motion, seven sizes (no overlapping targets, 24px minimum), three blocked, and phone.
- Fixed while checking: the infrared glow was a sprite cut by the leaning body (now a plane on the face); the key travel was too small to see; the visibility observer read the first entry of a batch, so a quick Tab / Shift+Tab could freeze the picture (older than this feature).
- Known and unchanged: without WebGL2 the section shows a still frame and no footer, as before.
- 2026-12-15: T3 done by the parent. Build passes; every key and both arrows clicked in headless Chrome with the expected channel; captures at 1440x900 in both themes and 768x900; phone keeps its three controls. Not tried on a real device. The Engram mirror is pending (the server rejects writes: session already ended).
- Next: user review.
- 2026-12-15: the user found the TV small next to the remote. The remote went from 1.1 to 0.76 (up to 0.9 in short windows, so the keys stay clickable) and the TV fills more of the stage. Hit areas never overlap; in a 1280x640 window they go down to 21px.
