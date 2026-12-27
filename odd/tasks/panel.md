# panel

## Objective
A private page at `/panel` where the owner sees two lists (pending, done), opens each link and marks items. Nothing about its contents is visible without the key.

## Constraints
- Neutral wording everywhere in this repo and in the static HTML: "panel", "pendientes", "mandadas", "descartadas". Never say what the items are.
- Isolated from the site: no changes in `src/`, no link from the site, no entry in robots.txt or the sitemap; `noindex`.
- Owner reviews and pushes; work stays uncommitted on main.

## Contract
`api/panel.js` (Vercel Function, Web handlers), storage in a private Vercel Blob store.
- `GET` (cookie or Bearer): `{ updatedAt, items, marks }`, 401 otherwise.
- `POST { type: 'session', key }`: sets the session cookie.
- `POST { type: 'mark', id, state: 'sent' | 'dismissed' | null }` (cookie).
- `PUT { items }` (Bearer key): replaces the items; answers `{ marks }`.
- item: `{ id, state: 'pending' | 'sent', company, title, location, date, track, url, todo }`.
- `id` is 16 lowercase hex characters, unique in the list. `company`, `title` and `url` (https) are required; the rest may be missing. `date` is an ISO date or date-time. At most 1000 items and 1 MB.
- mark: `{ state, at }`, kept by id in its own document, so a new list never touches it.
- Errors: 400 invalid, 401 not signed in, 413 too large, 415 not JSON, 502 storage, 503 no key configured or too many writes at once. The body is `{ error }`.
- Runtime needs `PANEL_KEY` and the Blob store's own credentials: `BLOB_STORE_ID` with the Vercel OIDC token, or `BLOB_READ_WRITE_TOKEN`.
- Editing an inline script of `public/panel.html` changes its hash in the policy of `vercel.json`; the tests fail until both match.

## Tasks
- [x] P1 API, storage and tests. Route: one delegated writer (2+ non-trivial files).
  - Evidence: `node --test tests/panel.test.mjs`, 16 pass, 0 fail; tests written first and seen failing. `@vercel/blob` 2.9.0.
  - Pending: not tried against a real Blob store (needs P3).
- [x] P2 Page. Same writer.
  - Evidence: `npm run build` exits 0 and writes `dist/panel.html`; nothing about it in the sitemap or robots.txt. Driven in headless Chrome at 360, 390 and 1280 px, light and dark, with in-memory storage: sign in, mark, undo, failed write, offline, return from the link, all done, keyboard, reduced motion.
  - Pending: not seen on a real iPhone.
- [x] P3 Store, env var and deploy. Authorized 2026-12-16. Route: inline.
  - Done: private Blob store `panel` (iad1) connected to the project and `PANEL_KEY` added, both for Production only. Preview deployments answer 503.
  - Evidence: deployed in d24472d. On the live API: 401 without a key or with a wrong one, 41 items loaded, two marks in a row stored, both undone.
  - Pending: not seen on a real iPhone.

## Parent follow-up (2026-12-16)
- Removed the "Falta:" prefix; rows marked by hand can be undone from "Mandadas".
- Full flow checked locally with the real lists through the sync script (40 items, marks read back): 16/16 tests and 19/19 browser checks pass.
- Next: nothing pending except a look on a real iPhone.
