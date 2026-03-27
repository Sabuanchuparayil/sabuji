/**
 * Next.js instrumentation (Node server runtime).
 * Optional error monitoring: set SENTRY_DSN to enable @sentry/node for API routes / SSR.
 */
export async function register(): Promise<void> {
  const dsn = process.env.SENTRY_DSN?.trim();
  if (!dsn || process.env.NEXT_RUNTIME !== "nodejs") return;

  const Sentry = await import("@sentry/node");
  Sentry.init({
    dsn,
    environment: process.env.SENTRY_ENVIRONMENT ?? process.env.NODE_ENV,
    tracesSampleRate: Number(process.env.SENTRY_TRACES_SAMPLE_RATE ?? "0.05"),
  });
}
