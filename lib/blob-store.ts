import { get, put } from "@vercel/blob";

/**
 * JSON persistence in the project's private Vercel Blob store, shared by the daily jobs
 * (flight crawl, travel advisory tracking). Vercel sets the credentials once a Blob store is
 * connected to the project: BLOB_STORE_ID together with VERCEL_OIDC_TOKEN, or the older
 * BLOB_READ_WRITE_TOKEN.
 */

export function isBlobStoreConfigured() {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID);
}

export async function readJson<T>(pathname: string): Promise<T | null> {
  const result = await get(pathname, { access: "private", useCache: false });
  if (!result || result.statusCode !== 200) return null;
  return (await new Response(result.stream).json()) as T;
}

export async function writeJson(pathname: string, data: unknown) {
  await put(pathname, JSON.stringify(data), {
    access: "private",
    contentType: "application/json",
    addRandomSuffix: false,
    allowOverwrite: true,
  });
}

/** The JSON with its ETag, for a write that must not overwrite someone else's change. */
export async function readJsonVersioned<T>(pathname: string) {
  const result = await get(pathname, { access: "private", useCache: false });
  if (!result || result.statusCode !== 200) return null;
  const data = (await new Response(result.stream).json()) as T;
  return { data, etag: result.blob.etag };
}

/**
 * Writes only if the blob is still the version read (`etag`), or, with `etag` null, if it
 * doesn't exist yet. Throws otherwise.
 */
export async function writeJsonIfUnchanged(pathname: string, data: unknown, etag: string | null) {
  await put(pathname, JSON.stringify(data), {
    access: "private",
    contentType: "application/json",
    addRandomSuffix: false,
    allowOverwrite: etag !== null,
    ...(etag ? { ifMatch: etag } : {}),
  });
}
