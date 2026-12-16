import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { createHandlers } from '../api/_lib/handlers.js';
import { ITEMS, MARKS, ConflictError, createBlobStorage } from '../api/_lib/storage.js';

const KEY = 'a-long-random-test-key-0123456789';
const URL_ = 'https://example.com/api/panel';
const ID = 'a1b2c3d4e5f60718';
const OTHER = '0011223344556677';

const item = (over = {}) => ({
  id: ID,
  state: 'pending',
  company: 'Acme',
  title: 'Something',
  location: 'Remote',
  date: '2026-01-10',
  track: 'creative',
  url: 'https://example.com/1',
  todo: 'Attach a file',
  ...over,
});

/** Same contract as the blob storage, in memory. */
function memoryStorage() {
  const docs = new Map();
  let tag = 0;
  return {
    docs,
    writes: [],
    async read(path) {
      const doc = docs.get(path);
      return doc ? { value: JSON.parse(doc.body), etag: doc.etag } : null;
    },
    async write(path, value, etag) {
      const current = docs.get(path);
      if (etag === null && current) throw new ConflictError();
      if (typeof etag === 'string' && current?.etag !== etag) throw new ConflictError();
      docs.set(path, { body: JSON.stringify(value), etag: `"${++tag}"` });
      this.writes.push(path);
    },
  };
}

const setup = (key = KEY, storage = memoryStorage()) => ({
  storage,
  api: createHandlers({ storage, key, wait: async () => {}, log: () => {} }),
});

const send = (method, body, headers = {}) =>
  new Request(URL_, {
    method,
    headers: { 'content-type': 'application/json', ...headers },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
const read = (headers = {}) => new Request(URL_, { headers });
const bearer = { authorization: `Bearer ${KEY}` };

async function signIn(api) {
  const res = await api.POST(send('POST', { type: 'session', key: KEY }));
  assert.equal(res.status, 200);
  return { cookie: res.headers.get('set-cookie').split(';')[0] };
}

test('without a configured key every method answers 503', async () => {
  for (const key of [undefined, '', '   ']) {
    const api = createHandlers({ storage: memoryStorage(), key });
    assert.equal((await api.GET(read({ authorization: 'Bearer ' }))).status, 503);
    assert.equal((await api.POST(send('POST', { type: 'session', key: '' }))).status, 503);
    assert.equal((await api.PUT(send('PUT', { items: [] }))).status, 503);
  }
});

test('GET needs the cookie or the key', async () => {
  const { api } = setup();
  assert.equal((await api.GET(read())).status, 401);
  assert.equal((await api.GET(read({ authorization: 'Bearer nope' }))).status, 401);
  assert.equal((await api.GET(read({ cookie: 'panel_session=nope' }))).status, 401);
  assert.equal((await api.GET(read({ cookie: `panel_session=${KEY}` }))).status, 401);
  assert.equal((await api.GET(read(bearer))).status, 200);
  assert.equal((await api.GET(read(await signIn(api)))).status, 200);
});

test('the session cookie is locked down and never carries the key', async () => {
  const { api } = setup();
  const wrong = await api.POST(send('POST', { type: 'session', key: 'wrong' }));
  assert.equal(wrong.status, 401);
  assert.equal(wrong.headers.get('set-cookie'), null);
  assert.equal((await api.POST(send('POST', { type: 'session' }))).status, 401);

  const res = await api.POST(send('POST', { type: 'session', key: KEY }));
  const cookie = res.headers.get('set-cookie');
  assert.ok(!cookie.includes(KEY));
  for (const part of ['HttpOnly', 'Secure', 'SameSite=Strict', 'Path=/api/panel', 'Max-Age=31536000']) {
    assert.ok(cookie.includes(part), part);
  }
  const { api: rotated } = setup('another-key');
  assert.equal((await rotated.GET(read({ cookie: cookie.split(';')[0] }))).status, 401);
});

test('PUT takes only the key, marks take only the cookie', async () => {
  const { api } = setup();
  const session = await signIn(api);
  assert.equal((await api.PUT(send('PUT', { items: [] }, session))).status, 401);
  assert.equal((await api.POST(send('POST', { type: 'mark', id: ID, state: 'sent' }))).status, 401);
  assert.equal((await api.POST(send('POST', { type: 'mark', id: ID, state: 'sent' }, bearer))).status, 401);
});

test('every answer is private and kept out of search', async () => {
  const { api } = setup();
  const answers = [
    await api.GET(read()),
    await api.GET(read(bearer)),
    await api.POST(send('POST', '{')),
    await api.PUT(send('PUT', { items: [] }, bearer)),
    await setup('').api.GET(read()),
  ];
  for (const res of answers) {
    assert.equal(res.headers.get('cache-control'), 'private, no-store');
    assert.equal(res.headers.get('x-robots-tag'), 'noindex');
  }
});

test('writes need JSON of a reasonable size', async () => {
  const { api } = setup();
  const plain = { ...bearer, 'content-type': 'text/plain' };
  assert.equal((await api.PUT(send('PUT', { items: [] }, plain))).status, 415);
  assert.equal((await api.PUT(send('PUT', '{"items":', bearer))).status, 400);
  assert.equal((await api.PUT(send('PUT', 'null', bearer))).status, 400);
  assert.equal((await api.PUT(send('PUT', `{"items":[],"x":"${'x'.repeat(1_100_000)}"}`, bearer))).status, 413);
  assert.equal((await api.POST(send('POST', { type: 'other' }))).status, 400);
});

test('items are validated with a clear message', async () => {
  const { api, storage } = setup();
  const bad = [
    [{ items: 'x' }, /items/],
    [{ items: [null] }, /items\[0\]/],
    [{ items: [item({ id: 'A1B2C3D4E5F60718' })] }, /items\[0\]\.id/],
    [{ items: [item(), item()] }, /items\[1\]\.id/],
    [{ items: [item({ state: 'dismissed' })] }, /state/],
    [{ items: [item({ company: '  ' })] }, /company/],
    [{ items: [item({ title: 'x'.repeat(301) })] }, /title/],
    [{ items: [item({ todo: 5 })] }, /todo/],
    [{ items: [item({ date: 'yesterday' })] }, /date/],
    [{ items: [item({ date: '2026-13-45' })] }, /date/],
    [{ items: [item({ url: 'http://example.com' })] }, /url/],
    [{ items: [item({ url: 'javascript:alert(1)' })] }, /url/],
    [{ items: Array.from({ length: 1001 }, () => ({})) }, /1000/],
  ];
  for (const [body, message] of bad) {
    const res = await api.PUT(send('PUT', body, bearer));
    assert.equal(res.status, 400, JSON.stringify(body).slice(0, 80));
    assert.match((await res.json()).error, message);
  }
  assert.deepEqual(storage.writes, []);
});

test('items come back trimmed, with unknown fields dropped', async () => {
  const { api } = setup();
  const before = await (await api.GET(read(bearer))).json();
  assert.deepEqual(before, { updatedAt: null, items: [], marks: {} });

  const sent = { id: OTHER, state: 'sent', company: 'Globex', title: 'Other', url: 'https://example.com/2' };
  const put = await api.PUT(send('PUT', { items: [item({ company: ' Acme ', secret: 1 }), sent] }, bearer));
  assert.equal(put.status, 200);
  assert.deepEqual(await put.json(), { marks: {} });

  const { updatedAt, items } = await (await api.GET(read(bearer))).json();
  assert.ok(Math.abs(Date.now() - Date.parse(updatedAt)) < 5000);
  assert.deepEqual(items, [item(), { ...sent, location: '', date: '', track: '', todo: '' }]);
});

test('a mark is saved, survives a new list, and can be undone', async () => {
  const { api, storage } = setup();
  const session = await signIn(api);
  await api.PUT(send('PUT', { items: [item()] }, bearer));
  const mark = (state, id = ID) => api.POST(send('POST', { type: 'mark', id, state }, session));

  assert.equal((await mark('sent')).status, 200);
  assert.equal((await mark('dismissed', OTHER)).status, 200);
  const { marks } = await (await api.PUT(send('PUT', { items: [] }, bearer))).json();
  assert.equal(marks[ID].state, 'sent');
  assert.ok(Date.parse(marks[ID].at));
  assert.equal(marks[OTHER].state, 'dismissed');

  assert.equal((await mark(null)).status, 200);
  const after = await (await api.GET(read(session))).json();
  assert.deepEqual(Object.keys(after.marks), [OTHER]);

  const writes = storage.writes.length;
  assert.equal((await mark(null)).status, 200);
  assert.equal(storage.writes.length, writes, 'nothing to undo, nothing to write');
});

test('marks reject odd ids and states', async () => {
  const { api } = setup();
  const session = await signIn(api);
  for (const body of [{ id: '__proto__', state: 'sent' }, { id: ID, state: 'done' }, { id: ID }, { state: 'sent' }]) {
    assert.equal((await api.POST(send('POST', { type: 'mark', ...body }, session))).status, 400);
  }
});

test('a mark retries when someone else wrote first, and keeps both', async () => {
  for (const existing of [false, true]) {
    const { api, storage } = setup();
    const session = await signIn(api);
    if (existing) await storage.write(MARKS, { marks: {} });
    const write = storage.write.bind(storage);
    let raced = false;
    storage.write = async (path, value, etag) => {
      if (path === MARKS && !raced) {
        raced = true;
        await write(MARKS, { marks: { [OTHER]: { state: 'dismissed', at: '2026-01-01T00:00:00.000Z' } } });
      }
      return write(path, value, etag);
    };
    const res = await api.POST(send('POST', { type: 'mark', id: ID, state: 'sent' }, session));
    assert.equal(res.status, 200);
    const { value } = await storage.read(MARKS);
    assert.deepEqual(Object.keys(value.marks).sort(), [OTHER, ID].sort());
  }
});

test('endless conflicts end in an error', async () => {
  const { api, storage } = setup();
  const session = await signIn(api);
  let tries = 0;
  storage.write = async () => {
    tries++;
    throw new ConflictError();
  };
  const res = await api.POST(send('POST', { type: 'mark', id: ID, state: 'sent' }, session));
  assert.equal(res.status, 503);
  assert.ok(tries > 1 && tries < 10);
});

test('a storage error is a 5xx and never wipes the marks', async () => {
  const { api, storage } = setup();
  const session = await signIn(api);
  await api.POST(send('POST', { type: 'mark', id: ID, state: 'sent' }, session));
  const saved = storage.docs.get(MARKS).body;
  const working = storage.read;
  storage.read = async () => {
    throw new Error('storage is down');
  };
  const answers = [
    await api.GET(read(session)),
    await api.POST(send('POST', { type: 'mark', id: OTHER, state: 'sent' }, session)),
    await api.PUT(send('PUT', { items: [item()] }, bearer)),
  ];
  for (const res of answers) {
    assert.equal(res.status, 502);
    assert.ok(!(await res.text()).includes('storage is down'));
  }
  assert.equal(storage.docs.get(MARKS).body, saved);
  assert.equal(storage.docs.has(ITEMS), false);

  // a damaged document is an error too, not an empty one
  storage.read = working;
  storage.docs.set(MARKS, { body: '[]', etag: '"x"' });
  assert.equal((await api.GET(read(session))).status, 502);
  assert.equal((await api.POST(send('POST', { type: 'mark', id: ID, state: 'sent' }, session))).status, 502);
  assert.equal(storage.docs.get(MARKS).body, '[]');
});

/* ——— Blob adapter, against a stand-in for the SDK ——— */

class BlobPreconditionFailedError extends Error {}
const found = (body, etag = '"1"') => ({
  statusCode: 200,
  stream: new Response(body).body,
  blob: { etag },
});

test('the blob adapter reads private and uncached, and only a missing blob is empty', async () => {
  const calls = [];
  const sdk = (result) => ({
    BlobPreconditionFailedError,
    get: async (path, options) => {
      calls.push([path, options]);
      if (result instanceof Error) throw result;
      return result;
    },
  });
  assert.equal(await createBlobStorage(sdk(null)).read(ITEMS), null);
  assert.equal(calls[0][0], 'panel/items.json');
  assert.equal(calls[0][1].access, 'private');
  assert.equal(calls[0][1].useCache, false);
  assert.deepEqual(await createBlobStorage(sdk(found('{"a":1}', 'W/"9"'))).read(ITEMS), { value: { a: 1 }, etag: '"9"' });
  await assert.rejects(createBlobStorage(sdk(new Error('403'))).read(ITEMS), /403/);
  await assert.rejects(createBlobStorage(sdk(found('{oops'))).read(ITEMS));
  await assert.rejects(createBlobStorage(sdk(found('{}', ''))).read(ITEMS), /ETag/);
});

test('the blob adapter writes conditionally and reports conflicts', async () => {
  const calls = [];
  const sdk = ({ error, exists = null } = {}) => ({
    BlobPreconditionFailedError,
    get: async () => exists,
    put: async (path, body, options) => {
      calls.push({ path, body, options });
      if (error) throw error;
    },
  });
  const storage = createBlobStorage(sdk());
  await storage.write(MARKS, { marks: {} }, '"7"');
  await storage.write(MARKS, { marks: {} }, null);
  await storage.write(ITEMS, { items: [] });
  assert.deepEqual(calls.map((c) => [c.options.ifMatch, c.options.allowOverwrite]), [['"7"', true], [undefined, false], [undefined, true]]);
  assert.ok(calls.every((c) => c.options.access === 'private' && c.options.addRandomSuffix === false));

  const stale = createBlobStorage(sdk({ error: new BlobPreconditionFailedError() }));
  await assert.rejects(stale.write(MARKS, {}, '"7"'), ConflictError);
  // creating: the SDK has no dedicated error for "already exists"
  const taken = createBlobStorage(sdk({ error: new Error('exists'), exists: found('{}') }));
  await assert.rejects(taken.write(MARKS, {}, null), ConflictError);
  const down = createBlobStorage(sdk({ error: new Error('down') }));
  await assert.rejects(down.write(MARKS, {}, null), /down/);
});

/* ——— Page ——— */

test('the page policy allows exactly its own inline scripts', async () => {
  const html = await readFile(new URL('../public/panel.html', import.meta.url), 'utf8');
  const config = JSON.parse(await readFile(new URL('../vercel.json', import.meta.url), 'utf8'));
  const headers = config.headers.find((h) => h.source === '/panel').headers;
  const csp = headers.find((h) => h.key === 'Content-Security-Policy').value;
  const allowed = csp.match(/script-src ([^;]+)/)[1].split(' ');
  const hashes = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(
    ([, code]) => `'sha256-${createHash('sha256').update(code).digest('base64')}'`,
  );
  assert.deepEqual(allowed, hashes);
  assert.ok(!/innerHTML|insertAdjacentHTML|document\.write/.test(html));
});
