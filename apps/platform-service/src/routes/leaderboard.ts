import { Router, type Request, type Response, type NextFunction } from "express";
import type { JwtPayload } from "@sabuji/types";
import { prisma } from "../lib/db";
import { requireAuth } from "../middleware/tenant";
import { internalFetch } from "../lib/internal-fetch";
import { getServiceUrl } from "../lib/env";

const router = Router();
router.use(requireAuth);

function requireAgencyAdmin(req: Request & { user?: JwtPayload }, res: Response, next: NextFunction): void {
  const role = req.user?.agencyRole;
  if (role !== "AGENCY_SUPER_ADMIN" && role !== "AGENCY_ADMIN") {
    res.status(403).json({ error: "Agency admin required" });
    return;
  }
  next();
}

/** GET /leaderboard/opt-in — current opt-in status for the agency */
router.get("/opt-in", async (req: Request & { user?: JwtPayload }, res) => {
  const agencyId = req.user?.agencyId;
  if (!agencyId) return res.status(403).json({ error: "Agency only" });
  const row = await prisma.leaderboardOptIn.findUnique({
    where: { agencyId },
    select: { optedIn: true, displayName: true },
  });
  return res.json({
    optedIn: !!row?.optedIn,
    displayName: row?.displayName ?? null,
  });
});

router.get("/", async (req, res) => {
  const industry = req.query.industry as string | undefined;
  const market = req.query.market as string | undefined;
  const limit = Math.min(500, Math.max(1, parseInt(String(req.query.limit ?? "50"), 10) || 50));

  const optIns = await prisma.leaderboardOptIn.findMany({
    where: { optedIn: true },
    include: { agency: { select: { name: true } } },
  });
  if (optIns.length === 0) {
    return res.json({ entries: [], totalEntries: 0 });
  }
  const agencyIds = optIns.map((o) => o.agencyId).join(",");
  const clientsUrl = getServiceUrl("CLIENTS_SERVICE_URL", "http://localhost:4003");
  const q = new URLSearchParams({ agencyIds });
  if (industry) q.set("industry", industry);
  if (market) q.set("market", market);
  const r = await internalFetch(`${clientsUrl}/internal/leaderboard-data?${q.toString()}`);
  if (!r.ok) {
    return res.status(502).json({ error: "Failed to load leaderboard data" });
  }
  const body = (await r.json()) as {
    entries: Array<{
      clientId: string;
      agencyId: string;
      businessName: string;
      score: number;
      industry: string;
      market: string;
    }>;
  };
  const displayByAgency = new Map(
    optIns.map((o) => [o.agencyId, { label: o.displayName?.trim() || o.agency.name, name: o.agency.name }])
  );
  const enriched = body.entries.map((e) => {
    const meta = displayByAgency.get(e.agencyId);
    const displayName = meta ? `${meta.label} · ${e.businessName}` : e.businessName;
    return { ...e, displayName };
  });
  enriched.sort((a, b) => b.score - a.score);
  const totalEntries = enriched.length;
  const sliced = enriched.slice(0, limit);
  const entries = sliced.map((e, i) => ({
    rank: i + 1,
    agencyId: e.agencyId,
    clientId: e.clientId,
    displayName: e.displayName,
    industry: e.industry,
    market: e.market,
    score: e.score,
  }));
  return res.json({ entries, totalEntries });
});

router.post("/opt-in", requireAgencyAdmin, async (req: Request & { user?: JwtPayload }, res) => {
  const agencyId = req.user?.agencyId;
  if (!agencyId) return res.status(403).json({ error: "Agency only" });
  const { displayName } = req.body ?? {};
  const dn = typeof displayName === "string" && displayName.trim() ? displayName.trim() : null;
  await prisma.leaderboardOptIn.upsert({
    where: { agencyId },
    create: { agencyId, optedIn: true, optedInAt: new Date(), displayName: dn },
    update: { optedIn: true, optedInAt: new Date(), displayName: dn },
  });
  return res.json({ ok: true });
});

router.delete("/opt-out", requireAgencyAdmin, async (req: Request & { user?: JwtPayload }, res) => {
  const agencyId = req.user?.agencyId;
  if (!agencyId) return res.status(403).json({ error: "Agency only" });
  await prisma.leaderboardOptIn.deleteMany({ where: { agencyId } });
  return res.json({ ok: true });
});

router.get("/my-rank", async (req: Request & { user?: JwtPayload }, res) => {
  const agencyId = req.user?.agencyId;
  if (!agencyId) return res.status(403).json({ error: "Agency only" });
  const clientsUrl = getServiceUrl("CLIENTS_SERVICE_URL", "http://localhost:4003");
  const r = await internalFetch(`${clientsUrl}/internal/agency/${agencyId}/pulse-my-rank`);
  if (!r.ok) {
    return res.status(502).json({ error: "Failed to load rank data" });
  }
  return res.json(await r.json());
});

export { router as leaderboardRoutes };
