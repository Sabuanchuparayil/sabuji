/**
 * Plan-aware in-memory rate limiter for AI endpoints.
 * Keyed by userId, with per-plan limits that scale with subscription tier.
 */
import type { Request, Response, NextFunction } from "express";

const memoryStore = new Map<string, { count: number; resetAt: number }>();

const PLAN_RATE_LIMITS: Record<string, Record<string, number>> = {
  launch:     { strategy: 3, content: 10, content_batch: 2, creatives_generate: 3, video_generate: 2, discovery_followups: 10, competitor_suggest: 5 },
  pro:        { strategy: 5, content: 20, content_batch: 5, creatives_generate: 10, video_generate: 5, discovery_followups: 30, competitor_suggest: 20 },
  growth:     { strategy: 7, content: 25, content_batch: 7, creatives_generate: 12, video_generate: 7, discovery_followups: 40, competitor_suggest: 25 },
  scale:      { strategy: 10, content: 30, content_batch: 10, creatives_generate: 15, video_generate: 10, discovery_followups: 50, competitor_suggest: 30 },
  enterprise: { strategy: 50, content: 100, content_batch: 50, creatives_generate: 50, video_generate: 30, discovery_followups: 100, competitor_suggest: 100 },
};

const DEFAULT_LIMITS: Record<string, number> = {
  strategy: 5,
  content: 20,
  content_batch: 5,
  discovery_followups: 30,
  competitor_suggest: 20,
  creatives_generate: 10,
  video_generate: 5,
};

const DEFAULT_WINDOW_MS = 15 * 60 * 1000;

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

function resolvedConfig(endpoint: string, plan?: string): { max: number; windowMs: number } {
  const windowMs = envOverrideWindowMs() ?? DEFAULT_WINDOW_MS;
  const envMax = envOverrideMax();
  if (envMax) return { max: envMax, windowMs };

  const tier = plan?.toLowerCase() ?? "pro";
  const planLimits = PLAN_RATE_LIMITS[tier];
  if (planLimits && planLimits[endpoint] != null) {
    return { max: planLimits[endpoint], windowMs };
  }

  return { max: DEFAULT_LIMITS[endpoint] ?? 10, windowMs };
}

function cleanup(): void {
  const now = Date.now();
  for (const [k, v] of memoryStore.entries()) {
    if (v.resetAt < now) memoryStore.delete(k);
  }
}

function check(identifier: string, endpoint: string, plan?: string): { allowed: boolean; retryAfter?: number } {
  cleanup();
  const config = resolvedConfig(endpoint, plan);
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

function record(identifier: string, endpoint: string, plan?: string): void {
  cleanup();
  const config = resolvedConfig(endpoint, plan);
  const key = `${identifier}:${endpoint}`;
  const now = Date.now();
  const entry = memoryStore.get(key);
  if (!entry || entry.resetAt < now) {
    memoryStore.set(key, { count: 1, resetAt: now + config.windowMs });
  } else {
    entry.count += 1;
  }
}

function remaining(identifier: string, endpoint: string, plan?: string): { remaining: number; limit: number; resetAt: number } {
  const config = resolvedConfig(endpoint, plan);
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

export function aiRateLimit(endpoint: string) {
  return (req: Request, res: Response, next: NextFunction) => {
    const user = (req as any).user;
    const identifier = user?.sub ?? user?.id ?? "anonymous";
    const plan: string | undefined = user?.plan ?? user?.agencyPlan;

    const result = check(identifier, endpoint, plan);
    if (!result.allowed) {
      res.setHeader("Retry-After", String(result.retryAfter ?? 60));
      return res.status(429).json({
        error: "Too many AI requests. Please try again later.",
        code: "RATE_LIMIT_EXCEEDED",
        retryAfter: result.retryAfter,
      });
    }
    record(identifier, endpoint, plan);

    const info = remaining(identifier, endpoint, plan);
    res.setHeader("X-RateLimit-Limit", String(info.limit));
    res.setHeader("X-RateLimit-Remaining", String(info.remaining));
    res.setHeader("X-RateLimit-Reset", String(Math.ceil(info.resetAt / 1000)));

    next();
  };
}
