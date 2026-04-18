/**
 * Server-side verification for Cloudflare Turnstile tokens.
 * When TURNSTILE_SECRET_KEY is unset, verification is skipped (local/dev).
 *
 * @param secretKeyOverride  Optional pre-resolved secret key (e.g. from
 *                           `resolveSetting("TURNSTILE_SECRET_KEY")`). When
 *                           provided, takes precedence over process.env so the
 *                           admin-panel value is honoured without restarting.
 */
export async function verifyTurnstile(
  token: string | undefined,
  secretKeyOverride?: string | null,
): Promise<boolean> {
  const secret = secretKeyOverride?.trim() || process.env.TURNSTILE_SECRET_KEY?.trim();
  if (!secret) return true;
  if (!token || typeof token !== "string" || token.length < 10) return false;

  try {
    const body = new URLSearchParams({ secret, response: token });
    const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body,
      signal: AbortSignal.timeout(10_000),
    });
    const data = (await res.json()) as { success?: boolean };
    return data.success === true;
  } catch {
    return false;
  }
}
