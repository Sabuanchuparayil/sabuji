import pino from "pino";

const isProd = process.env.NODE_ENV === "production";

export const baseLogger = pino({
  level: process.env.LOG_LEVEL || (isProd ? "info" : "debug"),
});

export type Logger = pino.Logger;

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
