/**
 * BFF proxy: forward API requests to Auth, Platform, or Clients service with JWT.
 * Use with getToken() from cookie or session.
 * In production all service URLs must be set (no localhost).
 */
import { getServiceBaseUrl as getUrl, type ServiceName } from "./env";

export type { ServiceName };

export function getServiceBaseUrl(service: ServiceName): string {
  return getUrl(service);
}

export async function proxyToService(
  service: ServiceName,
  path: string,
  init: RequestInit & { token?: string | null }
): Promise<Response> {
  const base = getServiceBaseUrl(service);
  const url = path.startsWith("/") ? `${base}${path}` : `${base}/${path}`;
  const { token, ...rest } = init;
  const headers = new Headers(rest.headers as HeadersInit);
  if (token) headers.set("Authorization", `Bearer ${token}`);
  if (!headers.has("Content-Type") && rest.body && typeof rest.body === "string") {
    headers.set("Content-Type", "application/json");
  }
  const signal = rest.signal ?? AbortSignal.timeout(30_000);
  return fetch(url, { ...rest, headers, signal });
}
