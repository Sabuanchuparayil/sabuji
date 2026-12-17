/**
 * Next.js instrumentation (Node server runtime).
 * Optional error monitoring: set SENTRY_DSN to enable @sentry/node for API routes / SSR.
 *
 * All Node.js-only imports use dynamic import() so the Edge Instrumentation
 * bundle never pulls in modules that reference process.exit / dns / etc.
 */
export async function register(): Promise<void> {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;

  if (process.env.NODE_ENV === "production") {
    const { validateProductionConfig } = await import("@sabuji/shared");
    const config = validateProductionConfig("bff");
    for (const w of config.warnings) {
      console.warn(`[production-config] bff: recommended env var missing: ${w}`);
    }
    if (!config.ok) {
      console.error(
        `[production-config] bff: missing: ${config.errors.join(", ") || "none"}; invalid: ${config.invalid.join("; ") || "none"}`
      );
      process.exit(1);
    }
  }

  const dsn = process.env.SENTRY_DSN?.trim();
  if (!dsn) return;

  const Sentry = await import("@sentry/node");
  Sentry.init({
    dsn,
    environment: process.env.SENTRY_ENVIRONMENT ?? process.env.NODE_ENV,
    tracesSampleRate: Number(process.env.SENTRY_TRACES_SAMPLE_RATE ?? "0.05"),
  });
}
