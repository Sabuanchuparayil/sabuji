import type { Request } from "express";
import Redis from "ioredis";
import { baseLogger } from "./logger";

/** Redis key prefix for all rate limit keys */
const RL_PREFIX = "sabuji:rl";

let redisClient: Redis | null | undefined;

function getRedis(): Redis | null {
  if (redisClient !== undefined) return redisClient;
  const url = process.env.REDIS_URL?.trim();
  if (!url) {
    redisClient = null;
    return null;
  }
  try {
    const client = new Redis(url, { maxRetriesPerRequest: 2, enableOfflineQueue: false });
    client.on("error", (err) => {
      baseLogger.warn({ err: err.message, module: "rate-limit" }, "redis_connection_error");
    });
    client.on("reconnecting", (ms: number) => {
      baseLogger.info({ delayMs: ms, module: "rate-limit" }, "redis_reconnecting");
    });
    redisClient = client;
    return client;
  } catch {
    redisClient = null;
    return null;
  }
}

/** True when REDIS_URL is set and the client was created (horizontal-safe limits). */
export function isRedisRateLimitEnabled(): boolean {
  return getRedis() !== null;
}

/**
 * Default client IP: first hop in X-Forwarded-For when trust proxy is configured,
 * else socket address (matches typical Express + trust proxy setups).
 */
export function defaultRateLimitClientIp(req: Request): string {
  const xf = req.headers["x-forwarded-for"];
  if (typeof xf === "string") {
    const first = xf.split(",")[0]?.trim();
    if (first) return first;
  }
  return req.socket?.remoteAddress || "unknown";
}

const SLIDING_LUA = `
redis.call('ZREMRANGEBYSCORE', KEYS[1], '-inf', ARGV[1])
redis.call('ZADD', KEYS[1], ARGV[2], ARGV[3])
local c = redis.call('ZCARD', KEYS[1])
redis.call('PEXPIRE', KEYS[1], ARGV[4])
if c > tonumber(ARGV[5]) then
  redis.call('ZREM', KEYS[1], ARGV[3])
  return 0
end
return 1
`;

const FIXED_LUA = `
local n = redis.call('INCR', KEYS[1])
if n == 1 then
  redis.call('PEXPIRE', KEYS[1], ARGV[1])
end
if n > tonumber(ARGV[2]) then
  return 0
end
return 1
`;

async function redisSlidingAllow(fullKey: string, windowMs: number, max: number): Promise<boolean> {
  const r = getRedis();
  if (!r) return true;
  const now = Date.now();
  const min = now - windowMs;
  const member = `${now}:${Math.random().toString(36).slice(2)}`;
  const ok = (await r.eval(
    SLIDING_LUA,
    1,
    `${RL_PREFIX}:sw:${fullKey}`,
    min,
    now,
    member,
    windowMs + 10_000,
    max
  )) as number;
  return ok === 1;
}

async function redisFixedAllow(fullKey: string, windowMs: number, max: number): Promise<boolean> {
  const r = getRedis();
  if (!r) return true;
  const ok = (await r.eval(FIXED_LUA, 1, `${RL_PREFIX}:fw:${fullKey}`, windowMs, max)) as number;
  return ok === 1;
}

function cleanupSlidingMap(store: Map<string, number[]>, maxSize: number, windowMs: number): void {
  const now = Date.now();
  const cutoff = now - windowMs;
  for (const [k, arr] of store) {
    const filtered = arr.filter((t) => t > cutoff);
    if (filtered.length === 0) store.delete(k);
    else store.set(k, filtered);
  }
  if (store.size > maxSize) {
    const excess = store.size - maxSize;
    const iter = store.keys();
    for (let i = 0; i < excess; i++) {
      const next = iter.next();
      if (!next.done) store.delete(next.value);
    }
  }
}

function memorySlidingAllow(
  store: Map<string, number[]>,
  key: string,
  windowMs: number,
  max: number,
  cleanupEveryMs: number,
  maxMapSize: number,
  lastCleanup: { v: number }
): boolean {
  const now = Date.now();
  if (now - lastCleanup.v >= cleanupEveryMs) {
    lastCleanup.v = now;
    cleanupSlidingMap(store, maxMapSize, windowMs);
  }
  const windowStart = now - windowMs;
  let arr = store.get(key) ?? [];
  arr = arr.filter((t) => t > windowStart);
  if (arr.length >= max) {
    store.set(key, arr);
    return false;
  }
  arr.push(now);
  store.set(key, arr);
  return true;
}

function memoryFixedAllow(store: Map<string, { count: number; resetAt: number }>, key: string, windowMs: number, max: number): boolean {
  const now = Date.now();
  if (store.size > 2000) {
    for (const [k, v] of store) {
      if (v.resetAt <= now) store.delete(k);
    }
  }
  const entry = store.get(key);
  if (entry && entry.resetAt > now) {
    if (entry.count >= max) return false;
    entry.count++;
    return true;
  }
  store.set(key, { count: 1, resetAt: now + windowMs });
  return true;
}

// ─── Express middleware (fixed window): platform / social ─────────────────────

const expressMemoryFixed = new Map<string, { count: number; resetAt: number }>();

export function expressRateLimitMiddleware(opts: {
  windowMs: number;
  max: number;
  keyPrefix: string;
  getClientIp?: (req: Request) => string;
}): (req: Request, res: import("express").Response, next: import("express").NextFunction) => void {
  const getIp = opts.getClientIp ?? defaultRateLimitClientIp;

  return (req, res, next): void => {
    const ip = getIp(req);
    const key = `${opts.keyPrefix}:${ip}`;
    const r = getRedis();

    if (!r) {
      if (!memoryFixedAllow(expressMemoryFixed, key, opts.windowMs, opts.max)) {
        res.status(429).json({ error: "Too many requests, please try again later" });
        return;
      }
      next();
      return;
    }

    void (async () => {
      try {
        const allowed = await redisFixedAllow(key, opts.windowMs, opts.max);
        if (!allowed) {
          res.status(429).json({ error: "Too many requests, please try again later" });
          return;
        }
        next();
      } catch {
        if (!memoryFixedAllow(expressMemoryFixed, key, opts.windowMs, opts.max)) {
          if (!res.headersSent) res.status(429).json({ error: "Too many requests, please try again later" });
          return;
        }
        next();
      }
    })();
  };
}

// ─── Login-style limiter (fixed window, configurable IP resolver) ─────────────

const loginMemory = new Map<string, { count: number; resetAt: number }>();

export function expressLoginRateLimitMiddleware(opts: {
  getWindowMs: () => number;
  getMax: () => number;
  getClientIp: (req: Request) => string;
}): (req: Request, res: import("express").Response, next: import("express").NextFunction) => void {
  return (req, res, next): void => {
    const windowMs = opts.getWindowMs();
    const max = opts.getMax();
    const ip = opts.getClientIp(req);
    const key = `login:${ip}`;
    const r = getRedis();

    if (!r) {
      if (!memoryFixedAllow(loginMemory, key, windowMs, max)) {
        const entry = loginMemory.get(key);
        const resetAt = entry?.resetAt ?? Date.now() + windowMs;
        const retry = Math.ceil((resetAt - Date.now()) / 1000);
        res.setHeader("Retry-After", String(Math.max(1, retry)));
        res.status(429).json({
          error: "Too many login attempts. Please try again later.",
          code: "RATE_LIMIT_EXCEEDED",
          retryAfter: Math.max(1, retry),
        });
        return;
      }
      next();
      return;
    }

    void (async () => {
      try {
        const allowed = await redisFixedAllow(key, windowMs, max);
        if (!allowed) {
          res.setHeader("Retry-After", String(Math.ceil(windowMs / 1000)));
          res.status(429).json({
            error: "Too many login attempts. Please try again later.",
            code: "RATE_LIMIT_EXCEEDED",
            retryAfter: Math.ceil(windowMs / 1000),
          });
          return;
        }
        next();
      } catch {
        if (!memoryFixedAllow(loginMemory, key, windowMs, max)) {
          if (!res.headersSent) {
            res.setHeader("Retry-After", "60");
            res.status(429).json({
              error: "Too many login attempts. Please try again later.",
              code: "RATE_LIMIT_EXCEEDED",
              retryAfter: 60,
            });
          }
          return;
        }
        next();
      }
    })();
  };
}

/** Test helper: clear in-memory login buckets */
export function resetLoginRateLimitMemory(): void {
  loginMemory.clear();
}

// ─── Teaser / public sliding window (clients-service public routes) ───────────

const teaserMemory = new Map<string, number[]>();
const teaserCleanup = { v: 0 };

export async function checkTeaserRateLimit(ip: string, windowMs: number, max: number): Promise<boolean> {
  const key = `teaser:${ip}`;
  const r = getRedis();
  if (r) {
    try {
      return redisSlidingAllow(key, windowMs, max);
    } catch {
      return memorySlidingAllow(teaserMemory, key, windowMs, max, 60_000, 10_000, teaserCleanup);
    }
  }
  return memorySlidingAllow(teaserMemory, key, windowMs, max, 60_000, 10_000, teaserCleanup);
}

// ─── Pulse leads public (three sliding windows) ───────────────────────────────

const pulseIpMemory = new Map<string, number[]>();
const pulseChatMemory = new Map<string, number[]>();
const pulseConfirmMemory = new Map<string, number[]>();
const pulseIpCleanup = { v: 0 };
const pulseChatCleanup = { v: 0 };
const pulseConfirmCleanup = { v: 0 };

export async function checkPulseLeadIpRateLimit(ip: string): Promise<boolean> {
  const windowMs = 60 * 60 * 1000;
  const max = 5;
  const r = getRedis();
  if (r) {
    try {
      return redisSlidingAllow(`pulse-ip:${ip}`, windowMs, max);
    } catch {
      return memorySlidingAllow(pulseIpMemory, ip, windowMs, max, 60_000, 10_000, pulseIpCleanup);
    }
  }
  return memorySlidingAllow(pulseIpMemory, ip, windowMs, max, 60_000, 10_000, pulseIpCleanup);
}

export async function checkPulseLeadChatRateLimit(ip: string): Promise<boolean> {
  const windowMs = 60 * 1000;
  const max = 10;
  const r = getRedis();
  if (r) {
    try {
      return redisSlidingAllow(`pulse-chat:${ip}`, windowMs, max);
    } catch {
      return memorySlidingAllow(pulseChatMemory, ip, windowMs, max, 60_000, 10_000, pulseChatCleanup);
    }
  }
  return memorySlidingAllow(pulseChatMemory, ip, windowMs, max, 60_000, 10_000, pulseChatCleanup);
}

export async function checkPulseLeadConfirmRateLimit(ip: string): Promise<boolean> {
  const windowMs = 60 * 1000;
  const max = 20;
  const r = getRedis();
  if (r) {
    try {
      return redisSlidingAllow(`pulse-confirm:${ip}`, windowMs, max);
    } catch {
      return memorySlidingAllow(pulseConfirmMemory, ip, windowMs, max, 60_000, 10_000, pulseConfirmCleanup);
    }
  }
  return memorySlidingAllow(pulseConfirmMemory, ip, windowMs, max, 60_000, 10_000, pulseConfirmCleanup);
}
