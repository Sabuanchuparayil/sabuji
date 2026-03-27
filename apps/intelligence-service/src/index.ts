import path from "path";
import { config } from "dotenv";
config();
config({ path: path.resolve(__dirname, "../.env") });

import express from "express";
import cors from "cors";
import helmet from "helmet";
import jwt from "jsonwebtoken";
import { correlationIdMiddleware, requestLogMiddleware } from "@sabuji/shared";
import { intelligenceRoutes } from "./routes/intelligence";

const app = express();
const port = process.env.PORT ?? 4007;

app.get("/health", (_req, res) => {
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
app.use(correlationIdMiddleware);
app.use(requestLogMiddleware);

const requireAuth: express.RequestHandler = (req, res, next) => {
  const INTERNAL_TOKEN = process.env.INTERNAL_SERVICE_TOKEN;
  if (INTERNAL_TOKEN) {
    const internalToken = req.headers["x-internal-token"] as string | undefined;
    if (internalToken === INTERNAL_TOKEN) return next();
  }
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith("Bearer ")) {
    res.status(401).json({ error: "Authentication required" });
    return;
  }
  try {
    const secret = process.env.JWT_SECRET;
    if (!secret) throw new Error("JWT_SECRET not set");
    jwt.verify(authHeader.slice(7), secret);
    next();
  } catch {
    res.status(401).json({ error: "Invalid or expired token" });
  }
};

app.use("/intelligence", requireAuth, intelligenceRoutes);

app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error("Unhandled error:", err.message);
  res.status(500).json({ error: process.env.NODE_ENV === "production" ? "Internal server error" : err.message });
});

app.listen(Number(port), "0.0.0.0", () => {
  console.log(`Intelligence service listening on 0.0.0.0:${port}`);
});
