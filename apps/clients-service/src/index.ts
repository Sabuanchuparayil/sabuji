import express from "express";
import cors from "cors";
import helmet from "helmet";
import { internalRoutes } from "./routes/internal";
import { clientsRoutes } from "./routes/clients";
import { portalRoutes } from "./routes/portal";
import { invitesRoutes } from "./routes/invites";
import { requireInternalToken } from "./middleware/internal";

if (!process.env.JWT_SECRET) {
  console.error("FATAL: JWT_SECRET environment variable is required");
  process.exit(1);
}

const app = express();
const port = process.env.PORT ?? 4003;

app.use(helmet());
app.use(cors({
  origin: process.env.CORS_ORIGIN?.trim() || (process.env.NODE_ENV === "production" ? false : true),
  credentials: true,
}));
app.use(express.json());

app.use("/internal", requireInternalToken, internalRoutes);
app.use("/clients", clientsRoutes);
app.use("/portal", portalRoutes);
app.use("/invites", invitesRoutes);

app.get("/health", (_req, res) => res.json({ status: "ok", service: "clients" }));

app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error("Unhandled error:", err.message);
  res.status(500).json({ error: process.env.NODE_ENV === "production" ? "Internal server error" : err.message });
});

app.listen(Number(port), "0.0.0.0", () => {
  console.log(`Clients service listening on port ${port}`);
});
