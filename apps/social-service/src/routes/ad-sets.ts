import { Router } from "express";
import { Prisma } from "../generated/social-client/client";
import { requireWriteAccess } from "../middleware/tenant";
import { prisma } from "../lib/db";
import { verifyClientAccess } from "../lib/verify-client-access";

const router = Router();

const AD_SET_STATUSES = ["draft", "active", "paused", "archived"] as const;

/** POST /ad-sets — create ad set under campaign */
router.post("/ad-sets", requireWriteAccess, async (req, res) => {
  const body = req.body ?? {};
  const { campaignId, name, budget, targeting, status } = body as {
    campaignId: string;
    name: string;
    budget?: Record<string, unknown>;
    targeting?: Record<string, unknown>;
    status?: string;
  };
  if (!campaignId || !name?.trim()) {
    return res.status(400).json({ error: "campaignId and name required" });
  }
  const campaign = await prisma.adCampaign.findUnique({ where: { id: campaignId } });
  if (!campaign) return res.status(404).json({ error: "Campaign not found" });
  const allowed = await verifyClientAccess(req.user!, campaign.clientId);
  if (!allowed) return res.status(403).json({ error: "Forbidden" });
  const st = status && AD_SET_STATUSES.includes(status as (typeof AD_SET_STATUSES)[number]) ? status : "draft";
  const adSet = await prisma.adSet.create({
    data: {
      campaignId,
      name: name.trim(),
      budget: budget ? (budget as Prisma.InputJsonValue) : undefined,
      targeting: targeting ? (targeting as Prisma.InputJsonValue) : undefined,
      status: st,
    },
  });
  res.status(201).json(adSet);
});

/** GET /ad-sets?campaignId= — list ad sets for campaign */
router.get("/ad-sets", async (req, res) => {
  const campaignId = req.query.campaignId as string;
  if (!campaignId) return res.status(400).json({ error: "campaignId required" });
  const campaign = await prisma.adCampaign.findUnique({ where: { id: campaignId } });
  if (!campaign) return res.status(404).json({ error: "Campaign not found" });
  const allowed = await verifyClientAccess(req.user!, campaign.clientId);
  if (!allowed) return res.status(403).json({ error: "Forbidden" });
  const items = await prisma.adSet.findMany({
    where: { campaignId },
    orderBy: { createdAt: "asc" },
    include: { _count: { select: { ads: true } } },
  });
  res.json({ items });
});

/** PATCH /ad-sets/:id */
router.patch("/ad-sets/:id", requireWriteAccess, async (req, res) => {
  const id = req.params.id;
  const adSet = await prisma.adSet.findUnique({
    where: { id },
    include: { campaign: true },
  });
  if (!adSet) return res.status(404).json({ error: "Ad set not found" });
  const allowed = await verifyClientAccess(req.user!, adSet.campaign.clientId);
  if (!allowed) return res.status(403).json({ error: "Forbidden" });
  const body = req.body ?? {};
  const data: Record<string, unknown> = {};
  if (body.name !== undefined) data.name = body.name;
  if (body.budget !== undefined) data.budget = body.budget;
  if (body.targeting !== undefined) data.targeting = body.targeting;
  if (body.platformAdSetId !== undefined) data.platformAdSetId = body.platformAdSetId;
  if (body.status !== undefined && AD_SET_STATUSES.includes(body.status)) data.status = body.status;
  const updated = await prisma.adSet.update({
    where: { id },
    data: data as any,
  });
  res.json(updated);
});

/** DELETE /ad-sets/:id */
router.delete("/ad-sets/:id", requireWriteAccess, async (req, res) => {
  const id = req.params.id;
  const adSet = await prisma.adSet.findUnique({
    where: { id },
    include: { campaign: true },
  });
  if (!adSet) return res.status(404).json({ error: "Ad set not found" });
  const allowed = await verifyClientAccess(req.user!, adSet.campaign.clientId);
  if (!allowed) return res.status(403).json({ error: "Forbidden" });
  await prisma.adSet.delete({ where: { id } });
  res.json({ ok: true });
});

export { router as adSetsRoutes };
