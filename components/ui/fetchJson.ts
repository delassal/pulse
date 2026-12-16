import type { ApiError } from "@/types";

/** JSON from one of the internal API routes; throws with the route's own error message. */
export async function fetchJson<T extends object>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, init);
  const body = (await response.json()) as T | ApiError;
  if (!response.ok || "error" in body) {
    throw new Error((body as ApiError).error ?? `Request failed (HTTP ${response.status})`);
  }
  return body;
}
