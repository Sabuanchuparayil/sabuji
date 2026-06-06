import path from "path";
import { config } from "dotenv";
config(); // root .env (cwd)
config({ path: path.resolve(__dirname, "../.env") }); // app .env

import * as Sentry from "@sentry/node";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import { baseLogger, correlationIdMiddleware, requestLogMiddleware, enableGracefulShutdown, requestTimeout, assertProductionConfig } from "@sabuji/shared";
import { authRoutes } from "./routes/auth";
import { adminPlatformUsersRoutes } from "./routes/admin-platform-users";
import { internalRoutes } from "./routes/internal";
import { requireInternalToken } from "./middleware/internal";
import { prisma } from "./lib/db";

process.on("unhandledRejection", (reason) => {
  baseLogger.error(
    { err: reason instanceof Error ? reason.message : String(reason), service: "auth-service" },
    "unhandled_rejection"
  );
});

if (!process.env.JWT_SECRET?.trim()) {
  baseLogger.error({ fatal: true }, "JWT_SECRET environment variable is required");
  process.exit(1);
}

assertProductionConfig("auth", baseLogger);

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
const port = process.env.PORT ?? 4001;

const trustedProxies = parseInt(process.env.TRUSTED_PROXY_COUNT || "1", 10);
app.set("trust proxy", trustedProxies);

app.get("/health", (_req, res) => res.json({ status: "ok", service: "auth" }));

app.get("/health/ready", async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({ status: "ok", service: "auth", db: "connected" });
  } catch (e) {
    res.status(503).json({ status: "degraded", service: "auth", db: "unreachable", error: e instanceof Error ? e.message : "unknown" });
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
app.use("/admin", adminPlatformUsersRoutes);
app.use("/", authRoutes);

if (sentryDsn) Sentry.setupExpressErrorHandler(app);
app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  baseLogger.error({ err: err.message, service: "auth-service" }, "unhandled_error");
  res.status(500).json({ error: process.env.NODE_ENV === "production" ? "Internal server error" : err.message });
});

const server = app.listen(Number(port), "0.0.0.0", () => {
  baseLogger.info({ port, service: "auth-service" }, "listening");
});
server.keepAliveTimeout = 65_000;
server.headersTimeout = 66_000;
enableGracefulShutdown(server, {
  label: "auth-service",
  onShutdown: () => prisma.$disconnect(),
});
