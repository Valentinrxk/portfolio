import { ConflictError } from '../api/_lib/storage.js';

/** Same contract as the blob storage, in memory. For tests and local use. */
export function createMemoryStorage() {
  const docs = new Map();
  let tag = 0;
  return {
    writes: 0,
    async read(path) {
      const doc = docs.get(path);
      return doc ? { value: JSON.parse(doc.body), etag: doc.etag } : null;
    },
    async write(path, value, etag) {
      const current = docs.get(path);
      if (etag === null ? current : current?.etag !== etag) throw new ConflictError();
      docs.set(path, { body: JSON.stringify(value), etag: `"${++tag}"` });
      this.writes++;
    },
  };
}
