import { expressRateLimitMiddleware } from "@sabuji/shared/server";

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
  return expressRateLimitMiddleware({ windowMs, max, keyPrefix: prefix });
}
