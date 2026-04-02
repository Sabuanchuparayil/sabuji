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
