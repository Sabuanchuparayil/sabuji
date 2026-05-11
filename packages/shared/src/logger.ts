import pino from "pino";

const isProd = process.env.NODE_ENV === "production";

const REDACT_PATHS = [
  "password",
  "req.headers.authorization",
  "req.headers.cookie",
  "req.body.password",
  "req.body.newPassword",
  "req.body.currentPassword",
  "req.body.refreshToken",
  "accessToken",
  "refreshToken",
  "secret",
  "apiKey",
  "api_key",
  "token",
  "jwt",
  "creditCard",
  "ssn",
  "*.password",
  "*.accessToken",
  "*.refreshToken",
  "*.secret",
  "*.apiKey",
];

export const baseLogger = pino({
  level: process.env.LOG_LEVEL || (isProd ? "info" : "debug"),
  redact: {
    paths: REDACT_PATHS,
    censor: "[REDACTED]",
  },
});

export type Logger = pino.Logger;

function attachLogExtras(args: unknown[]): Record<string, unknown> {
  if (args.length === 0) return {};
  if (args.length === 1) {
    const a = args[0];
    if (a instanceof Error) {
      return { err: a.message, name: a.name, stack: a.stack };
    }
    if (a !== null && typeof a === "object" && !Array.isArray(a)) {
      return a as Record<string, unknown>;
    }
    return { detail: a };
  }
  const merged: Record<string, unknown> = {};
  const rest: unknown[] = [];
  for (const a of args) {
    if (a instanceof Error) {
      merged.err = a.message;
      merged.name = a.name;
      merged.stack = a.stack;
    } else if (a !== null && typeof a === "object" && !Array.isArray(a)) {
      Object.assign(merged, a);
    } else {
      rest.push(a);
    }
  }
  if (rest.length === 1) merged.detail = rest[0];
  else if (rest.length > 1) merged.details = rest;
  return merged;
}

/**
 * Console-compatible API: svcLog.error("msg", ...extras) for service routes migrated from console.*.
 * Prefer baseLogger with an object first argument for new code.
 */
export const svcLog = {
  error(msg: string, ...args: unknown[]): void {
    const x = attachLogExtras(args);
    if (Object.keys(x).length) baseLogger.error(x, msg);
    else baseLogger.error(msg);
  },
  warn(msg: string, ...args: unknown[]): void {
    const x = attachLogExtras(args);
    if (Object.keys(x).length) baseLogger.warn(x, msg);
    else baseLogger.warn(msg);
  },
  info(msg: string, ...args: unknown[]): void {
    const x = attachLogExtras(args);
    if (Object.keys(x).length) baseLogger.info(x, msg);
    else baseLogger.info(msg);
  },
  debug(msg: string, ...args: unknown[]): void {
    const x = attachLogExtras(args);
    if (Object.keys(x).length) baseLogger.debug(x, msg);
    else baseLogger.debug(msg);
  },
};

/** Create a child logger with correlation ID for request tracing */
export function childLogger(correlationId: string, extra?: Record<string, unknown>): Logger {
  return baseLogger.child({ correlationId, ...extra });
}

/** Express middleware: ensure x-correlation-id on request and response for tracing */
export function correlationIdMiddleware(
  req: { headers: Record<string, string | string[] | undefined>; correlationId?: string },
  res: { setHeader: (name: string, value: string) => void },
  next: () => void
): void {
  const h = req.headers;
  const provided = (h["x-correlation-id"] as string) || (h["x-request-id"] as string);
  const id = (provided && String(provided).trim()) || crypto.randomUUID();
  (req as { correlationId: string }).correlationId = id;
  res.setHeader("x-correlation-id", id);
  next();
}

/** Express middleware: log request and response. Use after correlationIdMiddleware. */
export function requestLogMiddleware(
  req: { method?: string; path?: string; correlationId?: string },
  res: { statusCode: number; on: (e: string, fn: () => void) => void },
  next: () => void
): void {
  const id = (req as { correlationId?: string }).correlationId ?? "unknown";
  const log = childLogger(id, { method: req.method, path: req.path });
  const start = Date.now();
  res.on("finish", () => {
    const duration = Date.now() - start;
    log.info({ statusCode: res.statusCode, durationMs: duration }, `${req.method} ${req.path} ${res.statusCode} ${duration}ms`);
  });
  next();
}

/** Structured error reporter for production monitoring. Logs errors with context for alerting/aggregation. */
export function reportError(
  error: Error | unknown,
  context?: { service?: string; operation?: string; userId?: string; correlationId?: string; [key: string]: unknown }
): void {
  const err = error instanceof Error ? error : new Error(String(error));
  baseLogger.error(
    {
      err: { message: err.message, stack: err.stack, name: err.name },
      ...context,
    },
    `[ERROR] ${context?.operation ?? "unknown"}: ${err.message}`
  );
}
