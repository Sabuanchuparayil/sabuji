import path from "path";
import { config } from "dotenv";
config(); // root .env (cwd)
config({ path: path.resolve(__dirname, "../.env") }); // app .env
import express from "express";
import cors from "cors";
import helmet from "helmet";
import { correlationIdMiddleware, requestLogMiddleware } from "@sabuji/shared";
import { internalRoutes } from "./routes/internal";
import { adminRoutes } from "./routes/admin";
import { agencyRoutes } from "./routes/agency";
import { notificationsRoutes } from "./routes/notifications";
import { requireInternalToken } from "./middleware/internal";

if (!process.env.JWT_SECRET) {
  console.error("FATAL: JWT_SECRET environment variable is required");
  process.exit(1);
}

const app = express();
const port = process.env.PORT ?? 4002;

app.use(helmet());
app.use(cors({
  origin: process.env.CORS_ORIGIN?.trim() || (process.env.NODE_ENV === "production" ? false : true),
  credentials: true,
}));
app.use(express.json());
app.use(correlationIdMiddleware);
app.use(requestLogMiddleware);

app.use("/internal", requireInternalToken, internalRoutes);
app.use("/admin", adminRoutes);
app.use("/agency", agencyRoutes);
app.use("/notifications", notificationsRoutes);

app.get("/health", (_req, res) => res.json({ status: "ok", service: "platform" }));

app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error("Unhandled error:", err.message);
  res.status(500).json({ error: process.env.NODE_ENV === "production" ? "Internal server error" : err.message });
});

app.listen(Number(port), "0.0.0.0", () => {
  console.log(`Platform service listening on port ${port}`);
});
