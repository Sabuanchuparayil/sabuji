import { Router } from "express";
import { prisma } from "../lib/db";
import { internalFetch } from "../lib/internal-fetch";
import { getServiceUrl } from "../lib/env";

const router = Router();

/** GET /internal/users/:userId/export-data - GDPR export: stakeholder memberships, clients created, approval requests */
router.get("/users/:userId/export-data", async (req, res) => {
  const { userId } = req.params;
  const stakeholders = await prisma.clientStakeholder.findMany({
    where: { userId },
    include: { client: { select: { id: true, businessName: true } } },
  });
  const clientsCreated = await prisma.client.findMany({
    where: { createdById: userId },
    select: { id: true, businessName: true, industry: true, createdAt: true },
  });
  const approvalRequests = await prisma.approvalRequest.findMany({
    where: { requestedBy: userId },
    select: { id: true, clientId: true, contentId: true, type: true, status: true, createdAt: true },
    orderBy: { createdAt: "desc" },
    take: 200,
  });
  return res.json({
    stakeholderMemberships: stakeholders.map((s) => ({
      clientId: s.clientId,
      clientName: s.client.businessName,
      role: s.role,
      invitedBy: s.invitedBy,
      inviteAcceptedAt: s.inviteAcceptedAt,
      createdAt: s.createdAt,
    })),
    clientsCreated: clientsCreated.map((c) => ({
      id: c.id,
      businessName: c.businessName,
      industry: c.industry,
      createdAt: c.createdAt,
    })),
    approvalRequests: approvalRequests.map((a) => ({
      id: a.id,
      clientId: a.clientId,
      contentId: a.contentId,
      type: a.type,
      status: a.status,
      createdAt: a.createdAt,
    })),
  });
});

/** POST /internal/users/:userId/delete - GDPR deletion: remove user data from Clients */
router.post("/users/:userId/delete", async (req, res) => {
  const { userId } = req.params;
  await prisma.clientStakeholder.deleteMany({ where: { userId } });
  await prisma.client.updateMany({ where: { createdById: userId }, data: { createdById: null } });
  await prisma.approvalRequest.updateMany(
    { where: { requestedBy: userId }, data: { requestedBy: "deleted" } }
  );
  await prisma.approvalRequest.updateMany(
    { where: { reviewedBy: userId }, data: { reviewedBy: "deleted" } }
  );
  await prisma.creative.updateMany({ where: { uploadedBy: userId }, data: { uploadedBy: null } });
  await prisma.clientShare.updateMany({ where: { sharedBy: userId }, data: { sharedBy: "deleted" } });
  await prisma.clientInvite.updateMany({ where: { createdBy: userId }, data: { createdBy: "deleted" } });
  return res.json({ ok: true });
});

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
  const socialUrl = getServiceUrl("SOCIAL_SERVICE_URL", "http://localhost:4004");
  let connectionCounts: Record<string, number> = {};
  if (socialUrl) {
    try {
      const ccRes = await internalFetch(`${socialUrl}/internal/agency/${agencyId}/connection-counts`);
      if (ccRes.ok) connectionCounts = (await ccRes.json()) as Record<string, number>;
    } catch {
      // Non-fatal: usage will show 0 for connections
    }
  }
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
      platform_connections: connectionCounts[c.id] ?? 0,
      stakeholders: c._count.stakeholders,
      requirements: c.requirements ? 1 : 0,
      social_handles: c._count.socialHandles,
      brand_assets: c._count.brandAssets,
    },
  }));
  const now = new Date();
  const startOfMonth = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const contentThisMonth = await prisma.contentItem.count({
    where: { client: { agencyId }, createdAt: { gte: startOfMonth } },
  });
  const totals = {
    clients: byClient.length,
    strategy: byClient.reduce((s, r) => s + r.usage.strategy, 0),
    content_items: byClient.reduce((s, r) => s + r.usage.content_items, 0),
    content_items_this_month: contentThisMonth,
    campaigns: byClient.reduce((s, r) => s + r.usage.campaigns, 0),
    creatives: byClient.reduce((s, r) => s + r.usage.creatives, 0),
    platform_connections: byClient.reduce((s, r) => s + r.usage.platform_connections, 0), // from Social service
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

/** POST /internal/approvals/create - used by Social service when scheduling with needsApproval or campaign launch */
router.post("/approvals/create", async (req, res) => {
  const body = req.body ?? {};
  const { clientId, contentId, campaignId, type, requestedBy } = body;
  if (!clientId || !type || !requestedBy) return res.status(400).json({ error: "clientId, type, requestedBy required" });
  if (!contentId && !campaignId) return res.status(400).json({ error: "contentId or campaignId required" });
  const created = await prisma.approvalRequest.create({
    data: { clientId, contentId: contentId ?? null, campaignId: campaignId ?? null, type: type ?? "content_publish", status: "pending", requestedBy },
  });
  const admins = await prisma.clientStakeholder.findMany({ where: { clientId, role: "CLIENT_ADMIN" }, select: { userId: true } });
  if (admins.length > 0) {
    const authUrl = getServiceUrl("AUTH_SERVICE_URL", "http://localhost:4001");
    const ids = admins.map((a) => a.userId).join(",");
    const uRes = await internalFetch(`${authUrl}/internal/users?ids=${ids}`);
    if (uRes.ok) {
      const users = (await uRes.json()) as { id: string; email?: string }[];
      const emails = users.map((u) => u.email).filter(Boolean) as string[];
      const client = await prisma.client.findUnique({ where: { id: clientId }, select: { businessName: true, agencyId: true } });
      const { sendApprovalRequestEmail } = await import("../lib/email");
      sendApprovalRequestEmail(emails, client?.businessName ?? "Brand", type === "content_publish" ? "content publish" : type === "campaign_launch" ? "campaign launch" : type).catch((err) => {
        console.warn("Approval email send failed:", err);
      });
    }
    import("../lib/notify-in-app").then(({ createNotifications }) =>
      createNotifications({
        userIds: admins.map((a) => a.userId),
        type: "approval_requested",
        title: "Approval requested",
        body: `Approval requested for ${type === "content_publish" ? "content publish" : type === "campaign_launch" ? "campaign launch" : type}.`,
        link: `/portal/${clientId}/approvals`,
        metadata: { clientId, contentId, type },
        agencyId: undefined,
      }).catch(() => {})
    );
  }
  return res.status(201).json(created);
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
