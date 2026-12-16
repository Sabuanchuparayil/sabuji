const RETURN_ORIGIN = "http://local";
const DEFAULT_RETURN = "/dashboard/usage";

/**
 * Only in-app dashboard paths can be Stripe return URLs. The check runs on the parsed URL, so dot segments
 * (`/dashboard/../admin`, `%2e%2e`), protocol-relative input and fragments cannot escape /dashboard.
 */
export function safeDashboardReturn(raw: unknown): string {
  if (typeof raw !== "string" || !raw.startsWith("/") || raw.length > 500 || raw.includes("\\")) {
    return DEFAULT_RETURN;
  }
  let url: URL;
  try {
    url = new URL(raw, RETURN_ORIGIN);
  } catch {
    return DEFAULT_RETURN;
  }
  if (url.origin !== RETURN_ORIGIN) return DEFAULT_RETURN;
  if (url.pathname !== "/dashboard" && !url.pathname.startsWith("/dashboard/")) return DEFAULT_RETURN;
  return `${url.pathname}${url.search}`;
}

/** Sets one query parameter on a path that already passed safeDashboardReturn. */
export function withReturnQuery(path: string, key: string, value: string): string {
  const url = new URL(path, RETURN_ORIGIN);
  url.searchParams.set(key, value);
  return `${url.pathname}${url.search}`;
}
