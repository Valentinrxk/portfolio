import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import { DATOS, ConflictError } from './storage.js';
import { GoneError, InvalidError, isObject, parseDatos, parseOp } from './validate.js';

const COOKIE = 'japon_session';
const YEAR = 60 * 60 * 24 * 365;
const MAX_BODY = 200_000;
const MIN_KEY = 8;
const TRIES = 8;
// what a wrong key costs. Each request waits on its own: it slows guessing one
// by one, not many at once. Against that, the key has to be long.
const WRONG_KEY_WAIT = 1000;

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

function cookieOf(request) {
  for (const pair of (request.headers.get('cookie') ?? '').split(';')) {
    const [name, value = ''] = pair.trim().split('=');
    if (name === COOKIE) return value;
  }
  return '';
}

const setCookie = (value, age) => ({
  'Set-Cookie': `${COOKIE}=${value}; Path=/api; Max-Age=${age}; HttpOnly; Secure; SameSite=Strict`,
});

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
  const text = key?.trim() ?? '';
  const secret = text.length >= MIN_KEY ? text : null;
  const session = secret && createHmac('sha256', secret).update('japon-session-v1').digest('hex');

  const demandSession = (request) => {
    if (!same(cookieOf(request), session)) throw new HttpError(401, 'Not signed in');
  };

  // read, change, write back only if nobody wrote in between; otherwise start over
  async function change(apply) {
    for (let attempt = 1; ; attempt++) {
      const doc = await storage.read(DATOS);
      if (!doc) throw new HttpError(409, 'Nothing loaded yet');
      apply(doc.value);
      try {
        await storage.write(DATOS, doc.value, doc.etag);
        return doc.value;
      } catch (error) {
        if (!(error instanceof ConflictError)) throw error;
        if (attempt === TRIES) throw new HttpError(503, 'Too many writes at once, try again');
        await wait(40 * attempt + Math.random() * 60);
      }
    }
  }

  async function create(datos) {
    try {
      await storage.write(DATOS, datos, null);
      return datos;
    } catch (error) {
      if (error instanceof ConflictError) throw new HttpError(409, 'There is data already');
      throw error;
    }
  }

  async function signIn({ clave }) {
    if (typeof clave !== 'string' || !same(clave.trim(), secret)) {
      await wait(WRONG_KEY_WAIT);
      throw new HttpError(401, 'Wrong key');
    }
    return json(200, { ok: true }, setCookie(session, YEAR));
  }

  // every method goes through here: no key configured, no access at all
  const handle = (run) => async (request) => {
    try {
      if (!secret) throw new HttpError(503, 'Not configured');
      return await run(request);
    } catch (error) {
      if (error instanceof HttpError) return json(error.status, { error: error.message });
      if (error instanceof GoneError) return json(409, { error: error.message });
      if (error instanceof InvalidError) return json(400, { error: error.message });
      log('japon storage:', error);
      return json(502, { error: 'Storage is not available' });
    }
  };

  return {
    GET: handle(async (request) => {
      demandSession(request);
      const doc = await storage.read(DATOS);
      return json(200, { datos: doc?.value ?? null });
    }),

    POST: handle(async (request) => {
      const body = await readBody(request);
      if (body.type === 'sesion') return signIn(body);
      if (body.type === 'salir') return json(200, { ok: true }, setCookie('', 0));
      demandSession(request);
      if (body.type === 'importar') return json(200, { datos: await create(parseDatos(body.datos)) });
      return json(200, { datos: await change(parseOp(body)) });
    }),
  };
}
