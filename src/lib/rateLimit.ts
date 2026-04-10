/**
 * Hybrid rate limiter: uses Upstash Redis when configured, falls back to in-memory.
 *
 * Set UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN env vars to enable Redis.
 * Without them, uses a Map-based in-memory store (fine for single-instance deployments).
 */

import { Ratelimit } from '@upstash/ratelimit';
import { Redis } from '@upstash/redis';

// ─── Configuration ────────────────────────────────────────────────────────────

interface RateLimitConfig {
  windowMs: number;
  maxAttempts: number;
}

const DEFAULT_CONFIG: RateLimitConfig = {
  windowMs: 15 * 60 * 1000, // 15 minutes
  maxAttempts: 10,
};

const ENDPOINT_CONFIGS: Record<string, RateLimitConfig> = {
  login:  { windowMs: 15 * 60 * 1000, maxAttempts: 20 },
  signup: { windowMs: 60 * 60 * 1000, maxAttempts: 5 },
  forgot: { windowMs: 60 * 60 * 1000, maxAttempts: 5 },
  invite_accept: { windowMs: 60 * 60 * 1000, maxAttempts: 20 },
  social: { windowMs: 60 * 1000, maxAttempts: 120 },
  billing: { windowMs: 60 * 60 * 1000, maxAttempts: 10 },
};

function getEndpointConfig(suffix: string): RateLimitConfig {
  const base = ENDPOINT_CONFIGS[suffix] || DEFAULT_CONFIG;
  if (suffix === "login" && process.env.BFF_RATE_LIMIT_LOGIN_MAX?.trim()) {
    const m = parseInt(process.env.BFF_RATE_LIMIT_LOGIN_MAX, 10);
    if (Number.isFinite(m) && m > 0) return { ...base, maxAttempts: m };
  }
  if (suffix === "social" && process.env.BFF_RATE_LIMIT_SOCIAL_MAX?.trim()) {
    const m = parseInt(process.env.BFF_RATE_LIMIT_SOCIAL_MAX, 10);
    if (Number.isFinite(m) && m > 0) return { ...base, maxAttempts: m };
  }
  return base;
}

if (
  process.env.NODE_ENV === "production" &&
  !process.env.UPSTASH_REDIS_REST_URL
) {
  console.warn(
    "WARN: UPSTASH_REDIS_REST_URL not set — rate limiting uses in-memory store. " +
    "This does not work correctly behind multiple instances. " +
    "Set UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN for production."
  );
}

// ─── Redis-backed limiter (Upstash) ───────────────────────────────────────────

let redisLimiters: Map<string, Ratelimit> | null = null;

function getRedisLimiter(suffix: string): Ratelimit | null {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) return null;

  if (!redisLimiters) redisLimiters = new Map();

  const cached = redisLimiters.get(suffix);
  if (cached) return cached;

  const config = getEndpointConfig(suffix || "");
  const windowSec = Math.ceil(config.windowMs / 1000);

  const limiter = new Ratelimit({
    redis: new Redis({ url, token }),
    limiter: Ratelimit.slidingWindow(config.maxAttempts, `${windowSec} s`),
    prefix: `sabuji_rl:${suffix}`,
    analytics: true,
  });

  redisLimiters.set(suffix, limiter);
  return limiter;
}

// ─── In-memory fallback ───────────────────────────────────────────────────────

const memoryStore = new Map<string, { count: number; resetAt: number }>();

function memoryGetKey(ip: string, suffix?: string): string {
  return suffix ? `${ip}:${suffix}` : ip;
}

function memoryCleanup(): void {
  const now = Date.now();
  for (const [k, v] of memoryStore.entries()) {
    if (v.resetAt < now) memoryStore.delete(k);
  }
}

function memoryCheck(ip: string, suffix?: string): { allowed: boolean; retryAfter?: number } {
  memoryCleanup();
  const key = memoryGetKey(ip, suffix);
  const config = getEndpointConfig(suffix || "");
  const entry = memoryStore.get(key);
  const now = Date.now();

  if (!entry) return { allowed: true };
  if (entry.resetAt < now) {
    memoryStore.delete(key);
    return { allowed: true };
  }
  if (entry.count >= config.maxAttempts) {
    return { allowed: false, retryAfter: Math.ceil((entry.resetAt - now) / 1000) };
  }
  return { allowed: true };
}

function memoryRecord(ip: string, suffix?: string): void {
  const key = memoryGetKey(ip, suffix);
  const config = getEndpointConfig(suffix || "");
  const now = Date.now();
  const entry = memoryStore.get(key);
  if (!entry || entry.resetAt < now) {
    memoryStore.set(key, { count: 1, resetAt: now + config.windowMs });
  } else {
    entry.count += 1;
  }
}

// ─── Public API (auto-selects Redis or memory) ────────────────────────────────

export async function checkRateLimitAsync(
  ip: string,
  suffix?: string
): Promise<{ allowed: boolean; retryAfter?: number }> {
  const redisLimiter = getRedisLimiter(suffix || '');
  if (redisLimiter) {
    const result = await redisLimiter.limit(ip);
    if (!result.success) {
      const retryAfter = Math.ceil((result.reset - Date.now()) / 1000);
      return { allowed: false, retryAfter: Math.max(retryAfter, 1) };
    }
    return { allowed: true };
  }
  // Fallback to in-memory: check first, then record this attempt if allowed
  const result = memoryCheck(ip, suffix);
  if (result.allowed) memoryRecord(ip, suffix);
  return result;
}

/**
 * Synchronous check + record (for backward compat with existing code).
 * Uses in-memory store only. For Redis use checkRateLimitAsync().
 * When allowed, records this attempt so the limit is enforced.
 */
export function checkRateLimit(ip: string, suffix?: string): { allowed: boolean; retryAfter?: number } {
  const result = memoryCheck(ip, suffix);
  if (result.allowed) memoryRecord(ip, suffix);
  return result;
}

export function recordAttempt(ip: string, suffix?: string): void {
  memoryRecord(ip, suffix);
}

/**
 * Whether we trust X-Forwarded-For for the client IP (first hop = original client).
 * On Railway/Vercel the edge sets these; without this, IP often becomes "unknown" and
 * every user shares one login rate-limit bucket → 429 for everyone.
 */
function trustForwardedChain(): boolean {
  return (
    process.env.TRUSTED_PROXY === '1' ||
    process.env.TRUSTED_PROXY === 'true' ||
    Boolean(process.env.RAILWAY_ENVIRONMENT) ||
    process.env.VERCEL === '1'
  );
}

/**
 * Get client IP for rate limiting behind reverse proxies (Railway, Vercel, nginx).
 * Prefer x-real-ip, then first address in x-forwarded-for (original client).
 */
export function getClientIp(request: Request): string {
  const real = request.headers.get('x-real-ip')?.trim();
  if (real) return real;

  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded && trustForwardedChain()) {
    const parts = forwarded.split(',').map((s) => s.trim()).filter(Boolean);
    const client = parts[0];
    if (client) return client;
  }

  return 'unknown';
}
