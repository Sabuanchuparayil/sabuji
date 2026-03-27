import path from "path";
import { config } from "dotenv";
config();
config({ path: path.resolve(__dirname, "../.env") });

import express from "express";
import cors from "cors";
import helmet from "helmet";
import { correlationIdMiddleware, requestLogMiddleware } from "@sabuji/shared";
import { requireAuth } from "./middleware/tenant";
import { requireInternalToken } from "./middleware/internal";
import { productRoutes } from "./routes/products";
import { listingRoutes } from "./routes/listings";
import { connectorRoutes } from "./routes/connectors";
import { internalRoutes } from "./routes/internal";
import { getAiConfig } from "./lib/ai";

if (!process.env.JWT_SECRET?.trim()) {
  console.error("FATAL: JWT_SECRET environment variable is required");
  process.exit(1);
}

const app = express();
const port = process.env.PORT ?? 4008;

app.get("/health", async (_req, res) => {
  let aiConfigured = false;
  try {
    await getAiConfig();
    aiConfigured = true;
  } catch {
    aiConfigured = false;
  }
  res.json({
    status: "ok",
    service: "marketplace",
    aiConfigured,
    supportedMarketplaces: ["noon", "amazon_ae", "amazon_in", "flipkart", "daraz_pk", "daraz_bd", "evaly_bd", "shopify"],
  });
});

app.use(helmet());
app.use(cors({
  origin: process.env.CORS_ORIGIN?.trim() || (process.env.NODE_ENV === "production" ? false : true),
  credentials: true,
}));
app.use(express.json({ limit: "2mb" }));
app.use(correlationIdMiddleware);
app.use(requestLogMiddleware);

app.use("/products", requireAuth, productRoutes);
app.use("/listings", requireAuth, listingRoutes);
app.use("/connectors", requireAuth, connectorRoutes);
app.use("/internal", requireInternalToken, internalRoutes);

app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error("Unhandled error:", err.message);
  res.status(500).json({ error: process.env.NODE_ENV === "production" ? "Internal server error" : err.message });
});

app.listen(Number(port), "0.0.0.0", () => {
  console.log(`Marketplace service listening on 0.0.0.0:${port}`);
});
