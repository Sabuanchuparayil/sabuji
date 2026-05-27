/** Canonical public web origin (marketing + signed-in app on the same deployment). */
export const CANONICAL_SITE_ORIGIN = "https://www.sabujipro.com" as const;

function tryOrigin(raw: string | undefined): string | null {
  if (!raw?.trim()) return null;
  const t = raw.trim().replace(/\/$/, "");
  try {
    const u = new URL(t.startsWith("http") ? t : `https://${t}`);
    return u.origin;
  } catch {
    return null;
  }
}

/**
 * Public browser origin for dashboard links, emails, invites, and OAuth defaults.
 * Prefers NEXTAUTH_URL / BASE_URL / NEXT_PUBLIC_APP_URL when they are not Railway
 * hostnames; otherwise falls back to {@link CANONICAL_SITE_ORIGIN} in production so
 * user-facing URLs stay on the custom domain even if services still use *.railway.app internally.
 */
export function publicAppOrigin(): string {
  const isProd = process.env.NODE_ENV === "production";
  const candidates = [
    tryOrigin(process.env.NEXTAUTH_URL),
    tryOrigin(process.env.BASE_URL),
    tryOrigin(process.env.NEXT_PUBLIC_APP_URL),
    tryOrigin(process.env.PORTAL_BASE_URL),
    process.env.VERCEL_URL?.trim()
      ? tryOrigin(`https://${process.env.VERCEL_URL.trim()}`)
      : null,
  ].filter((o): o is string => Boolean(o));

  for (const o of candidates) {
    if (!o.includes("railway.app") && !o.includes("railway.internal")) return o;
  }

  if (isProd) return CANONICAL_SITE_ORIGIN;

  return candidates[0] ?? "http://localhost:3000";
}
