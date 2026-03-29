/**
 * In-memory rate limiter for login/signup to prevent brute force.
 * Keyed by IP address.
 */
import type { Request, Response, NextFunction } from "express";

const store = new Map<string, { count: number; resetAt: number }>();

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

function cleanup(): void {
  const now = Date.now();
  for (const [k, v] of store.entries()) {
    if (v.resetAt < now) store.delete(k);
  }
}

export function loginRateLimit(req: Request, res: Response, next: NextFunction): void {
  cleanup();
  const ip = getIp(req);
  const entry = store.get(ip);
  const now = Date.now();

  const win = windowMs();
  const max = maxAttempts();
  if (!entry || entry.resetAt < now) {
    store.set(ip, { count: 1, resetAt: now + win });
    return next();
  }
  if (entry.count >= max) {
    res.setHeader("Retry-After", String(Math.ceil((entry.resetAt - now) / 1000)));
    res.status(429).json({
      error: "Too many login attempts. Please try again later.",
      code: "RATE_LIMIT_EXCEEDED",
      retryAfter: Math.ceil((entry.resetAt - now) / 1000),
    });
    return;
  }
  entry.count += 1;
  next();
}

/** Reset store (for tests only) */
export function resetLoginRateLimitStore(): void {
  store.clear();
}
