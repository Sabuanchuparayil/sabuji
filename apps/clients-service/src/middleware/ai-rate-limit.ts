/**
 * In-memory rate limiter for AI endpoints (strategy, content, discovery, creatives).
 * Keyed by userId to prevent abuse. Per-endpoint limits.
 */
import type { Request, Response, NextFunction } from "express";

const memoryStore = new Map<string, { count: number; resetAt: number }>();

const AI_LIMITS: Record<string, { max: number; windowMs: number }> = {
  strategy: { max: 5, windowMs: 15 * 60 * 1000 },
  content: { max: 20, windowMs: 15 * 60 * 1000 },
  content_batch: { max: 5, windowMs: 15 * 60 * 1000 },
  discovery_followups: { max: 30, windowMs: 15 * 60 * 1000 },
  competitor_suggest: { max: 20, windowMs: 15 * 60 * 1000 },
  creatives_generate: { max: 10, windowMs: 15 * 60 * 1000 },
};

function envOverrideMax(): number | null {
  const raw = process.env.AI_RATE_LIMIT_MAX?.trim();
  if (!raw) return null;
  const n = parseInt(raw, 10);
  return Number.isFinite(n) && n > 0 ? n : null;
}

function envOverrideWindowMs(): number | null {
  const raw = process.env.AI_RATE_LIMIT_WINDOW_MIN?.trim();
  if (!raw) return null;
  const min = parseInt(raw, 10);
  return Number.isFinite(min) && min > 0 ? min * 60 * 1000 : null;
}

function resolvedConfig(endpoint: string): { max: number; windowMs: number } {
  const preset = AI_LIMITS[endpoint] ?? { max: 10, windowMs: 15 * 60 * 1000 };
  const max = envOverrideMax() ?? preset.max;
  const windowMs = envOverrideWindowMs() ?? preset.windowMs;
  return { max, windowMs };
}

function cleanup(): void {
  const now = Date.now();
  for (const [k, v] of memoryStore.entries()) {
    if (v.resetAt < now) memoryStore.delete(k);
  }
}

function check(identifier: string, endpoint: string): { allowed: boolean; retryAfter?: number } {
  cleanup();
  const config = resolvedConfig(endpoint);
  const key = `${identifier}:${endpoint}`;
  const entry = memoryStore.get(key);
  const now = Date.now();

  if (!entry) return { allowed: true };
  if (entry.resetAt < now) {
    memoryStore.delete(key);
    return { allowed: true };
  }
  if (entry.count >= config.max) {
    return { allowed: false, retryAfter: Math.ceil((entry.resetAt - now) / 1000) };
  }
  return { allowed: true };
}

function record(identifier: string, endpoint: string): void {
  cleanup();
  const config = resolvedConfig(endpoint);
  const key = `${identifier}:${endpoint}`;
  const now = Date.now();
  const entry = memoryStore.get(key);
  if (!entry || entry.resetAt < now) {
    memoryStore.set(key, { count: 1, resetAt: now + config.windowMs });
  } else {
    entry.count += 1;
  }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function remaining(identifier: string, endpoint: string): { remaining: number; limit: number; resetAt: number } {
  const config = resolvedConfig(endpoint);
  const key = `${identifier}:${endpoint}`;
  const entry = memoryStore.get(key);
  const now = Date.now();
  if (!entry || entry.resetAt < now) {
    return { remaining: config.max, limit: config.max, resetAt: now + config.windowMs };
  }
  return {
    remaining: Math.max(0, config.max - entry.count),
    limit: config.max,
    resetAt: entry.resetAt,
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function aiRateLimit(endpoint: string) {
  return (req: Request, res: Response, next: NextFunction) => {
    const user = (req as any).user;
    const identifier = user?.sub ?? user?.id ?? "anonymous";
    const result = check(identifier, endpoint);
    if (!result.allowed) {
      res.setHeader("Retry-After", String(result.retryAfter ?? 60));
      return res.status(429).json({
        error: "Too many AI requests. Please try again later.",
        code: "RATE_LIMIT_EXCEEDED",
        retryAfter: result.retryAfter,
      });
    }
    record(identifier, endpoint);

    const info = remaining(identifier, endpoint);
    res.setHeader("X-RateLimit-Limit", String(info.limit));
    res.setHeader("X-RateLimit-Remaining", String(info.remaining));
    res.setHeader("X-RateLimit-Reset", String(Math.ceil(info.resetAt / 1000)));

    next();
  };
}
