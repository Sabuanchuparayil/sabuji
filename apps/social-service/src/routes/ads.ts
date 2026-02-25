import { Router } from "express";
import { Prisma } from "../generated/social-client/client";
import { requireAuth, requireAgencyOrPortal, requireWriteAccess } from "../middleware/tenant";
import { prisma } from "../lib/db";
import { verifyClientAccess } from "../lib/verify-client-access";

const router = Router();
router.use(requireAuth);
router.use(requireAgencyOrPortal);

/** POST /ads/campaigns — create campaign (draft, editors only) */
router.post("/campaigns", requireWriteAccess, async (req, res) => {
  const body = req.body ?? {};
  const { clientId, connectionId, name, objective, budget, targeting, schedule } = body as {
    clientId: string;
    connectionId: string;
    name: string;
    objective: string;
    budget: { daily?: number; lifetime?: number; currency: string };
    targeting: Record<string, unknown>;
    schedule?: { startDate: string; endDate?: string };
  };
  if (!clientId || !connectionId || !name || !objective) {
    return res.status(400).json({ error: "clientId, connectionId, name, objective required" });
  }
  const allowed = await verifyClientAccess(req.user!, clientId);
  if (!allowed) return res.status(403).json({ error: "Forbidden" });
  const conn = await prisma.platformConnection.findFirst({
    where: { id: connectionId, clientId },
  });
  if (!conn) return res.status(404).json({ error: "Connection not found" });
  const campaign = await prisma.adCampaign.create({
    data: {
      clientId,
      connectionId,
      platform: conn.platform,
      name,
      objective,
      budget: budget ?? { currency: "USD" },
      targeting: (targeting ?? {}) as Prisma.InputJsonValue,
      schedule: schedule ? (schedule as object) : undefined,
      status: "draft",
    },
  });
  res.status(201).json(campaign);
});

/** GET /ads/campaigns — list campaigns */
router.get("/campaigns", async (req, res) => {
  const clientId = req.query.clientId as string;
  if (!clientId) return res.status(400).json({ error: "clientId required" });
  const allowedList = await verifyClientAccess(req.user!, clientId);
  if (!allowedList) return res.status(403).json({ error: "Forbidden" });
  const list = await prisma.adCampaign.findMany({
    where: { clientId },
    orderBy: { createdAt: "desc" },
    include: { connection: { select: { platform: true, accountName: true } }, adSets: { include: { _count: { select: { ads: true } } } } },
  });
  res.json(list);
});

/** PATCH /ads/campaigns/:id — update campaign (editors only) */
router.patch("/campaigns/:id", requireWriteAccess, async (req, res) => {
  const id = req.params.id;
  const campaign = await prisma.adCampaign.findUnique({ where: { id } });
  if (!campaign) return res.status(404).json({ error: "Campaign not found" });
  const allowedPatch = await verifyClientAccess(req.user!, campaign.clientId);
  if (!allowedPatch) return res.status(403).json({ error: "Forbidden" });
  const body = req.body ?? {};
  const data: Record<string, unknown> = {};
  if (body.name !== undefined) data.name = body.name;
  if (body.objective !== undefined) data.objective = body.objective;
  if (body.budget !== undefined) data.budget = body.budget;
  if (body.targeting !== undefined) data.targeting = body.targeting;
  if (body.schedule !== undefined) data.schedule = body.schedule;
  if (body.status !== undefined && ["draft", "pending_review", "active", "paused", "completed"].includes(body.status)) data.status = body.status;
  const updated = await prisma.adCampaign.update({
    where: { id },
    data: data as any,
  });
  res.json(updated);
});

/** POST /ads/campaigns/:id/launch — launch campaign (editors only) */
router.post("/campaigns/:id/launch", requireWriteAccess, async (req, res) => {
  const id = req.params.id;
  const campaign = await prisma.adCampaign.findUnique({ where: { id }, include: { connection: true } });
  if (!campaign) return res.status(404).json({ error: "Campaign not found" });
  const allowedLaunch = await verifyClientAccess(req.user!, campaign.clientId);
  if (!allowedLaunch) return res.status(403).json({ error: "Forbidden" });
  if (campaign.status !== "draft" && campaign.status !== "paused") {
    return res.status(400).json({ error: "Campaign must be draft or paused to launch" });
  }
  const adapter = (await import("../platforms")).getAdapter(campaign.platform);
  if (adapter && "createCampaign" in adapter && typeof (adapter as any).createCampaign === "function") {
    try {
      const { decrypt } = await import("../lib/encryption");
      const result = await (adapter as any).createCampaign(
        { ...campaign.connection, accessToken: decrypt(campaign.connection.accessToken), refreshToken: campaign.connection.refreshToken ? decrypt(campaign.connection.refreshToken) : null },
        { name: campaign.name, objective: campaign.objective, budget: campaign.budget as any, targeting: campaign.targeting as any, schedule: campaign.schedule as any }
      );
      await prisma.adCampaign.update({
        where: { id },
        data: { status: "active", platformCampaignId: result.platformCampaignId, platformData: result.platformData ?? undefined },
      });
      return res.json({ ok: true, platformCampaignId: result.platformCampaignId });
    } catch (e) {
      return res.status(502).json({ error: e instanceof Error ? e.message : "Launch failed" });
    }
  }
  res.status(501).json({ error: "Ad launch not yet implemented for this platform" });
});

/** POST /ads/campaigns/:id/pause — pause campaign (editors only) */
router.post("/campaigns/:id/pause", requireWriteAccess, async (req, res) => {
  const id = req.params.id;
  const campaign = await prisma.adCampaign.findUnique({ where: { id } });
  if (!campaign) return res.status(404).json({ error: "Campaign not found" });
  const allowedPause = await verifyClientAccess(req.user!, campaign.clientId);
  if (!allowedPause) return res.status(403).json({ error: "Forbidden" });
  await prisma.adCampaign.update({
    where: { id },
    data: { status: "paused" },
  });
  res.json({ ok: true });
});

/** GET /ads/campaigns/:id/insights — campaign metrics */
router.get("/campaigns/:id/insights", async (req, res) => {
  const id = req.params.id;
  const campaign = await prisma.adCampaign.findUnique({ where: { id } });
  if (!campaign) return res.status(404).json({ error: "Campaign not found" });
  const allowedInsights = await verifyClientAccess(req.user!, campaign.clientId);
  if (!allowedInsights) return res.status(403).json({ error: "Forbidden" });
  if (!campaign.platformCampaignId) {
    return res.json({ impressions: 0, reach: 0, spend: 0, clicks: 0, conversions: 0 });
  }
  res.json({ impressions: 0, reach: 0, spend: 0, clicks: 0, conversions: 0, message: "Fetch from platform API when implemented" });
});

export { router as adsRoutes };
