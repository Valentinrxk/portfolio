# tv-light

## Objective
Make the light the 3D TV casts look better and follow what is on screen. The user asked (2026-12-16): "la luz que emite la tele deberia verse mejor... y adaptarse a lo que hay en pantalla".

## Problem
The light is one average colour of the whole picture, painted on a fixed radial ellipse with opacity capped at 0.16. The average is taken in sRGB and includes the grey of the glass, so it washes out. The three channels end up casting nearly the same grey stain.

## Decisions (parent)
- **The picture is an area light.** The CPU reduces the cell grid to a small map of emitters (about 12 x 8), in linear light, without the glass grey dominating. Never read the GPU back.
- **The floor gets a real light map.** Screen and floor do not move relative to each other, so the weight of each emitter on each floor point is computed once; each update is a multiply and add. The bezel's lip hides the lower rows from the floor next to the TV, which gives the natural dark gap and soft edge.
- **Soft reflection.** A very blurred reflection of the picture in the floor, stronger at grazing angles, so shapes and colours in the picture can be told apart. Subtle: the floor is the page, not a mirror.
- **Exposure by theme.** In dark the TV is the main light of the floor; in light it is a faint tint over the silver. It must not turn the silver white.
- **Dim channels still show.** A mild compression keeps the flame and the dots visible while the rice field stays the brightest.
- **The casing and the remote catch it too.** The inner bezel and the remote take the colour of the nearest part of the picture, instead of one light in the centre.

## Constraints
- Desktop 3D only; the phone and the flat fallback do not change.
- No visible banding, hard edge or rectangle. No new dependencies.
- Follows static, channel changes, the flash, power on and power off. Reduced motion keeps working.
- Perf: at most about 1 ms of CPU per frame, no per-pixel loop over every emitter, render only while something moves.
- Comments in Spanish. No commits; the user reviews and pushes.

## Tasks
- [x] **T1.** Pure light functions with tests: emitter map, floor weights, exposure. Route: delegated writer (2+ non-trivial files).
- [x] **T2.** Floor, bezel and remote lit by the map; per-theme exposure; power and flash. Route: same writer.
- [x] **T3.** Checks by the parent: build, tests, captures of the three channels in both themes.

## Progress
- 2026-12-16: plan written.
- 2026-12-16: T1 done. `crt/light.js` (emitters 12 x 8, floor map 48 x 32, lip occlusion, exposure, power-off collapse), `tests/tv-light.test.mjs` seen RED (module missing) and then 10/10. `pictureLight` removed from `signal.js`. Cost per update in Node: median 0.22 ms, p95 0.23 ms; weights once, 5 ms.
- 2026-12-16: T2 done. Floor shader adds `encode(base * (1 + E)) - encode(base)` with the base read from `--depth-1`; 3 x 2 point lights for the bezel and the remote; materials behind the bezel lip ignore them. Build passes; three channels checked in both themes, zap, power off, 768x900, reduced motion (floor still), phone loads no 3D; remote keys and arrows work; no page errors.
- Not built: the blurred reflection. The floor is the matte page and the coloured pool already tells the channels apart.
- 2026-12-16: T3 done by the parent. Tests 10/10, build passes, fresh captures at 1440x900 (both themes) and 768x900: the pool fades before every edge, no rectangle or banding seen; all remote keys except the film link, and both arrows, work. Not measured: GPU frame time, pointer movement, a real screen. Engram mirror pending (session closed).
- 2026-12-16: user feedback after trying it: the pool was cut with a jagged edge on their screen, and the green bezel looked wrong. Cause of the cut: the pool added colour over canvas pixels with alpha 0, and on a P3 display Chrome drops that colour. T3 missed it because headless captures are sRGB; reproduced with `--force-color-profile=display-p3-d65`. Fix: the floor shader now writes valid premultiplied colour with its own alpha. Bezel and remote light lowered and almost neutral (`spill` 0.5, `SPILL_TINT` 0.2). The power LED halo is no longer cut by the tilted panel. Checked in P3 at 2x, three channels, both themes.
