import path from "path";
import { config } from "dotenv";
config(); // root .env (cwd)
config({ path: path.resolve(__dirname, "../.env") }); // app .env
import express from "express";
import cors from "cors";
import helmet from "helmet";
import { correlationIdMiddleware, requestLogMiddleware } from "@sabuji/shared";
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
import { requireInternalToken } from "./middleware/internal";
import { isSchemaDriftError } from "./lib/prisma-errors";

process.on("unhandledRejection", (reason) => {
  console.error("Unhandled rejection (platform-service):", reason instanceof Error ? reason.message : reason);
});

if (!process.env.JWT_SECRET?.trim()) {
  console.error("FATAL: JWT_SECRET environment variable is required");
  process.exit(1);
}

const app = express();
const port = process.env.PORT ?? 4002;

// Register first: no DB, no heavy middleware — Railway/load balancers need a fast liveness path.
app.get("/health", (_req, res) => res.json({ status: "ok", service: "platform" }));

app.use(helmet());
app.use(cors({
  origin: process.env.CORS_ORIGIN?.trim() || (process.env.NODE_ENV === "production" ? false : true),
  credentials: true,
}));
app.use(express.json({ limit: "1mb" }));
app.use(correlationIdMiddleware);
app.use(requestLogMiddleware);

app.use("/internal", requireInternalToken, internalRoutes);

app.use("/benchmarks", benchmarksPublicRouter);
app.use("/leaderboard", leaderboardRoutes);
app.use("/public", publicPulseRoutes);

// Public onboarding endpoints (no JWT required)
app.use("/onboarding", onboardingPublicRoutes);

app.get("/plans", async (_req, res) => {
  try {
    const plans = await prisma.planLimit.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: "asc" }, { plan: "asc" }],
      select: {
        plan: true, displayName: true, description: true,
        priceMonthlyCents: true, priceAnnualCents: true,
        stripePriceIdMonthly: true, stripePriceIdAnnual: true,
        maxClients: true, maxContentPerMonth: true, maxCampaigns: true, maxTeamMembers: true,
        adManagement: true,
        trendIntelligence: true,
        socialListening: true,
        ownApiKeys: true,
        whiteLabel: true,
        prioritySupport: true,
        clientPortal: true,
      },
    });
    const mapped = plans.map(({ ownApiKeys, ...rest }) => ({ ...rest, apiAccess: ownApiKeys }));
    return res.json(mapped);
  } catch (err) {
    console.error("[GET /plans]", err instanceof Error ? err.message : err);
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

app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error("Unhandled error:", err.message);
  res.status(500).json({ error: process.env.NODE_ENV === "production" ? "Internal server error" : err.message });
});

// Bind 0.0.0.0 so Railway/Docker IPv4 routing reaches the process (:: alone can miss some proxies).
app.listen(Number(port), "0.0.0.0", () => {
  console.log(`Platform service listening on 0.0.0.0:${port}`);
});
