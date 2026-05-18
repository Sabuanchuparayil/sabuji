import { baseLogger } from "./logger";

/**
 * Server-side verification for Cloudflare Turnstile tokens.
 * When TURNSTILE_SECRET_KEY is unset, verification is skipped (local/dev).
 *
 * This module is exported from `@sabuji/shared` and may be bundled for the
 * browser — do not import Node built-ins (`fs`, etc.) here.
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
  const tokenLen = typeof token === "string" ? token.length : 0;
  if (!secret) {
    return true;
  }
  if (!token || typeof token !== "string" || token.length < 10) {
    baseLogger.warn({ event: "turnstile_verify", tokenLen, reason: "missing_token" }, "security");
    return false;
  }

  try {
    const body = new URLSearchParams({ secret, response: token });
    const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body,
      signal: AbortSignal.timeout(10_000),
    });
    const data = (await res.json()) as {
      success?: boolean;
      "error-codes"?: string[];
      hostname?: string;
      action?: string;
    };
    const ok = data.success === true;
    const errorCodes = data["error-codes"] ?? [];
    if (!ok) {
      baseLogger.warn(
        { event: "turnstile_verify", tokenLen, errorCodes, hostname: data.hostname },
        "security",
      );
    }
    return ok;
  } catch (e) {
    baseLogger.warn(
      {
        event: "turnstile_verify",
        tokenLen,
        reason: "siteverify_failed",
        err: e instanceof Error ? e.message : String(e),
      },
      "security",
    );
    return false;
  }
}
