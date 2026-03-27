const TIMEOUT_MS = 8000;

export function internalFetch(url: string, init?: RequestInit): Promise<Response> {
  const token = process.env.INTERNAL_SERVICE_TOKEN?.trim();
  const headers: Record<string, string> = {
    ...(init?.headers as Record<string, string> ?? {}),
  };
  if (token) headers["x-internal-token"] = token;
  const signal = init?.signal ?? AbortSignal.timeout(TIMEOUT_MS);
  return fetch(url, { ...init, headers, signal });
}
