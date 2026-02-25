import { cookies } from "next/headers";
import { getBaseUrl } from "./env";

/**
 * Server-side fetch for portal API. Forwards cookies so the request is authenticated.
 * Use in portal server components when CLIENTS_SERVICE_URL is set (microservices mode).
 */
export async function portalFetch<T = unknown>(
  path: string,
  opts?: { method?: string; body?: string }
): Promise<T> {
  const cookieStore = await cookies();
  const cookieHeader = cookieStore
    .getAll()
    .map((c) => `${c.name}=${c.value}`)
    .join("; ");
  const base = getBaseUrl();
  const res = await fetch(`${base}/api/portal${path}`, {
    method: opts?.method ?? "GET",
    headers: cookieHeader ? { cookie: cookieHeader } : {},
    body: opts?.body,
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Portal API error: ${res.status}`);
  return res.json() as Promise<T>;
}
