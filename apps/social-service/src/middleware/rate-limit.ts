import { Request, Response, NextFunction } from "express";

interface RateLimitEntry {
  count: number;
  resetAt: number;
}

const store = new Map<string, RateLimitEntry>();

function defaultApiWindowMs(): number {
  const sec = parseInt(process.env.API_RATE_LIMIT_WINDOW_SEC || "60", 10);
  return Number.isFinite(sec) && sec > 0 ? sec * 1000 : 60_000;
}

function defaultApiMax(): number {
  const n = parseInt(process.env.API_RATE_LIMIT_MAX || "30", 10);
  return Number.isFinite(n) && n > 0 ? n : 30;
}

export function rateLimit(opts: { windowMs?: number; max?: number; keyPrefix?: string } = {}) {
  const windowMs = opts.windowMs ?? defaultApiWindowMs();
  const max = opts.max ?? defaultApiMax();
  const prefix = opts.keyPrefix ?? "rl";

  return (req: Request, res: Response, next: NextFunction): void => {
    const now = Date.now();
    // Clean expired entries every 100 requests
    if (store.size > 1000) {
      for (const [k, v] of store) {
        if (v.resetAt <= now) store.delete(k);
      }
    }
    const ip = req.headers["x-forwarded-for"]?.toString().split(",")[0]?.trim() || req.socket.remoteAddress || "unknown";
    const key = `${prefix}:${ip}`;
    const entry = store.get(key);
    if (entry && entry.resetAt > now) {
      if (entry.count >= max) {
        res.status(429).json({ error: "Too many requests, please try again later" });
        return;
      }
      entry.count++;
    } else {
      store.set(key, { count: 1, resetAt: now + windowMs });
    }
    next();
  };
}
