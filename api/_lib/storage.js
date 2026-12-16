// Two documents, one per writer: the list is replaced from outside, the marks
// come from the page. Kept apart, neither can overwrite the other.
export const ITEMS = 'panel/items.json';
export const MARKS = 'panel/marks.json';

const TIMEOUT = 15_000;

/** Someone else wrote the document since it was read. */
export class ConflictError extends Error {}

/**
 * JSON documents in a private Vercel Blob store.
 * `read` answers null only when the document does not exist; any other problem throws.
 * `write` takes the ETag that was read, null to create, or nothing to overwrite.
 */
export function createBlobStorage({ get, put, BlobPreconditionFailedError }) {
  const load = (path) =>
    get(path, {
      access: 'private',
      useCache: false,
      // a compressed answer carries a weak ETag, which ifMatch does not take
      headers: { 'accept-encoding': 'identity' },
      abortSignal: AbortSignal.timeout(TIMEOUT),
    });

  return {
    async read(path) {
      const found = await load(path);
      if (!found) return null;
      const etag = found.blob.etag.replace(/^W\//, '');
      if (!etag) throw new Error(`No ETag for ${path}`);
      return { value: JSON.parse(await new Response(found.stream).text()), etag };
    },

    async write(path, value, etag) {
      try {
        await put(path, JSON.stringify(value), {
          access: 'private',
          contentType: 'application/json',
          addRandomSuffix: false,
          allowOverwrite: etag !== null,
          ...(etag ? { ifMatch: etag } : {}),
          cacheControlMaxAge: 60,
          abortSignal: AbortSignal.timeout(TIMEOUT),
        });
      } catch (error) {
        if (error instanceof BlobPreconditionFailedError) throw new ConflictError();
        // the SDK has no specific error for "already exists" when creating
        if (etag === null) {
          const found = await load(path).catch(() => null);
          if (found) {
            await found.stream?.cancel();
            throw new ConflictError();
          }
        }
        throw error;
      }
    },
  };
}
