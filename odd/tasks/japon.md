# japon

## Objective
A private page at `japon.valentinromero.com` where two people log and plan their savings for one trip, with the portfolio's design system and an illustrated onsen that fills as they save.

## Why
It replaces a page that lived on another platform: its database does not work outside of it, and the owner wants the page in this repo and on his domain.

## Constraints
- This repo is public: no names, amounts or plan values in code, tests, docs or static HTML. They live only in the store.
- Isolated from the portfolio: own folder, own Vercel project (root directory `japon`), own private Blob store. No link, sitemap or robots.txt entry; `noindex` by header and meta.
- Only the savings for this trip. UI copy in Rioplatense Spanish, lowercase like the site.
- Monkeys are illustrated SVG, not ASCII. No caps. Blue only for person b, red for person a and the brand.
- The owner reviews and pushes; work stays uncommitted on main. Nothing is deployed before he sees it.

## Contract
`api/ahorro.js`, one JSON document in a private Blob store. Runtime needs `JAPON_KEY` (8 characters or more) and the store's credentials.
- `GET` (cookie): `{ datos }`, null when nothing was loaded yet; 401 otherwise.
- `POST { type }`, all but `sesion` need the cookie and answer `{ datos }`:
  - `sesion { clave }` sets the cookie for a year; `salir` clears it.
  - `aporte { id, aporte }` adds or replaces; `aporte: null` deletes. `id` is 16 hex characters made by the page, so a retry never duplicates. The server works out the USD.
  - `plan { meses: { a?, b? } }`, `persona { quien, campos }`, `viaje { campos }` change only what they name.
  - `invitar`, `unirse` and `sacar` are for more people on the trip: see J14. A newcomer's session gets 403 on everything that is not theirs.
  - `importar { datos }` only creates: 409 when there is something already.
- Each write is read, change, write on the ETag, and starts over if someone else wrote in between.

## Tasks
Route for all: one delegated writer (2+ non-trivial files).
- [x] J1 API, storage, validation and tests.
- [x] J2 Calculations as a pure module, checked against the formulas of the old page.
- [x] J3 Scene: onsen, monkeys, motion.
- [x] J4 Page: access, contributions, each person, extra, months, data, milestones.
- [x] J5 Browser checks and portfolio regression.
- [ ] J6 Publish: project, store, key, domain, import. Needs the owner's yes.

## Checks
- `node --test japon/tests/*.test.mjs`
- `node --test tests/*.test.mjs` and `npm run build` still pass.
- `node japon/scripts/dev.mjs` serves the page with in-memory data and the headers of `vercel.json`.

## Evidence (2026-12-27, local)
- `japon` tests: 18 pass (RED first, with the modules missing). Portfolio tests: 26 pass. `npm run build` passes.
- Browser, with the headers of `vercel.json`, at 360, 390, 768 and 1440 px, light and dark, P3: no horizontal overflow, console clean apart from the expected 401 before signing in.
- Driven in the page: wrong key, sign in and out, add in USD and in pesos, edit, delete, undo of each, plan of one month and the following ones, extra saved in each currency, common fund, goals, failed write and retry, two sessions writing at once, no connection, empty store and import, peek and real milestones, reduced motion.
- Not checked: the real Blob store, Safari and a physical phone.
- RDD: not run; nothing is committed.

## Decisions
- The delay on a wrong key only slows one request at a time. Parallel guesses are not limited, so the key has to be long.
- Milestones are celebrated once per device and can be previewed before they are reached.
- On wide screens the scene shifts right so the number has its own sky.

## Next step
J6, after the owner has seen it: set the key and the store before the first deploy, then import a fresh export.

Engram mirror (`odd/japon/tasks`): pending, the memory tool refused the write on 2026-12-27.

## Publishing (2026-12-27)
- Approved by the owner. Vercel project `japon` created (root directory `japon`, this repo, main), with its own private Blob store `japon` (iad1, Production only) and the domain japon.valentinromero.com assigned. Not deployed yet.
- The month of the trip now takes a contribution: plans run from the start to that month, both included. Tests seen failing first, then 19 of 19 pass.
- Next, in this order: the owner sets `JAPON_KEY` (Production) and pushes; then the first load with `scripts/importar.mjs`; then check sign in, one contribution and its undo on the live page, and a real iPhone.

## Quick entry and hug (2026-12-27)
Asked by the owner after the first publish. Route: the same delegated writer. Uncommitted.
- [x] J7 Short form in the hero: person, amount, currency, month. "ya lo tenía" adds to the starting balance, there and in the full sheet when adding. Both forms share one save path. The top bar button only shows when the form is off screen, so there is one red button at a time.
- [x] J8 The hug, on every saving added on this device or arriving from the other one. Not on edits, deletes or undo.

How the hug works: each monkey is drawn in layers (inner arm, body, outer arm, wet fur, head) that share one place, and a spring moves both between rest and hug, so another saving extends it without a jump. The post and its signs now stand behind the monkeys. Reduced motion fades between the two poses. Milestones use the same hug, longer.

Evidence:
- `japon` tests: 21 pass (the two new ones seen failing first). Portfolio tests: 26 pass. `npm run build` passes.
- Browser flows: 84 checks pass, 0 fail. New ones: hero form in both currencies, starting balance in both, undo of each, failed write, invalid amount, keyboard only, hug from the sheet on a phone, from the other session, extended, and with reduced motion.
- Layout at 360, 390, 768, 1024, 1160, 1280, 1440 and 1920 px: no overflow, targets of 44 px or more, inputs of 16 px or more, console clean.
- Hug looked at in 8 moments for each of 5 scenes: desktop and phone, light and dark, low, middle and full water.
- Not checked: Safari, a physical phone and its keyboard, the live store.
- RDD: not run; nothing is committed.

## The extra explained, and moving a contribution (2026-12-27)
Asked by the owner: the section did not say what each one puts in today, nor what the shopping figure meant. Route: the same delegated writer. J7 and J8 are live as 17065d6; this is uncommitted.
- [x] J9 "¿y si ponemos más?": per person, today's plan by stretches of equal months next to the same with the extra, then the sum: what they get to the trip with, minus the trip, equals what is left, split in shopping and customs (customs were taken out later, see below). Missing money shows the extra per month that closes it. The common fund has one sum for the two. After 3 stretches the rest is summarised as a range.
- [x] J10 A contribution can move to the starting balance, from the edit sheet ("ya lo tenía") or from a hint when it is over twice that month's plan.

Contract added to `POST /api/ahorro`:
- `mover {id, aporte?}`: removes the contribution and adds its dollars to the starting balance, in one write. `aporte` carries edited values. The original stays in `movidos[id]` (50 at most), so a retry does not add twice.
- `devolver {id}`: restores both exactly; safe to retry.
- Writing to a contribution that was moved answers 409, and the page says so and reloads.

Fixed on the way: the old sentence ignored shopping money already set aside in the goal and applied the customs allowance twice.

Evidence:
- `japon` tests: 36 pass (15 new, seen failing first). Portfolio tests: 26 pass. `npm run build` passes.
- Browser flows: 121 checks pass, 0 fail, in the last run.
- Section at 360, 390, 768 and 1440 px, light and dark, bars at 0, middle and top: no overflow, console clean. A first version overflowed by 8 and 14 px on phones; fixed.
- Not checked: Safari, a physical phone, the live store, the range summary in the browser (tests only).
- RDD: not run. Engram mirror: still pending.

## Customs taken out (2026-12-27)
Asked by the owner: nothing about customs on the page. What is left after the trip shows whole, shopping set aside counts in the goal as it is, and the explanation and the split are gone. J9 and J10 are live as 3d1b979.

## The day the goal is reached (2026-12-27)
Asked by the owner: the whole sky and the mountain in colour, and more. Route: the same delegated writer. Uncommitted.
- [x] J11 The final milestone is a 13 second show, and then the scene stays in colour. The tickets milestone keeps its small version.

How it works:
- `js/festejo.js`: what to do and when (starts, stays, goes back, is cut), and the timeline. No drawing, all tested.
- `js/color.js`: two canvases, one behind the pool and one in front. Each picture depends only on the clock, so it can stop, go on and replay.
- `js/escena.js`: the grey sky is its own layer below. The colour comes out of the pool, and each stone, the ground and the fur take theirs as it passes (class `c`).
- Order: water and hug, wave of colour, sun behind Fuji, cherry trees, Fuji erupts petals, nine fireworks, koi, cranes by day or lanterns by night, calm.
- The ink of the hero changes before the wave gets there. By night, what is bright fades near the text.
- Out of view for 4 seconds, it goes straight to its end. A hidden tab pauses it. Reduced motion fades to a still picture.

Fixed on the way: leaving the screen during a peek left the colour on.

Evidence:
- `japon` tests: 50 pass (14 new, seen failing first). Portfolio tests: 26 pass. `npm run build` passes.
- Show flows: 81 checks pass at 360, 390, 768 and 1440 px, light and dark. The earlier flows pass, except the section on the extra: that script still looks for the customs lines, taken out before, and needs updating.
- Frame times at 390 px, 4x CPU: p95 16.8 ms, worst 33.4 ms.
- Contrast from the pixels behind each line of the hero, every 0.7 s: 4.9 or more during the show.
- Not checked: Safari, a physical phone, the live store.
- RDD: not run. Engram mirror: still pending.

## Home screen icon (2026-12-27)
Asked by the owner: an icon when the page is added to the iPhone home screen. `scripts/icono.mjs` draws it from the same monkeys as the page and writes `public/iconos/`; `app.webmanifest` gives the short name and opens it as an app. Not checked on a physical iPhone. An app on the home screen keeps its own session, so it may ask for the key once.

## Reminders (2026-12-28)
Asked by the owner: the things not to forget before the trip, on the page. Route: the same delegated writer. Uncommitted. J11 is live.
- [x] J12 A shared list of reminders, "para no olvidarnos", with its line in the hero and a script to load them.

How it works:
- The document has an optional `recordatorios`. Data without it stays valid, so there is nothing to migrate. The real ones live only in the store, never here.
- Three operations: `recordatorio` adds, edits and deletes; `hecho` ticks and unticks, and nothing else; `recordatorios` adds many and leaves the ones already there as they are, in a single write.
- An edit never changes whether one is done, so a tick and an edit from two phones both stay.
- `js/recordatorios.js`: periods in words, what is for now and what comes. No page in it, all tested. The day is the one of the device; the date of a tick is the one of Buenos Aires.
- `scripts/recordatorios.mjs` checks the whole file before it sends anything. It shares `scripts/sesion.mjs` with `importar.mjs`.
- Ticks are written one after the other, so an older answer never lands last.

Fixed on the way: a day such as 32 crashed the check of dates; two ticks at once could undo each other on screen; the hero line was unreadable over the coloured Fuji.

Evidence:
- `japon` tests: 67 pass (17 new, seen failing first). Portfolio tests: 26 pass. `npm run build` passes.
- Reminder flows in Chrome pass: add, edit, tick, undo, delete, failed writes, the other session, long text, nothing for now, all done, keyboard, reduced motion, and the script against a local server, twice. No overflow at 360, 390, 768 and 1440 px, light and dark; console clean.
- The earlier flows and the show pass. The check of the extra no longer looks for the customs lines.
- Not checked: Safari and its date picker, a physical phone, the live store.
- RDD: not run. Engram mirror: still pending.

## The map of the trip (2026-12-28)
Asked by the owner: a realistic map, interactive, with the detail of each place. Route: a delegated writer. Uncommitted.
- [x] J13 "por dónde vamos": a relief map with the route, and next to it each stop, train and day.

How it works:
- The document has an optional `recorrido`: the stops with their days and what they do in each, and the trains in between. `recorrido` replaces it whole, null takes it out, and `importar` accepts it. The real one lives only in the store and in `japon/privado/`, which git and Vercel ignore.
- `scripts/recorrido.mjs <address> <file>` checks the file before it sends anything. Running it twice is safe.
- `js/recorrido.js` has no page in it, all tested: projection, lines, the way between two stops, the walk day by day, dates in words, the limits of the camera and the place of each name.
- The trip is one line with a branch for each day out. The monkeys are a position on it, so a ride can be cut anywhere and go on from there.
- `js/mapa.js` draws. The image moves with a transform; the lines are SVG with a width that does not scale; names and marks are real buttons placed on top. In a flight, names are placed for where it ends.
- One finger down scrolls the page, sideways it moves the map; two fingers move and zoom it. The wheel zooms only with ctrl or cmd.
- What to know of a place (summary, train, days out) goes with its first day, the one it opens on.
- A refresh with the same route touches nothing: place, day, camera and scroll stay.
- Images in `public/viaje/`, with their credits in `CREDITOS.md`.

Evidence:
- `japon` tests: 85 pass (17 new, seen failing first). Portfolio tests: 26 pass. `npm run build` passes.
- Chrome flows, 39 checks pass with real touch, mouse, wheel and keys: page scroll from the map, pinch, two-finger and sideways pan, double tap, tap on a train, a ride cut by another, a refresh at rest and in mid ride, a changed route, reduced motion, focus and Escape.
- The whole trip walked at 360, 390, 768 and 1440 px, light and dark: no name cut or over another, no overflow, targets of 44 px or more, console clean. The same walk passes in WebKit at 360, 390 and 1440 px.
- Frame times of a ride at 390 px, 4x CPU, headless: p95 33 ms.
- Not checked: a physical iPhone (pinch, scroll and frame rate), a screen reader, the live store.
- RDD: not run; nothing is committed. Engram mirror: still pending.

## More people on the trip (2026-12-28)
Asked by the owner: up to two more people can join, each with their own monkey and their own savings. Route: a delegated writer. Published in 6f9e93b.
- [x] J14 Invitations, the way in for a newcomer, and the pool, the sums and the map for 2, 3 and 4.

How it works:
- The document has an optional `invitados`, with places `c` and `d`: the hash of the link and, once they join, their person, plan, contributions and moves. Without it the page and the stored document are the ones of before.
- `api/_lib/grupo.js` builds what each session may see. An answer never holds the document itself: owners get their own data plus the group's total, cost, and the name and monkey of each newcomer; a newcomer gets their own, the same group figures and the route. Reminders never reach a newcomer.
- `invitar` returns a random code once and stores its hash. The link carries it after the `#`, so it reaches no log. The cookie of a newcomer comes from the key, the place and that hash: a new link or taking them out ends their sessions. The owners' cookie did not change.
- `unirse` needs the newcomer's session. `sacar` names the place and whether the person had joined, so a cancel never deletes someone who has just come in.
- `viaje.resto3` and `viaje.resto4` are optional, and fall back to `resto`.
- `js/monos.js` draws anyone from a figure: fur, eyes, what they wear and its colour. `js/escena.js` has one layout for each size of the group; the one for two is the drawing of before.
- `js/llegada.js` is the way in, `js/taller.js` makes the monkey. The draft stays on the device until they join.

What one side can still work out: with one newcomer, the total minus one's own is the other side's. Whoever looks at the total often sees when it changes and by how much. An owner who makes a link could open it and come in as that person.

Evidence:
- `japon` tests: 105 pass (20 new). One fills the store with recognisable values for four people and looks for them in every answer of every operation, errors included.
- Two people: the page matches the one of before at 360, 390, 768 and 1440 px, but for the new button to invite; the stored document is equal after 12 operations on both.
- Chrome flows pass: invite, join, reload and back halfway; wrong, cancelled, renewed and pasted links; two newcomers; taking one out with their page open; their entries, moves, undo, plan and monkey; reduced motion. No overflow at 360, 390, 768 and 1440 px, console clean.
- Frame times at 390 px, 4x CPU, headless: at rest p95 16.7 ms with 2 and with 4; the big show p95 16.8 ms with 2 and 33.3 ms with 4.
- WebKit at 390 and 1440 px, newcomer and owner, with 4: looks right.
- Not checked: a physical iPhone and its keyboard, a screen reader, the share sheet, the live store.
- RDD: not run. Committed and published in 6f9e93b. Engram mirror: pending.

## J15 What it covers (2026-12-28)
Asked by the owner: whoever is invited was told they do not make it when they did cover the trip, only not the money for the unexpected. The page now says what the money covers and what it does not. Route: one delegated writer. Published in 3152487.
- [x] J15 The way in and the newcomer's page tell the ticket, each part, the money for the unexpected and shopping apart, live.

How it works:
- `viaje.partes` is optional: what `resto` is made of, per person, in the order it gets covered. `scripts/partes.mjs` loads it from a private file. Without it there is one single part and nothing is said about the unexpected.
- The money for the unexpected is never stored: it is `resto` less the parts, for the size of the group. Parts over `resto` are scaled down.
- `public/js/partes.js` works out the goal and how far some money goes. The page and `api/_lib/grupo.js` both import it, so the rule is in one place. It imports nothing.
- `public/js/cobertura.js` has the words, the bar and the list, for both places. The bar fills in order with one animated number, a registered custom property.
- `persona.abrigo` is only for newcomers: they have the warm clothes, so that part leaves their goal and the cost of the group. Nobody else is told, but whoever sees the total cost drop by that amount can work it out.
- On screen it is "plata para imprevistos". The word used before was not understood, and a test keeps it out.
- Less than 2% of the goal left over does not count as money for shopping.

Evidence:
- `japon` tests: 122 pass (17 new, seen failing first). The privacy sweep covers the parts, the clothes and fields nobody planned.
- Chrome at 360, 390 and 1440 px, day and night: every level in pesos and usd, with and without parts, the clothes on and off, reload halfway, keyboard only, reduced motion. No overflow, console clean.
- The owners' page has the same texts and figures as before at 360, 390 and 1440 px, with two and with three people, in both modes, but for the note of `resto` that the owner asked to change.
- Not checked: a physical phone and its keyboard, Safari, a screen reader, the live store, and the function deployed with its import from `public/js`.
- RDD: not run. Committed and published in 3152487. Engram mirror: pending.

## J16 The little shop (2026-12-29)
Asked by the owner: saving on the page earns money to buy clothes and accessories for one's monkey, as a reason to keep going. Cute things, not souvenirs of the trip, and wigs. Route: one delegated writer. Published in d436514.
- [x] J16 "la tiendita": coins for saving, 22 things to buy, and the monkeys wear them everywhere.

How it works:
- Coins reward constancy, never the amount: 100 to start, 100 for each month with a contribution, 50 more if it reaches its plan, 100 more each time a run of months reaches a multiple of 3. A future month counts when it arrives.
- No balance is stored. `public/js/monedas.js` has the rules, the prices and the sums, imports nothing, and is used by the page and by `api/_lib`. If a contribution is deleted after its coins were spent, nothing is taken away: the page shows 0 and how many are missing.
- `persona.ropero` is optional: `tiene`, what they own, and `puesto`, what goes in each of the six slots. Without it, everything is drawn as before. What an owner always wore is not stored; taking it off is stored as `nada`.
- `comprar`, `regresar` and `vestir` are their own operations. A repeated purchase changes nothing and does not fail. Giving something back returns its full price. A newcomer can only act on their own.
- Others receive only what a monkey wears, never what it owns nor its coins.
- `public/js/prendas.js` has the drawings, `public/js/tiendita.js` the section and the coins that rise with the hug. After the big show, the coins wait until it ends.
- What floats beside a monkey is outside the clip of the water: moving inside it repainted the pool and lost frames in the hug.

Evidence:
- `japon` tests: 139 pass, five runs (17 new, seen failing first). The privacy sweep covers the new field and operations, errors included.
- Chrome, as an owner and as a newcomer: earn, try on, buy, wear, take off, give back, not enough coins, a contribution deleted after buying, two devices buying at once, the store failing and the retry, reload, keyboard, reduced motion. Console clean.
- No overflow at 360, 390, 768, 1440 and 1920 px; every button of the section is at least 44 px.
- Without `ropero` the markup of the scene equals the published one with 2, 3 and 4, at rest and hugging, and the other sections measure the same at 390 px. The cards of "cada uno" have a new "vestir" button.
- Every thing looked at on the monkeys, and 36 combinations. The yellow chick is hard to tell on the blond curls.
- Frame times at 390 px, 4x CPU, headless, everything worn. With 2: p95 16.7 ms at rest and in the hug, 16.8 ms in the big show. With 4: 16.7 ms at rest, 33.3 ms in the hug (16.8 ms undressed) and 33.3 ms in the show.
- WebKit at 390 px: buying works and it looks right, seen behind the question of who uses the device.
- Not checked: a physical phone, a screen reader, the live store, and the deployed function with its new import from `public/js`.
- RDD: not run. Engram mirror: pending.

## J17 Cuter monkeys (2026-12-29)
Asked by the owner: nicer, more kawaii monkeys that suit the clothes better. They approved a prototype first. Route: one delegated writer. Published (fde5ffb).
- [x] J17 The two of them and the newcomers drawn again, everywhere they appear, with all 30 things refitted.

How it works:
- Big heads, short bodies, dot eyes low and wide apart, no blush. Fur is a few large soft shapes in three close tones with some tufts on the edge, instead of hundreds of locks. `public/js/pelaje.js` has the shapes; each tone has a line of its own colour that rounds the tips.
- `a` is still broader, with the red headband, which now goes down behind the ear. `b` is finer and lighter, with her head tilted, the flower and the lashes.
- The hug leaves each face whole, with 2, 3 and 4. The front arm reaches the other's body.
- A sleeve is as thin as the hand at the wrist, and its cuff is a ring along the same curve.
- Shoulders are lower, so everybody sits higher (`HOMBROS`), also the two of them, on a step of stones. With a full pool the water stays under the mouth.
- The signs go over the long hair, so they can be read with any wig, and fade during the hug.
- `marcoDeCara` works out the crop of a face from the size of the head.
- In the dark theme the two lightest tones of the light furs are a bit lower.

Evidence:
- `japon` tests: 139 pass. None depended on the old markup, so none changed.
- Every thing looked at on the monkeys in both themes, 36 combinations, the four furs with the free things, groups of 2, 3 and 4 at rest and hugging, an empty and a full pool, the big show, shop, cards and map.
- Walkthrough in Chrome as owner and newcomer: buying, wearing, keyboard, reduced motion, no overflow at 360, 390, 768, 1440 and 1920 px, console clean.
- WebKit at 390 and 1440 px: pool, hug and shop.
- Frame times at 390 px, headless, everything worn, against d436514 in the same run. 4x CPU, with 4: p95 in the hug from 33.3 to 16.7 ms, in the show from 33.3 to 16.8 ms. With 2, both are at the limit of the screen at 4x; at 8x, in matching positions of the run, the hug draws 300 frames in 5 s against 235. The third page opened in a run is always slower, whichever version it is.
- The app icon comes from `scripts/icono.mjs`, with positions for the new heads: running it again gives the same files.
- Not checked: a physical phone, a screen reader, and the live page.
- Not good enough then: the bib and straps of the overalls hid under the head and the arms. Redrawn in J18.
- RDD: not run. Engram mirror: pending.

## J18 More things for the shop (2026-12-29)
Asked by the owner: more things, lovelier and more tender. Route: one delegated writer. The owner saw it and approved publishing.
- [x] J18 A second batch of 18 things drawn for the new monkeys, and four of the first batch drawn again.

How it works:
- `public/js/prendas-mas.js` has the new ones: mint bob, braids, long pink waves; cherries, daisy crown, frog, cream headphones; plaster with a bear; satin bow, scarf with pompoms; moon pyjamas, dress with a big bow, bee and lamb costumes; mushroom, penguin chick, kitten in a cup, mini monkey.
- Two pieces more than before: `sobre(ancho)` goes over the ears (the headphones), and `pecho` is the collar of the clothes, under the chin and over the arms. Sleeves can have stripes (`rayas`).
- Clothes are drawn for what is seen: collar, sleeves, sides, hem and lap.
- Drawn again, same ids and prices: overalls (striped shirt, pocket), bell collar, curls and little cloud, which is also nearer to its monkey.
- Drawn and dropped: bear ears (a third pair of ears, too close to the pink buns) and round glasses (the free ones already are). Not drawn: the backpack, whose straps and frog would hide behind the head.
- Prices from 30 to 520. All of it costs about twice what a perfect saver earns until the trip: choosing is part of it. A test keeps the prices of the first batch as they were.
- Each tab goes from the cheapest up, with the free things at the end. New ones say "nuevo", and a dot marks the tabs that have some. What was on screen is kept on the device (`japon.vistas`) and is not new on the next visit; trying one on takes the word away at once.
- The crop of a small face comes from the height of what is on the head, with no list to keep.

Evidence:
- `japon` tests: 142 pass. The catalogue one is now four: what there is, every drawing whole on everybody, prices, and the first batch unchanged.
- Looked at: every new thing in both themes, 40 combinations with the new wigs and the curls, both glasses with the seven wigs, the four furs, groups of 2, 3 and 4 at rest and hugging, the big show with 2. Headphones moved in after they reached an eye in the hug.
- Walkthrough in Chrome as owner and newcomer, no overflow at 360, 390, 768, 1440 and 1920 px, reduced motion, console clean. WebKit at 390 px: hug and shop.
- Speed at 390 px, everything worn, against fde5ffb. Frame counts depended on the order of the run, so CPU seconds of the whole browser were compared, two rounds each. With 2: 2.11 and 2.12 in the hug against 2.09 and 2.11, 2.52 in the show against 2.47 and 2.55. With 4: 1.85 and 2.17 in the hug against 2.06 and 2.61, 2.24 and 2.78 in the show against 2.59 and 2.50. The new outfits first cost about 12% more in the hug with 4; the braids, the daisies and the pompoms are now a few shapes each.
- Not checked: a physical phone, a screen reader, and the live page.
- RDD: not run; nothing is committed. Engram mirror: pending.

## J19 The places tab (2026-12-31)
Asked by the owner: a new tab with every saved place, divided by area and category, made for finding them. Route: one delegated writer.
- [ ] J19 "lugares": a second tab with the saved places, to find them from a phone in the street. Built and verified locally; waiting for the owner.

How it works:
- The document has an optional `lugares` (zones in trip order, categories in display order, places). `parseLugares` in `api/_lib/validate.js` is strict; the op `lugares` takes the whole list or null, owners only. Joined guests read it, pending ones do not.
- `scripts/viaje.mjs <address> <file.json>` loads the route, the places or both, and checks all of it before sending any. `scripts/recorrido.mjs` stays. The body limit of the API went from 200 to 500 KB.
- `public/js/vistas.js` is the switch: `#lugares` is its address, the back button works and each tab keeps its scroll. Hugs and milestones that arrive while the savings are hidden wait for them to be seen.
- `public/js/listado.js` has the filters with no page in them; `public/js/lugares.js` draws; `public/css/lugares.css` is the look.
- Areas are a native list grouped by city, because there can be more than twenty; categories are buttons, only those the chosen area has. "hoy" uses the date in Japan and shows only on days that have places.
- "mostrar" is a full screen card with the name and the address in Japanese, as big as they fit, and it copies the address. Missing data is just absent; doubtful data says "sin confirmar".
- The last list stays on the device (`japon.lugares`) and is shown when the API fails; signing out or a 401 clears it. Opening the page with no signal at all still fails: that needs a service worker, which was not added.

Evidence:
- `japon` tests: 153 pass, 11 of them new.
- Headless Chrome with 73 invented places, 12 zones and 9 categories, at 360, 390, 768, 1440 and 1920 in both themes: no horizontal overflow. Also back and forward, two quick taps, direct address, filters, search with accents and in Japanese, copy, API down, sign out, keyboard only, reduced motion, guest, pending guest, no places, and leaving in the middle of the big show. The only console entry is the 401 a signed-out page already got.
- WebKit at 390: list, open place, card and back. Not tried on a real phone.
- Uncommitted. RDD: not run. Engram mirror: pending.
