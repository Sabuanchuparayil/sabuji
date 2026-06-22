import path from "path";
import { config } from "dotenv";
config();
config({ path: path.resolve(__dirname, "../.env") });

import express from "express";
import cors from "cors";
import helmet from "helmet";
import { baseLogger, correlationIdMiddleware, requestLogMiddleware, enableGracefulShutdown, requestTimeout, assertProductionConfig } from "@sabuji/shared";
import { intelligenceRoutes, intelligenceInternalRoutes } from "./routes/intelligence";
import { requireAuth } from "./middleware/tenant";
import { requireInternalToken } from "./middleware/internal";

process.on("unhandledRejection", (reason) => {
  baseLogger.error(
    { err: reason instanceof Error ? reason.message : String(reason), service: "intelligence-service" },
    "unhandled_rejection"
  );
});

if (!process.env.JWT_SECRET?.trim()) {
  baseLogger.error({ fatal: true }, "JWT_SECRET environment variable is required");
  process.exit(1);
}

assertProductionConfig("intelligence", baseLogger);

const app = express();
const port = process.env.PORT ?? 4007;

const trustedProxies = parseInt(process.env.TRUSTED_PROXY_COUNT || "1", 10);
app.set("trust proxy", trustedProxies);

app.get("/health", (_req, res) => {
  res.json({ status: "ok", service: "intelligence" });
});

app.get("/health/ready", (_req, res) => {
  res.json({
    status: "ok",
    service: "intelligence",
    markets: ["UAE", "KSA", "INDIA", "PAKISTAN", "BANGLADESH", "UK", "US"],
  });
});

app.use(helmet());
app.use(cors({
  origin: process.env.CORS_ORIGIN?.trim() || (process.env.NODE_ENV === "production" ? false : true),
  credentials: true,
}));
app.use(express.json({ limit: "1mb" }));
app.use(requestTimeout(120_000));
app.use(correlationIdMiddleware);
app.use(requestLogMiddleware);

app.use("/intelligence", requireAuth, intelligenceRoutes);
app.use("/internal", requireInternalToken, intelligenceInternalRoutes);

app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  baseLogger.error({ err: err.message, service: "intelligence-service" }, "unhandled_error");
  res.status(500).json({ error: process.env.NODE_ENV === "production" ? "Internal server error" : err.message });
});

const server = app.listen(Number(port), "0.0.0.0", () => {
  baseLogger.info({ port, service: "intelligence-service" }, "listening");
});
server.keepAliveTimeout = 65_000;
server.headersTimeout = 66_000;
enableGracefulShutdown(server, { label: "intelligence-service" });
