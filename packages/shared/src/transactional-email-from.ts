/**
 * Fallback "From" when platform `EMAIL_FROM` setting and `EMAIL_FROM` env are unset.
 * Returns empty string if nothing configured — callers must not send without a valid From
 * (configure `EMAIL_FROM`, `NEUTRAL_EMAIL_FROM`, or platform admin EMAIL_FROM).
 */
export function defaultTransactionalFromHeader(): string {
  return (
    process.env.NEUTRAL_EMAIL_FROM?.trim() ||
    process.env.DEFAULT_EMAIL_FROM?.trim() ||
    ""
  );
}

/** Parse `Display Name <email>` or a bare address. */
export function parseEmailFromHeader(raw: string): { email: string; name?: string } {
  const match = raw.trim().match(/^(.+?)\s*<([^>]+)>$/);
  if (match) return { name: match[1].trim().replace(/^["']|["']$/g, ""), email: match[2].trim() };
  return { email: raw.trim() };
}

/**
 * Normalize a From header. Strips an accidental `www.` on the mailbox domain
 * (`noreply@www.example.com` → `noreply@example.com`) which mail APIs reject.
 */
export function sanitizeTransactionalFrom(raw: string | null | undefined): string {
  const s = (raw ?? "").trim();
  if (!s) return "";
  return s.replace(/@www\./gi, "@");
}
