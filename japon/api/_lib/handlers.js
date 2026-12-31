import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { LUGARES, enLoSuyo, vistaDe } from './grupo.js';
import { DATOS, ConflictError } from './storage.js';
import { ForbiddenError, GoneError, InvalidError, isObject, parseDatos, parseOp, parseOpInvitado, parseUnirse } from './validate.js';

const COOKIE = 'japon_session';
const YEAR = 60 * 60 * 24 * 365;
const MAX_BODY = 500_000;           // the list of places, full, takes most of it
const MIN_KEY = 8;
const TRIES = 8;
// what a wrong key costs. Each request waits on its own: it slows guessing one
// by one, not many at once. Against that, the key has to be long.
const WRONG_KEY_WAIT = 1000;
const CODIGO = /^[\w-]{43}$/;         // 32 random bytes, as they travel in the link
const SESION = /^[a-f0-9]{64}$/;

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

  const esDueno = (request) => same(cookieOf(request), session);
  // it hangs from the hash of the link: a new link, or none, and the sessions of the old one are over
  const sesionDe = (q, hash) => createHmac('sha256', secret).update(`japon-invitado-v1:${q}:${hash}`).digest('hex');

  /** The place this session belongs to, as the document is now. */
  function lugarDe(request, datos) {
    const cookie = cookieOf(request);
    let suyo = null;
    for (const q of LUGARES) {
      const hash = datos?.invitados?.[q]?.hash;
      if (hash && same(cookie, sesionDe(q, hash))) suyo = q;
    }
    if (!suyo) throw new HttpError(401, 'Not signed in');
    return suyo;
  }
  /** Not one of the owners: before reading anything, it has to look like a session. */
  const demandInvitado = (request) => {
    if (!SESION.test(cookieOf(request))) throw new HttpError(401, 'Not signed in');
  };

  // read, change, write back only if nobody wrote in between; otherwise start over
  async function change(apply) {
    for (let attempt = 1; ; attempt++) {
      const doc = await storage.read(DATOS);
      const result = apply(doc?.value ?? null);
      try {
        await storage.write(DATOS, doc.value, doc.etag);
        return { datos: doc.value, result };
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

  async function sesionPor({ clave, invitacion }) {
    if (invitacion === undefined) return typeof clave === 'string' && same(clave.trim(), secret) ? session : null;
    if (typeof invitacion !== 'string' || !CODIGO.test(invitacion)) return null;
    const hash = digest(invitacion).toString('hex');
    const { value } = (await storage.read(DATOS)) ?? {};
    const suyo = LUGARES.filter((q) => same(value?.invitados?.[q]?.hash ?? '', hash))[0];
    return suyo ? sesionDe(suyo, hash) : null;
  }

  async function signIn(body) {
    const value = await sesionPor(body);
    if (!value) {
      await wait(WRONG_KEY_WAIT);
      throw new HttpError(401, 'Wrong key');
    }
    return json(200, { ok: true }, setCookie(value, YEAR));
  }

  const cargado = (apply) => (datos) => {
    if (!datos) throw new HttpError(409, 'Nothing loaded yet');
    return apply(datos);
  };

  async function delDueno(body) {
    if (body.type === 'importar') return json(200, { datos: await create(parseDatos(body.datos)) });
    if (body.type !== 'invitar') {
      const { datos } = await change(cargado(parseOp(body)));
      return json(200, { datos: vistaDe(datos, null) });
    }
    const invitacion = randomBytes(32).toString('base64url');
    const llave = { ref: randomBytes(4).toString('hex'), hash: digest(invitacion).toString('hex') };
    const { datos, result: lugar } = await change(cargado(parseOp(body, llave)));
    // the only time the code goes out
    return json(200, { datos: vistaDe(datos, null), lugar, invitacion });
  }

  async function delInvitado(request, body) {
    demandInvitado(request);
    const { datos, result: yo } = await change((datos) => {
      // on every try, with the document as it is: they may have been taken out in between
      const q = lugarDe(request, datos);
      const suyo = datos.invitados[q];
      if (body.type === 'unirse') parseUnirse(body)(datos, suyo);
      else if (!suyo.persona) throw new ForbiddenError('Not in yet');
      else enLoSuyo(datos, q, parseOpInvitado(body, q));
      return q;
    });
    return json(200, { datos: vistaDe(datos, yo) });
  }

  // every method goes through here: no key configured, no access at all
  const handle = (run) => async (request) => {
    try {
      if (!secret) throw new HttpError(503, 'Not configured');
      return await run(request);
    } catch (error) {
      if (error instanceof HttpError) return json(error.status, { error: error.message });
      if (error instanceof ForbiddenError) return json(403, { error: error.message });
      if (error instanceof GoneError) return json(409, { error: error.message });
      if (error instanceof InvalidError) return json(400, { error: error.message });
      log('japon storage:', error);
      return json(502, { error: 'Storage is not available' });
    }
  };

  return {
    GET: handle(async (request) => {
      const dueno = esDueno(request);
      if (!dueno) demandInvitado(request);
      const datos = (await storage.read(DATOS))?.value ?? null;
      return json(200, { datos: vistaDe(datos, dueno ? null : lugarDe(request, datos)) });
    }),

    POST: handle(async (request) => {
      const body = await readBody(request);
      if (body.type === 'sesion') return signIn(body);
      if (body.type === 'salir') return json(200, { ok: true }, setCookie('', 0));
      return esDueno(request) ? delDueno(body) : delInvitado(request, body);
    }),
  };
}
