import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import { ITEMS, MARKS, ConflictError } from './storage.js';
import { InvalidError, isObject, parseItems, parseMark } from './validate.js';

const COOKIE = 'panel_session';
const YEAR = 60 * 60 * 24 * 365;
const MAX_BODY = 1_000_000;
const MARK_TRIES = 6;

/** An answer that ends the request early. */
class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const json = (status, body, headers = {}) =>
  Response.json(body, {
    status,
    headers: { 'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex', ...headers },
  });

// hashed first: timingSafeEqual needs equal lengths, and the length is not given away
const digest = (text) => createHash('sha256').update(text).digest();
const same = (a, b) => timingSafeEqual(digest(a), digest(b));

const bearerOf = (request) => /^Bearer (.+)$/i.exec(request.headers.get('authorization') ?? '')?.[1] ?? '';

function cookieOf(request) {
  for (const pair of (request.headers.get('cookie') ?? '').split(';')) {
    const [name, value = ''] = pair.trim().split('=');
    if (name === COOKIE) return value;
  }
  return '';
}

async function readBody(request) {
  if (!/^application\/json\s*(;|$)/i.test(request.headers.get('content-type') ?? '')) {
    throw new HttpError(415, 'Send application/json');
  }
  const chunks = [];
  let size = 0;
  for await (const chunk of request.body ?? []) {
    size += chunk.byteLength;
    if (size > MAX_BODY) throw new HttpError(413, 'Body too large');
    chunks.push(chunk);
  }
  let body;
  try {
    body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw new HttpError(400, 'Invalid JSON');
  }
  if (!isObject(body)) throw new HttpError(400, 'The body must be an object');
  return body;
}

const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export function createHandlers({ storage, key, wait = pause, log = console.error }) {
  const secret = key?.trim();
  const session = secret && createHmac('sha256', secret).update('panel-session-v1').digest('hex');

  const hasKey = (request) => same(bearerOf(request), secret);
  const hasSession = (request) => same(cookieOf(request), session);
  const demand = (allowed) => {
    if (!allowed) throw new HttpError(401, 'Not signed in');
  };

  async function loadMarks() {
    const doc = await storage.read(MARKS);
    if (!doc) return { marks: {}, etag: null };
    if (!isObject(doc.value?.marks)) throw new Error('Unexpected marks document');
    return { marks: doc.value.marks, etag: doc.etag };
  }

  async function loadItems() {
    const doc = await storage.read(ITEMS);
    if (!doc) return { updatedAt: null, items: [] };
    if (!Array.isArray(doc.value?.items)) throw new Error('Unexpected items document');
    return { updatedAt: doc.value.updatedAt ?? null, items: doc.value.items };
  }

  // read, change, write back only if nobody wrote in between; otherwise start over
  async function saveMark({ id, state }) {
    const mark = state && { state, at: new Date().toISOString() };
    for (let attempt = 1; ; attempt++) {
      const { marks, etag } = await loadMarks();
      if (mark) marks[id] = mark;
      else if (marks[id]) delete marks[id];
      else return null;
      try {
        await storage.write(MARKS, { marks }, etag);
        return mark;
      } catch (error) {
        if (!(error instanceof ConflictError)) throw error;
        if (attempt === MARK_TRIES) throw new HttpError(503, 'Too many writes at once, try again');
        await wait(40 * attempt + Math.random() * 60);
      }
    }
  }

  // every method goes through here: no key configured, no access at all
  const handle = (run) => async (request) => {
    try {
      if (!secret) throw new HttpError(503, 'Not configured');
      return await run(request);
    } catch (error) {
      if (error instanceof HttpError) return json(error.status, { error: error.message });
      if (error instanceof InvalidError) return json(400, { error: error.message });
      log('panel storage:', error);
      return json(502, { error: 'Storage is not available' });
    }
  };

  return {
    GET: handle(async (request) => {
      demand(hasSession(request) || hasKey(request));
      const [list, { marks }] = await Promise.all([loadItems(), loadMarks()]);
      return json(200, { ...list, marks });
    }),

    POST: handle(async (request) => {
      const body = await readBody(request);
      if (body.type === 'session') {
        demand(typeof body.key === 'string' && same(body.key.trim(), secret));
        return json(200, { ok: true }, {
          'Set-Cookie': `${COOKIE}=${session}; Path=/api/panel; Max-Age=${YEAR}; HttpOnly; Secure; SameSite=Strict`,
        });
      }
      if (body.type === 'mark') {
        demand(hasSession(request));
        return json(200, { mark: await saveMark(parseMark(body)) });
      }
      throw new HttpError(400, 'Unknown type');
    }),

    PUT: handle(async (request) => {
      demand(hasKey(request));
      const items = parseItems(await readBody(request));
      // marks first: if they cannot be read, the list stays as it was
      const { marks } = await loadMarks();
      await storage.write(ITEMS, { updatedAt: new Date().toISOString(), items });
      return json(200, { marks });
    }),
  };
}
