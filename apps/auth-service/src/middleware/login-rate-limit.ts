/**
 * Login/signup rate limit — Redis when REDIS_URL is set, else in-memory (see @sabuji/shared).
 */
import type { Request } from "express";
import { expressLoginRateLimitMiddleware, resetLoginRateLimitMemory } from "@sabuji/shared/server";

function maxAttempts(): number {
  const n = parseInt(process.env.LOGIN_RATE_LIMIT_MAX || "20", 10);
  return Number.isFinite(n) && n > 0 ? n : 20;
}

function windowMs(): number {
  const min = parseInt(process.env.LOGIN_RATE_LIMIT_WINDOW_MIN || "15", 10);
  const m = Number.isFinite(min) && min > 0 ? min : 15;
  return m * 60 * 1000;
}

function getIp(req: Request): string {
  const forwarded = req.headers["x-forwarded-for"];
  if (typeof forwarded === "string") {
    const parts = forwarded.split(",").map((s) => s.trim()).filter(Boolean);
    const trustedProxyCount = parseInt(process.env.TRUSTED_PROXY_COUNT || "1", 10);
    const idx = Math.max(0, parts.length - trustedProxyCount);
    return parts[idx] || req.socket?.remoteAddress || "unknown";
  }
  if (Array.isArray(forwarded)) {
    const parts = forwarded.map((s) => s.trim()).filter(Boolean);
    const trustedProxyCount = parseInt(process.env.TRUSTED_PROXY_COUNT || "1", 10);
    const idx = Math.max(0, parts.length - trustedProxyCount);
    return parts[idx] || req.socket?.remoteAddress || "unknown";
  }
  return req.socket?.remoteAddress ?? "unknown";
}

export const loginRateLimit = expressLoginRateLimitMiddleware({
  getWindowMs: windowMs,
  getMax: maxAttempts,
  getClientIp: getIp,
});

/** Reset store (for tests only) */
export function resetLoginRateLimitStore(): void {
  resetLoginRateLimitMemory();
}
