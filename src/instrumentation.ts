/**
 * Next.js instrumentation (Node server runtime).
 * Optional error monitoring: set SENTRY_DSN to enable @sentry/node for API routes / SSR.
 */
import { validateProductionConfig } from "@sabuji/shared";

export async function register(): Promise<void> {
  if (process.env.NEXT_RUNTIME === "nodejs" && process.env.NODE_ENV === "production") {
    const config = validateProductionConfig("bff");
    for (const w of config.warnings) {
      console.warn(`[production-config] bff: recommended env var missing: ${w}`);
    }
    if (!config.ok) {
      console.error(
        `[production-config] bff: missing required env vars: ${config.errors.join(", ")}`
      );
      process.exit(1);
    }
  }

  const dsn = process.env.SENTRY_DSN?.trim();
  if (!dsn || process.env.NEXT_RUNTIME !== "nodejs") return;

  const Sentry = await import("@sentry/node");
  Sentry.init({
    dsn,
    environment: process.env.SENTRY_ENVIRONMENT ?? process.env.NODE_ENV,
    tracesSampleRate: Number(process.env.SENTRY_TRACES_SAMPLE_RATE ?? "0.05"),
  });
}
