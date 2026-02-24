import { Router } from "express";
import { prisma } from "../lib/db";

const router = Router();

/** GET /internal/users/:userId/stakeholder-memberships - used by Auth for JWT */
router.get("/users/:userId/stakeholder-memberships", async (req, res) => {
  const { userId } = req.params;
  const list = await prisma.clientStakeholder.findMany({
    where: { userId },
    select: { clientId: true, role: true },
  });
  return res.json({ memberships: list.map((s) => ({ clientId: s.clientId, role: s.role })) });
});

/** GET /internal/agency/:agencyId/usage - used by BFF or Platform for usage stats */
router.get("/agency/:agencyId/usage", async (req, res) => {
  const { agencyId } = req.params;
  const clients = await prisma.client.findMany({
    where: { agencyId },
    select: {
      id: true,
      businessName: true,
      _count: {
        select: {
          contentCalendar: true,
          campaigns: true,
          creatives: true,
          connectedPlatforms: true,
          stakeholders: true,
          socialHandles: true,
          brandAssets: true,
        },
      },
      marketingStrategy: { select: { id: true } },
      requirements: { select: { id: true } },
    },
  });
  const byClient = clients.map((c) => ({
    clientId: c.id,
    businessName: c.businessName,
    usage: {
      strategy: c.marketingStrategy ? 1 : 0,
      content_items: c._count.contentCalendar,
      campaigns: c._count.campaigns,
      creatives: c._count.creatives,
      platform_connections: c._count.connectedPlatforms,
      stakeholders: c._count.stakeholders,
      requirements: c.requirements ? 1 : 0,
      social_handles: c._count.socialHandles,
      brand_assets: c._count.brandAssets,
    },
  }));
  const totals = {
    clients: byClient.length,
    strategy: byClient.reduce((s, r) => s + r.usage.strategy, 0),
    content_items: byClient.reduce((s, r) => s + r.usage.content_items, 0),
    campaigns: byClient.reduce((s, r) => s + r.usage.campaigns, 0),
    creatives: byClient.reduce((s, r) => s + r.usage.creatives, 0),
    platform_connections: byClient.reduce((s, r) => s + r.usage.platform_connections, 0),
    stakeholders: byClient.reduce((s, r) => s + r.usage.stakeholders, 0),
    requirements: byClient.reduce((s, r) => s + r.usage.requirements, 0),
    social_handles: byClient.reduce((s, r) => s + r.usage.social_handles, 0),
    brand_assets: byClient.reduce((s, r) => s + r.usage.brand_assets, 0),
  };
  return res.json({ byClient, totals });
});

/** GET /internal/clients/:clientId/owner - returns { agencyId } for access verification (e.g. Social service) */
router.get("/clients/:clientId/owner", async (req, res) => {
  const { clientId } = req.params;
  const client = await prisma.client.findUnique({
    where: { id: clientId },
    select: { agencyId: true },
  });
  if (!client) return res.status(404).json({ error: "Client not found" });
  return res.json({ agencyId: client.agencyId });
});

/** GET /internal/clients/:clientId/trend-context - used by Social service for trend analysis */
router.get("/clients/:clientId/trend-context", async (req, res) => {
  const { clientId } = req.params;
  const client = await prisma.client.findUnique({
    where: { id: clientId },
    select: { industry: true, targetAudience: true, competitorWebsites: true, marketingGoals: true, businessDescription: true },
  });
  if (!client) return res.status(404).json({ error: "Client not found" });
  return res.json({
    industry: client.industry,
    targetAudience: client.targetAudience,
    competitors: Array.isArray(client.competitorWebsites) ? client.competitorWebsites : [],
    goals: Array.isArray(client.marketingGoals) ? client.marketingGoals : [],
    businessDescription: client.businessDescription,
  });
});

/** GET /internal/approvals/check?contentId= - used by Social service before auto-publish */
router.get("/approvals/check", async (req, res) => {
  const contentId = req.query.contentId as string;
  if (!contentId) return res.status(400).json({ error: "contentId required" });
  const request = await prisma.approvalRequest.findFirst({
    where: { contentId, type: "content_publish" },
    orderBy: { createdAt: "desc" },
  });
  if (!request) return res.json({ approved: true });
  return res.json({ approved: request.status === "approved" });
});

/** POST /internal/metrics - used by Social service insights worker to push platform metrics (upsert by day) */
router.post("/metrics", async (req, res) => {
  const body = req.body ?? {};
  const { clientId, platform, date, impressions, clicks, engagements, conversions, spend, revenue } = body;
  if (!clientId || !platform || !date) return res.status(400).json({ error: "clientId, platform, date required" });
  const d = new Date(date);
  const startOfDay = new Date(d);
  startOfDay.setUTCHours(0, 0, 0, 0);
  const endOfDay = new Date(d);
  endOfDay.setUTCHours(23, 59, 59, 999);
  const existing = await prisma.performanceMetric.findFirst({
    where: { clientId, platform, date: { gte: startOfDay, lte: endOfDay } },
  });
  const data = {
    impressions: Number(impressions) || 0,
    clicks: Number(clicks) || 0,
    engagements: Number(engagements) || 0,
    conversions: Number(conversions) || 0,
    spend: Number(spend) || 0,
    revenue: revenue != null ? Number(revenue) : null,
  };
  if (existing) {
    await prisma.performanceMetric.update({
      where: { id: existing.id },
      data,
    });
    return res.json({ id: existing.id });
  }
  const created = await prisma.performanceMetric.create({
    data: {
      clientId,
      platform,
      date: startOfDay,
      ...data,
    },
  });
  return res.status(201).json(created);
});

/** GET /internal/content/:contentId - used by Social service publish worker */
router.get("/content/:contentId", async (req, res) => {
  const { contentId } = req.params;
  const item = await prisma.contentItem.findUnique({
    where: { id: contentId },
    select: { id: true, clientId: true, caption: true, title: true, imageUrl: true, videoUrl: true, hashtags: true, platform: true },
  });
  if (!item) return res.status(404).json({ error: "Content not found" });
  return res.json(item);
});

/** PATCH /internal/content/:contentId - used by Social service after publish */
router.patch("/content/:contentId", async (req, res) => {
  const { contentId } = req.params;
  const body = req.body ?? {};
  const data: Record<string, unknown> = {};
  if (body.posted === true) {
    data.posted = true;
    data.postedAt = body.postedAt ? new Date(body.postedAt as string) : new Date();
  }
  const updated = await prisma.contentItem.updateMany({
    where: { id: contentId },
    data: data as any,
  });
  if (updated.count === 0) return res.status(404).json({ error: "Content not found" });
  const item = await prisma.contentItem.findUnique({ where: { id: contentId } });
  return res.json(item);
});

export { router as internalRoutes };
