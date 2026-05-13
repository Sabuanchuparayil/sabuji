import { Router } from "express";
import { extendRequestTimeout } from "@sabuji/shared";
import { prisma } from "../lib/db";
import { canAccessClient, canEditAsAgency } from "../lib/access";
import { executePulseScan, PulseScanHttpError } from "../lib/pulse-engine";
import { checkCreditsAndDeduct, refundCredits, recordUsage, incrementClientSpent } from "../lib/plan-limits-check";
import { getCreditWeight } from "../lib/credit-weights";

const router = Router({ mergeParams: true });

/** POST /clients/:clientId/pulse — run a Pulse Check (crawl website, analyze social presence, compute presence score) */
router.post("/", async (req: any, res) => {
  extendRequestTimeout(req, 300_000);
  if (!canEditAsAgency(req.user)) return res.status(403).json({ error: "Only agency editors can run pulse checks" });
  const { clientId } = req.params;
  const allowed = await canAccessClient(req.user, clientId);
  if (!allowed) return res.status(404).json({ error: "Client not found" });

  const agencyId: string | null = req.user.agencyId ?? null;
  const creditCost = getCreditWeight("pulse");
  if (agencyId) {
    const creditCheck = await checkCreditsAndDeduct(agencyId, creditCost);
    if (!creditCheck.allowed) return res.status(402).json({ error: creditCheck.reason ?? "Insufficient credits" });
  }

  try {
    const force = req.body?.force === true;
    const updated = await executePulseScan(clientId, agencyId, "user", { force });
    const isCached = "_pulseCached" in (updated as Record<string, unknown>);
    if (isCached) {
      if (agencyId) await refundCredits(agencyId, creditCost);
      return res.json({
        ...updated,
        _pulseCached: true,
        _cacheMessage: "Pulse is up to date. Update your profile or social handles to trigger a fresh scan.",
      });
    }
    if (agencyId) recordUsage(agencyId, "pulse");
    incrementClientSpent(clientId, creditCost);
    return res.json(updated);
  } catch (e: unknown) {
    if (agencyId) await refundCredits(agencyId, creditCost);
    if (e instanceof PulseScanHttpError) {
      return res.status(e.statusCode).json((e.payload ?? { error: e.message }) as Record<string, unknown>);
    }
    throw e;
  }
});

/** GET /clients/:clientId/pulse — get current pulse data */
router.get("/", async (req: any, res) => {
  const { clientId } = req.params;
  const allowed = await canAccessClient(req.user, clientId);
  if (!allowed) return res.status(404).json({ error: "Client not found" });

  const client = await prisma.client.findUnique({
    where: { id: clientId },
    select: {
      id: true,
      presenceScore: true,
      presenceBreakdown: true,
      pulseGeneratedAt: true,
      onboardingStatus: true,
      pulseReport: true,
      insights: { orderBy: { createdAt: "desc" }, take: 30 },
      siteAnalyses: { orderBy: { crawledAt: "desc" } },
      socialHandles: true,
      _count: { select: { brandAssets: true } },
    },
  });
  if (!client) return res.status(404).json({ error: "Client not found" });

  return res.json(client);
});

const VALID_SCHEDULES = ["off", "weekly", "biweekly", "monthly"];

/** GET /clients/:clientId/pulse/schedule */
router.get("/schedule", async (req: any, res) => {
  const { clientId } = req.params;
  const allowed = await canAccessClient(req.user, clientId);
  if (!allowed) return res.status(404).json({ error: "Client not found" });

  const client = await prisma.client.findUnique({
    where: { id: clientId },
    select: { pulseSchedule: true, pulseGeneratedAt: true },
  });
  if (!client) return res.status(404).json({ error: "Client not found" });

  return res.json({
    schedule: client.pulseSchedule ?? "off",
    lastRun: client.pulseGeneratedAt,
  });
});

/** PATCH /clients/:clientId/pulse/schedule */
router.patch("/schedule", async (req: any, res) => {
  if (!canEditAsAgency(req.user))
    return res.status(403).json({ error: "Only agency editors can change schedule" });

  const { clientId } = req.params;
  const allowed = await canAccessClient(req.user, clientId);
  if (!allowed) return res.status(404).json({ error: "Client not found" });

  const { schedule } = req.body ?? {};
  if (!VALID_SCHEDULES.includes(schedule)) {
    return res.status(400).json({ error: `schedule must be one of: ${VALID_SCHEDULES.join(", ")}` });
  }

  const updated = await prisma.client.update({
    where: { id: clientId },
    data: { pulseSchedule: schedule },
    select: { id: true, pulseSchedule: true },
  });

  return res.json(updated);
});

export { router as pulseRoutes };
