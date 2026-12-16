// Shared fetch for the macro sources: a time limit per request, so one hanging source can't
// hold up the whole payload, and one retry when the connection itself fails.

// The sources normally answer in well under a second.
const TIMEOUT_MS = 12_000;

export async function fetchSource(url: string, init: RequestInit = {}): Promise<Response> {
  const attempt = () =>
    fetch(url, { cache: "no-store", ...init, signal: AbortSignal.timeout(TIMEOUT_MS) });

  try {
    return await attempt();
  } catch (error) {
    // A source that just used up the whole time limit won't get a second one.
    if (error instanceof Error && error.name === "TimeoutError") throw error;
    return attempt();
  }
}

/** Error text for the logs; fetch hides the actual reason (e.g. ECONNRESET) in `cause`. */
export function describeError(error: unknown): string {
  if (!(error instanceof Error)) return String(error);
  const cause = error.cause as { code?: string; message?: string } | undefined;
  const detail = cause?.code ?? cause?.message;
  return detail ? `${error.message} (${detail})` : error.message;
}
