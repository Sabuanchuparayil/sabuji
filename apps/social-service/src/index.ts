import express from "express";
import cors from "cors";
import helmet from "helmet";
import { connectionsRoutes } from "./routes/connections";
import { publishingRoutes } from "./routes/publishing";
import { trendsRoutes } from "./routes/trends";
import { adsRoutes } from "./routes/ads";
import { webhooksRoutes } from "./routes/webhooks";
import { internalRoutes } from "./routes/internal";
import { requireInternalToken } from "./middleware/internal";
import { startPublishWorker } from "./workers/publishWorker";
import { startTrendWorker } from "./workers/trendWorker";
import { startInsightsWorker } from "./workers/insightsWorker";

if (!process.env.JWT_SECRET) {
  console.error("FATAL: JWT_SECRET environment variable is required");
  process.exit(1);
}

const app = express();
const port = process.env.PORT ?? 4004;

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
  return express.json()(req, res, next);
});

app.use("/connections", connectionsRoutes);
app.use("/publish", publishingRoutes);
app.use("/trends", trendsRoutes);
app.use("/ads", adsRoutes);
app.use("/webhooks", webhooksRoutes);
app.use("/internal", requireInternalToken, internalRoutes);

app.get("/health", (_req, res) => res.json({ status: "ok", service: "social" }));

app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error("Unhandled error:", err.message);
  res.status(500).json({ error: process.env.NODE_ENV === "production" ? "Internal server error" : err.message });
});

if (process.env.REDIS_URL) {
  startPublishWorker();
  startTrendWorker();
  startInsightsWorker();
  console.log("Publish, trend, and insights workers started");
}

app.listen(Number(port), "0.0.0.0", () => {
  console.log(`Social service listening on port ${port}`);
});
