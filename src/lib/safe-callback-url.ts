/**
 * Validates a post-login redirect path or same-origin URL.
 * Prevents open redirects and /api routes.
 */
export function getSafeCallbackUrl(raw: string | null | undefined): string {
  if (!raw || typeof raw !== "string" || !raw.trim()) return "/dashboard";
  const t = raw.trim();

  if (typeof window === "undefined" && t.includes("://")) return "/dashboard";

  try {
    const origin = typeof window !== "undefined" ? window.location.origin : "";
    const url = new URL(t, origin || "http://localhost");
    if (origin && url.origin !== new URL(origin).origin) return "/dashboard";
    if (!url.pathname.startsWith("/") || url.pathname.startsWith("//")) return "/dashboard";
    if (url.pathname.startsWith("/api/")) return "/dashboard";
    return url.pathname + url.search;
  } catch {
    return "/dashboard";
  }
}

/** For SSR / non-window callers: validate a path-only string. */
export function isSafeInternalPath(p: string | null | undefined): boolean {
  if (!p || typeof p !== "string") return false;
  const t = p.trim();
  const lower = t.toLowerCase();
  if (lower.startsWith("javascript:") || lower.startsWith("data:") || lower.startsWith("vbscript:") || lower.startsWith("blob:")) return false;
  return t.startsWith("/") && !t.startsWith("//") && !t.startsWith("/api/");
}
