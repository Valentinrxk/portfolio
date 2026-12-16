const MAX_ITEMS = 1000;
const ID = /^[a-f0-9]{16}$/;
const DATE = /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})?)?$/;
// longest value for each text field; company and title cannot be empty
const TEXT = { company: 200, title: 300, location: 200, date: 40, track: 40, url: 2048, todo: 1000 };
const REQUIRED = new Set(['company', 'title', 'url']);

export class InvalidError extends Error {}

const fail = (message) => {
  throw new InvalidError(message);
};

export const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);

function isHttps(value) {
  try {
    return new URL(value).protocol === 'https:';
  } catch {
    return false;
  }
}

function parseItem(raw, index, seen) {
  const at = `items[${index}]`;
  if (!isObject(raw)) fail(`${at} must be an object`);
  if (typeof raw.id !== 'string' || !ID.test(raw.id)) fail(`${at}.id must be 16 lowercase hex characters`);
  if (seen.has(raw.id)) fail(`${at}.id is repeated`);
  seen.add(raw.id);
  if (raw.state !== 'pending' && raw.state !== 'sent') fail(`${at}.state must be "pending" or "sent"`);

  const item = { id: raw.id, state: raw.state };
  for (const [field, max] of Object.entries(TEXT)) {
    const value = raw[field] ?? '';
    if (typeof value !== 'string') fail(`${at}.${field} must be a string`);
    item[field] = value.trim();
    if (item[field].length > max) fail(`${at}.${field} is longer than ${max} characters`);
    if (!item[field] && REQUIRED.has(field)) fail(`${at}.${field} is required`);
  }
  if (!isHttps(item.url)) fail(`${at}.url must be an https address`);
  if (item.date && !(DATE.test(item.date) && Date.parse(item.date))) fail(`${at}.date must be an ISO date`);
  return item;
}

export function parseItems(body) {
  if (!Array.isArray(body.items)) fail('items must be an array');
  if (body.items.length > MAX_ITEMS) fail(`items holds more than ${MAX_ITEMS} entries`);
  const seen = new Set();
  return body.items.map((raw, index) => parseItem(raw, index, seen));
}

export function parseMark({ id, state }) {
  if (typeof id !== 'string' || !ID.test(id)) fail('id must be 16 lowercase hex characters');
  if (state !== 'sent' && state !== 'dismissed' && state !== null) fail('state must be "sent", "dismissed" or null');
  return { id, state };
}

