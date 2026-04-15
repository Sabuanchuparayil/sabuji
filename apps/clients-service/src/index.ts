import path from "path";
import { config } from "dotenv";
config(); // root .env (cwd)
config({ path: path.resolve(__dirname, "../.env") }); // app .env

import * as Sentry from "@sentry/node";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import { correlationIdMiddleware, requestLogMiddleware, enableGracefulShutdown, requestTimeout, svcLog } from "@sabuji/shared";
import { internalRoutes } from "./routes/internal";
import { clientsRoutes } from "./routes/clients";
import { portalRoutes } from "./routes/portal";
import { invitesRoutes } from "./routes/invites";
import { publicRoutes } from "./routes/public";
import { webhookRoutes } from "./routes/webhooks";
import { culturalEventRoutes } from "./routes/cultural-events";
import { pulseLeadsPublicRoutes } from "./routes/pulse-leads-public";
import { pulseLeadsRoutes } from "./routes/pulse-leads";
import { requireInternalToken } from "./middleware/internal";
import { activityRoutes } from "./routes/activity";
import { prisma } from "./lib/db";

process.on("unhandledRejection", (reason) => {
  svcLog.error(
    "unhandled_rejection",
    reason instanceof Error ? reason.message : String(reason),
    { service: "clients-service" }
  );
});

if (!process.env.JWT_SECRET?.trim()) {
  svcLog.error("FATAL: JWT_SECRET environment variable is required");
  process.exit(1);
}

const app = express();
const port = process.env.PORT ?? 4003;

const trustedProxies = parseInt(process.env.TRUSTED_PROXY_COUNT || "1", 10);
app.set("trust proxy", trustedProxies);

app.get("/health", (_req, res) => {
  res.json({ status: "ok", service: "clients" });
});

app.get("/health/ready", async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    const aiOk = !!(
      (process.env.CLAUDE_API_KEY && process.env.CLAUDE_API_KEY.trim().length > 0) ||
      (process.env.OPENAI_API_KEY && process.env.OPENAI_API_KEY.trim().length > 0) ||
      (process.env.GOOGLE_AI_KEY && process.env.GOOGLE_AI_KEY.trim().length > 0) ||
      (process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim().length > 0)
    );
    res.json({ status: "ok", service: "clients", db: "connected", aiConfigured: aiOk });
  } catch (e) {
    res.status(503).json({ status: "degraded", service: "clients", db: "unreachable", error: e instanceof Error ? e.message : "unknown" });
  }
});

const sentryDsn = process.env.SENTRY_DSN?.trim();
if (sentryDsn) {
  Sentry.init({
    dsn: sentryDsn,
    environment: process.env.SENTRY_ENVIRONMENT ?? process.env.NODE_ENV,
    tracesSampleRate: Number(process.env.SENTRY_TRACES_SAMPLE_RATE ?? "0.05"),
    integrations: [Sentry.expressIntegration()],
  });
}

app.use(helmet());
app.use(cors({
  origin: process.env.CORS_ORIGIN?.trim() || (process.env.NODE_ENV === "production" ? false : true),
  credentials: true,
}));
app.use(express.json({ limit: "6mb" }));
app.use(requestTimeout(30_000));
app.use(correlationIdMiddleware);
app.use(requestLogMiddleware);

app.use("/public", publicRoutes);
app.use("/public", pulseLeadsPublicRoutes);
app.use("/internal", requireInternalToken, internalRoutes);
app.use("/pulse-leads", pulseLeadsRoutes);
app.use("/clients", clientsRoutes);
app.use("/portal", portalRoutes);
app.use("/invites", invitesRoutes);
app.use("/webhooks", webhookRoutes);
app.use("/cultural-events", culturalEventRoutes);
app.use("/activity", activityRoutes);

if (sentryDsn) {
  Sentry.setupExpressErrorHandler(app);
}
app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  svcLog.error("Unhandled error:", err.message);
  if (res.headersSent) return;
  res.status(500).json({ error: process.env.NODE_ENV === "production" ? "Internal server error" : err.message });
});

const aiConfigured = !!(
  (process.env.CLAUDE_API_KEY && process.env.CLAUDE_API_KEY.trim().length > 0) ||
  (process.env.OPENAI_API_KEY && process.env.OPENAI_API_KEY.trim().length > 0) ||
  (process.env.GOOGLE_AI_KEY && process.env.GOOGLE_AI_KEY.trim().length > 0) ||
  (process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim().length > 0)
);
if (!aiConfigured) {
  svcLog.warn("WARN: No AI API key set — set CLAUDE_API_KEY, OPENAI_API_KEY, or GOOGLE_AI_KEY for AI features.");
}

const server = app.listen(Number(port), "0.0.0.0", () => {
  svcLog.info(`Clients service listening on 0.0.0.0:${port}${aiConfigured ? " (AI ready)" : ""}`);
});
enableGracefulShutdown(server, {
  label: "clients-service",
  onShutdown: () => prisma.$disconnect(),
});
