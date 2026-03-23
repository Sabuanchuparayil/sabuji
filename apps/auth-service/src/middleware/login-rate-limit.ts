/**
 * In-memory rate limiter for login/signup to prevent brute force.
 * Keyed by IP address.
 */
import type { Request, Response, NextFunction } from "express";

const store = new Map<string, { count: number; resetAt: number }>();
const MAX_ATTEMPTS = 20;
const WINDOW_MS = 15 * 60 * 1000; // 15 min

function getIp(req: Request): string {
  const forwarded = req.headers["x-forwarded-for"];
  if (typeof forwarded === "string") return forwarded.split(",")[0].trim();
  if (Array.isArray(forwarded)) return forwarded[0]?.trim() ?? "unknown";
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

  if (!entry || entry.resetAt < now) {
    store.set(ip, { count: 1, resetAt: now + WINDOW_MS });
    return next();
  }
  if (entry.count >= MAX_ATTEMPTS) {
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
