import path from "path";
import { config } from "dotenv";
config(); // root .env (cwd)
config({ path: path.resolve(__dirname, "../.env") }); // app .env
import * as Sentry from "@sentry/node";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import { baseLogger, correlationIdMiddleware, requestLogMiddleware, enableGracefulShutdown, requestTimeout, svcLog, assertProductionConfig } from "@sabuji/shared";
import { prisma } from "./lib/db";
import { internalRoutes } from "./routes/internal";
import { benchmarksPublicRouter } from "./routes/benchmarks";
import { leaderboardRoutes } from "./routes/leaderboard";
import { publicPulseRoutes } from "./routes/public-pulse";
import { adminRoutes } from "./routes/admin";
import { agencyRoutes } from "./routes/agency";
import { notificationsRoutes } from "./routes/notifications";
import { onboardingRoutes, onboardingPublicRoutes } from "./routes/onboarding";
import { referralRoutes } from "./routes/referrals";
import { supportRoutes } from "./routes/support";
import { couponRoutes } from "./routes/coupons";
import { requireInternalToken } from "./middleware/internal";
import { rateLimit } from "./middleware/rate-limit";
import { isSchemaDriftError } from "./lib/prisma-errors";

process.on("unhandledRejection", (reason) => {
  baseLogger.error(
    { err: reason instanceof Error ? reason.message : String(reason), service: "platform-service" },
    "unhandled_rejection"
  );
});

if (!process.env.JWT_SECRET?.trim()) {
  baseLogger.error({ fatal: true }, "JWT_SECRET environment variable is required");
  process.exit(1);
}

assertProductionConfig("platform", baseLogger);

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
const port = process.env.PORT ?? 4002;

const trustedProxies = parseInt(process.env.TRUSTED_PROXY_COUNT || "1", 10);
app.set("trust proxy", trustedProxies);

app.get("/health", (_req, res) => res.json({ status: "ok", service: "platform" }));

app.get("/health/ready", async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({ status: "ok", service: "platform", db: "connected" });
  } catch (e) {
    res.status(503).json({ status: "degraded", service: "platform", db: "unreachable", error: e instanceof Error ? e.message : "unknown" });
  }
});

app.use(helmet());
app.use(cors({
  origin: process.env.CORS_ORIGIN?.trim() || (process.env.NODE_ENV === "production" ? false : true),
  credentials: true,
}));
app.use(express.json({ limit: "1mb" }));
app.use(requestTimeout(30_000));
app.use(correlationIdMiddleware);
app.use(requestLogMiddleware);

app.use("/internal", requireInternalToken, internalRoutes);

app.use("/benchmarks", rateLimit({ keyPrefix: "bench", max: 30 }));
app.use("/benchmarks", benchmarksPublicRouter);
app.use("/leaderboard", leaderboardRoutes);
app.use("/public", rateLimit({ keyPrefix: "public", max: 30 }));
app.use("/public", publicPulseRoutes);

// Public onboarding endpoints (no JWT required)
app.use("/onboarding", rateLimit({ keyPrefix: "onboard", max: 20 }));
app.use("/onboarding", onboardingPublicRoutes);

app.get("/plans", rateLimit({ keyPrefix: "plans", max: 30 }), async (_req, res) => {
  try {
    const plans = await prisma.planLimit.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: "asc" }, { plan: "asc" }],
      select: {
        plan: true, displayName: true, description: true,
        priceMonthlyCents: true, priceAnnualCents: true,
        stripePriceIdMonthly: true, stripePriceIdAnnual: true,
        maxClients: true, maxContentPerMonth: true, maxCampaigns: true,
        maxTeamMembers: true, maxPlatformConnections: true,
        adManagement: true,
        trendIntelligence: true,
        socialListening: true,
        ownApiKeys: true,
        whiteLabel: true,
        prioritySupport: true,
        webhooks: true,
        clientPortal: true,
      },
    });
    const mapped = plans.map(({ ownApiKeys, ...rest }) => ({ ...rest, apiAccess: ownApiKeys }));
    return res.json(mapped);
  } catch (err) {
    baseLogger.error({ err: err instanceof Error ? err.message : err, service: "platform-service" }, "GET /plans failed");
    if (isSchemaDriftError(err)) {
      return res.status(503).json({
        error:
          "Database schema is out of date. Redeploy platform-service so Prisma migrations run, or run: pnpm --filter platform-service exec prisma migrate deploy",
        code: "SCHEMA_DRIFT",
      });
    }
    return res.status(500).json({ error: "Failed to load plans" });
  }
});
app.use("/admin", adminRoutes);
app.use("/agency", agencyRoutes);
app.use("/notifications", notificationsRoutes);
app.use("/onboarding", onboardingRoutes);
app.use("/referrals", referralRoutes);
app.use("/support", supportRoutes);
app.use("/coupons", rateLimit({ keyPrefix: "coupons", max: 20 }));
app.use("/coupons", couponRoutes);

if (sentryDsn) Sentry.setupExpressErrorHandler(app);
app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  baseLogger.error({ err: err.message, service: "platform-service" }, "unhandled_error");
  res.status(500).json({ error: process.env.NODE_ENV === "production" ? "Internal server error" : err.message });
});

const server = app.listen(Number(port), "0.0.0.0", () => {
  baseLogger.info({ port, service: "platform-service" }, "listening");
  import("./lib/ensure-email-templates")
    .then(({ ensureEmailTemplatesSeeded }) => ensureEmailTemplatesSeeded())
    .catch((err) => svcLog.warn("[email-templates] seed failed:", err instanceof Error ? err.message : err));
  import("./lib/ensure-launch-coupon")
    .then(({ ensureLaunchCouponSeeded }) => ensureLaunchCouponSeeded())
    .catch((err) => svcLog.warn("[launch-coupon] seed failed:", err instanceof Error ? err.message : err));
  import("./lib/ensure-referral-coupon")
    .then(({ ensureReferralCouponSeeded }) => ensureReferralCouponSeeded())
    .catch((err) => svcLog.warn("[referral-coupon] seed failed:", err instanceof Error ? err.message : err));

  const retentionMs = 24 * 60 * 60 * 1000;
  const runRetention = () => {
    import("./lib/data-retention")
      .then(({ runAllRetentionJobs }) => runAllRetentionJobs())
      .catch((err) => svcLog.warn("[data-retention] scheduled run failed:", err instanceof Error ? err.message : err));
  };
  setTimeout(runRetention, 60_000);
  setInterval(runRetention, retentionMs);
});
server.keepAliveTimeout = 65_000;
server.headersTimeout = 66_000;
enableGracefulShutdown(server, {
  label: "platform-service",
  onShutdown: () => prisma.$disconnect(),
});
