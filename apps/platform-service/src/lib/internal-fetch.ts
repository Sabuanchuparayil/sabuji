/**
 * Wrapper around fetch for inter-service calls to /internal routes.
 * Automatically includes the x-internal-token header.
 */
export function internalFetch(url: string, init?: RequestInit): Promise<Response> {
  const token = process.env.INTERNAL_SERVICE_TOKEN;
  const headers: Record<string, string> = {
    ...(init?.headers as Record<string, string> ?? {}),
  };
  if (token) {
    headers["x-internal-token"] = token;
  }
  return fetch(url, { ...init, headers });
}
