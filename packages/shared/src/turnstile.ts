import { appendFileSync } from "node:fs";
import { baseLogger } from "./logger";

const DEBUG_LOG_PATH =
  "/Users/sabuj/Desktop/Social media manager-SabuJi/Sabuji/.cursor/debug-071f74.log";

function agentDebugLog(payload: Record<string, unknown>): void {
  const line = JSON.stringify({
    sessionId: "071f74",
    timestamp: Date.now(),
    ...payload,
  });
  try {
    appendFileSync(DEBUG_LOG_PATH, line + "\n");
  } catch {
    /* ignore when path unavailable (e.g. Railway container) */
  }
}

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
  const tokenLen = typeof token === "string" ? token.length : 0;
  if (!secret) {
    // #region agent log
    agentDebugLog({
      hypothesisId: "C",
      location: "turnstile.ts:verifyTurnstile",
      message: "verify skipped — no secret configured",
      data: { tokenLen },
    });
    // #endregion
    return true;
  }
  if (!token || typeof token !== "string" || token.length < 10) {
    // #region agent log
    agentDebugLog({
      hypothesisId: "A",
      location: "turnstile.ts:verifyTurnstile",
      message: "verify rejected — missing or short token",
      data: { tokenLen },
    });
    // #endregion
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
    // #region agent log
    agentDebugLog({
      hypothesisId: ok ? "B" : "B,C,D",
      location: "turnstile.ts:verifyTurnstile",
      message: "siteverify result",
      data: {
        tokenLen,
        ok,
        errorCodes,
        hostname: data.hostname ?? null,
        action: data.action ?? null,
        httpStatus: res.status,
        secretConfigured: true,
        secretSource: secretKeyOverride ? "override" : "env",
      },
    });
    // #endregion
    if (!ok) {
      baseLogger.warn(
        { event: "turnstile_verify", tokenLen, errorCodes, hostname: data.hostname },
        "security",
      );
    }
    return ok;
  } catch (e) {
    // #region agent log
    agentDebugLog({
      hypothesisId: "B",
      location: "turnstile.ts:verifyTurnstile",
      message: "siteverify fetch threw",
      data: { tokenLen, err: e instanceof Error ? e.message : String(e) },
    });
    // #endregion
    return false;
  }
}
