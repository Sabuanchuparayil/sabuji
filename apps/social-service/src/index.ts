import path from "path";
import { config } from "dotenv";
config(); // root .env (cwd)
config({ path: path.resolve(__dirname, "../.env") }); // app .env

import * as Sentry from "@sentry/node";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import { baseLogger, correlationIdMiddleware, requestLogMiddleware, enableGracefulShutdown, requestTimeout, assertProductionConfig } from "@sabuji/shared";
import { connectionsRoutes } from "./routes/connections";
import { publishingRoutes } from "./routes/publishing";
import { trendsRoutes } from "./routes/trends";
import { adsRoutes } from "./routes/ads";
import { webhooksRoutes } from "./routes/webhooks";
import { internalRoutes } from "./routes/internal";
import { googleIntegrationsRoutes } from "./routes/google-integrations";
import { googleOAuthCallbackRouter } from "./routes/google-oauth-callback";
import { adPlatformAuthRouter, adPlatformCallbackRouter } from "./routes/ad-platform-oauth";
import { growthRoutes } from "./routes/growth";
import { inboxRoutes } from "./routes/inbox";
import { eventsRoutes } from "./routes/events";
import { competitorAdsRoutes } from "./routes/competitor-ads";
import { requireInternalToken } from "./middleware/internal";
import { prisma } from "./lib/db";
import { rateLimit } from "./middleware/rate-limit";
import { redisEnabled, redisReady } from "./lib/queue";
import { startPublishWorker } from "./workers/publishWorker";
import { startTrendWorker } from "./workers/trendWorker";
import { startInsightsWorker } from "./workers/insightsWorker";
import { startTokenRefreshWorker } from "./workers/tokenRefreshWorker";
import { startAdSyncWorker } from "./workers/adSyncWorker";
import { startInsightsScheduler } from "./lib/insights-scheduler";
import { startTokenRefreshScheduler } from "./lib/token-refresh-scheduler";
import { startContentScheduler } from "./lib/content-scheduler";
import { startFollowerSnapshotScheduler } from "./lib/follower-snapshot-scheduler";
import { startMentionPollScheduler } from "./lib/mention-poll-scheduler";
import { hydrateProcessEnvFromPlatform } from "./lib/platform-settings";

process.on("unhandledRejection", (reason) => {
  baseLogger.error(
    { err: reason instanceof Error ? reason.message : String(reason), service: "social-service" },
    "unhandled_rejection"
  );
});

if (!process.env.JWT_SECRET?.trim()) {
  baseLogger.error({ fatal: true }, "JWT_SECRET environment variable is required");
  process.exit(1);
}

assertProductionConfig("social", baseLogger);

const sentryDsn = process.env.SENTRY_DSN?.trim();
if (sentryDsn) {
  Sentry.init({
    dsn: sentryDsn,
    environment: process.env.SENTRY_ENVIRONMENT ?? process.env.NODE_ENV,
    tracesSampleRate: Number(process.env.SENTRY_TRACES_SAMPLE_RATE ?? "0.05"),
    integrations: [Sentry.expressIntegration()],
  });
}

const app = express();
const port = process.env.PORT ?? 4004;

const trustedProxies = parseInt(process.env.TRUSTED_PROXY_COUNT || "1", 10);
app.set("trust proxy", trustedProxies);

app.get("/health", (_req, res) => {
  res.json({ status: "ok", service: "social" });
});

app.get("/health/ready", async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    const aiConfigured = !!(process.env.CLAUDE_API_KEY && process.env.CLAUDE_API_KEY.trim().length > 0);
    const redis = !redisEnabled ? "disabled" : redisReady() ? "connected" : "reconnecting";
    res.json({ status: "ok", service: "social", db: "connected", redis, queueMode: redis === "connected" ? "redis" : "inline", aiConfigured });
  } catch (e) {
    res.status(503).json({ status: "degraded", service: "social", db: "unreachable", error: e instanceof Error ? e.message : "unknown" });
  }
});

app.use(helmet());
app.use(cors({
  origin: process.env.CORS_ORIGIN?.trim() || (process.env.NODE_ENV === "production" ? false : true),
  credentials: true,
}));

// Webhooks need raw body for signature verification
app.use("/webhooks", express.raw({ type: "application/json" }), (req, res, next) => {
  if (req.body && Buffer.isBuffer(req.body)) {
    (req as any).rawBody = req.body.toString("utf8");
  }
  next();
});

app.use((req, res, next) => {
  if (req.path.startsWith("/webhooks")) return next();
  return express.json({ limit: "2mb" })(req, res, next);
});
app.use(requestTimeout(30_000));
app.use(correlationIdMiddleware);
app.use(requestLogMiddleware);

app.use("/connections", rateLimit({ keyPrefix: "conn" }));
app.use("/connections", connectionsRoutes);
app.use("/publish", rateLimit({ keyPrefix: "pub" }));
app.use("/publish", publishingRoutes);
app.use(
  "/trends",
  rateLimit({
    max: Math.max(5, Math.floor((parseInt(process.env.API_RATE_LIMIT_MAX || "30", 10) || 30) * (2 / 3))),
    keyPrefix: "trends",
  })
);
app.use("/trends", trendsRoutes);
app.use("/ads", rateLimit({ keyPrefix: "ads" }));
app.use("/ads", adsRoutes);
app.use("/webhooks", webhooksRoutes);
app.use("/google", googleOAuthCallbackRouter);
app.use("/ad-platforms", adPlatformCallbackRouter);
app.use("/ad-platforms", adPlatformAuthRouter);
app.use("/google", rateLimit({ keyPrefix: "google" }));
app.use("/google", googleIntegrationsRoutes);
app.use("/growth", rateLimit({ keyPrefix: "growth" }));
app.use("/growth", growthRoutes);
app.use("/inbox", rateLimit({ keyPrefix: "inbox", max: 60 }));
app.use("/inbox", inboxRoutes);
app.use("/events", rateLimit({ keyPrefix: "events", max: 40 }));
app.use("/events", eventsRoutes);
app.use("/competitor-ads", rateLimit({ keyPrefix: "comp-ads" }));
app.use("/competitor-ads", competitorAdsRoutes);
app.use("/internal", requireInternalToken, internalRoutes);

if (sentryDsn) Sentry.setupExpressErrorHandler(app);
app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  baseLogger.error({ err: err.message, service: "social-service" }, "unhandled_error");
  res.status(500).json({ error: process.env.NODE_ENV === "production" ? "Internal server error" : err.message });
});

if (redisEnabled) {
  startPublishWorker();
  startTrendWorker();
  startInsightsWorker();
  startTokenRefreshWorker();
  startAdSyncWorker();
  baseLogger.info({ service: "social-service" }, "BullMQ workers started (publish, trends, insights, token-refresh, ad-sync)");
} else if (process.env.NODE_ENV === "production" && process.env.REDIS_REQUIRED === "true") {
  baseLogger.error(
    { service: "social-service" },
    "REDIS_REQUIRED=true but REDIS_URL is not set. Refusing to start without Redis."
  );
  process.exit(1);
} else if (process.env.NODE_ENV === "production") {
  baseLogger.error(
    { service: "social-service", degraded: true },
    "REDIS_URL is not set: starting in degraded mode with in-process jobs. Queued jobs are not durable across restarts and this instance must not be scaled horizontally. Set REDIS_URL (or REDIS_REQUIRED=true to fail fast)."
  );
} else {
  baseLogger.warn(
    { service: "social-service" },
    "REDIS_URL is not set: jobs run in-process (suitable for dev/single node). Set REDIS_URL in production for durable queues and horizontal scaling."
  );
}
startInsightsScheduler();
startTokenRefreshScheduler();
startContentScheduler();
startFollowerSnapshotScheduler();
startMentionPollScheduler();

// Pull Meta/Threads/Twitter/LinkedIn OAuth + webhook verify tokens from platform DB BEFORE we start
// accepting traffic. Platform adapters and webhook signature/handshake verification
// read these from process.env at call time, so a request arriving during the
// hydration window would otherwise see empty values and 403 the caller (Meta /
// WhatsApp webhook dashboards retry on failure but log the rejected handshake,
// which is a noisy false alarm). Bounded by an internal 5s timeout — if platform
// is unreachable we still start so existing env-only deployments aren't blocked.
async function startServer(): Promise<void> {
  const hydrationStart = Date.now();
  try {
    await hydrateProcessEnvFromPlatform();
    baseLogger.info(
      { elapsedMs: Date.now() - hydrationStart, service: "social-service" },
      "platform_settings_hydrated"
    );
  } catch (err) {
    baseLogger.warn(
      {
        err: err instanceof Error ? err.message : String(err),
        elapsedMs: Date.now() - hydrationStart,
        service: "social-service",
      },
      "platform_settings_hydration_failed"
    );
  }

  const server = app.listen(Number(port), "0.0.0.0", () => {
    baseLogger.info({ port, service: "social-service" }, "listening");
  });
  server.keepAliveTimeout = 65_000;
  server.headersTimeout = 66_000;
  enableGracefulShutdown(server, {
    label: "social-service",
    onShutdown: () => prisma.$disconnect(),
  });
}

void startServer().catch((err) => {
  baseLogger.error(
    { err: err instanceof Error ? err.message : String(err), service: "social-service" },
    "startup_failed"
  );
  process.exit(1);
});
