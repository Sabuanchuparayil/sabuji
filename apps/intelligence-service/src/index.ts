import path from "path";
import { config } from "dotenv";
config();
config({ path: path.resolve(__dirname, "../.env") });

import express from "express";
import cors from "cors";
import helmet from "helmet";
import { correlationIdMiddleware, requestLogMiddleware, enableGracefulShutdown, requestTimeout, svcLog} from "@sabuji/shared";
import { intelligenceRoutes } from "./routes/intelligence";
import { requireAuth } from "./middleware/tenant";

process.on("unhandledRejection", (reason) => {
  svcLog.error("Unhandled rejection (intelligence-service):", reason instanceof Error ? reason.message : reason);
});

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
app.use(requestTimeout(30_000));
app.use(correlationIdMiddleware);
app.use(requestLogMiddleware);

app.use("/intelligence", requireAuth, intelligenceRoutes);

app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  svcLog.error("Unhandled error:", err.message);
  res.status(500).json({ error: process.env.NODE_ENV === "production" ? "Internal server error" : err.message });
});

const server = app.listen(Number(port), "0.0.0.0", () => {
  svcLog.info(`Intelligence service listening on 0.0.0.0:${port}`);
});
enableGracefulShutdown(server, { label: "intelligence-service" });
