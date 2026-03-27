const INTERNAL_FETCH_TIMEOUT_MS = 8000;

/**
 * Wrapper around fetch for inter-service calls to /internal routes.
 * Automatically includes the x-internal-token header.
 * Uses an 8s timeout unless the caller passes a different AbortSignal.
 */
export function internalFetch(url: string, init?: RequestInit): Promise<Response> {
  const token = process.env.INTERNAL_SERVICE_TOKEN?.trim();
  const headers: Record<string, string> = {
    ...(init?.headers as Record<string, string> ?? {}),
  };
  if (token) {
    headers["x-internal-token"] = token;
  }
  const signal = init?.signal ?? AbortSignal.timeout(INTERNAL_FETCH_TIMEOUT_MS);
  return fetch(url, { ...init, headers, signal });
}
