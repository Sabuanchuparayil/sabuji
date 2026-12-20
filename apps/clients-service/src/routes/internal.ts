import { svcLog} from "@sabuji/shared";
import { Router } from "express";
import { prisma } from "../lib/db";
import { internalFetch } from "../lib/internal-fetch";
import { getServiceUrl } from "../lib/env";
import { executePulseScan, getClientMarket } from "../lib/pulse-engine";
import { dispatchWebhook } from "../lib/webhook-dispatcher";
import { resolveSetting, invalidateSettingsCache } from "../lib/platform-settings";
import { canRunPulseCheck } from "../lib/pulse-prerequisites";
import { runScheduledReportEmails } from "../lib/scheduled-reports";
import { runAdSyncCron } from "../lib/ad-sync-cron";
import { runTrendRefreshCron } from "../lib/trend-refresh-cron";
import { runPulseRefreshCron } from "../lib/pulse-refresh-cron";
import { getActiveListeningKeywords } from "../lib/listening-active-keywords";
import { classifySentiment } from "../lib/sentiment-classifier";
import { checkForCrisis } from "../lib/crisis-detector";
import { ensurePublicMediaUrl, isPublicMediaUrl } from "../lib/storage-public";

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

/** POST /internal/users/:userId/delete - GDPR deletion: remove user data from Clients (atomic) */
router.post("/users/:userId/delete", async (req, res) => {
  const { userId } = req.params;
  await prisma.$transaction([
    prisma.clientStakeholder.deleteMany({ where: { userId } }),
    prisma.client.updateMany({ where: { createdById: userId }, data: { createdById: null } }),
    prisma.approvalRequest.updateMany({ where: { requestedBy: userId }, data: { requestedBy: "deleted" } }),
    prisma.approvalRequest.updateMany({ where: { reviewedBy: userId }, data: { reviewedBy: "deleted" } }),
    prisma.creative.updateMany({ where: { uploadedBy: userId }, data: { uploadedBy: null } }),
    prisma.clientShare.updateMany({ where: { sharedBy: userId }, data: { sharedBy: "deleted" } }),
    prisma.clientInvite.updateMany({ where: { createdBy: userId }, data: { createdBy: "deleted" } }),
    prisma.contentComment.updateMany({ where: { userId }, data: { userId: "deleted" } }),
    prisma.teamTask.updateMany({ where: { assigneeId: userId }, data: { assigneeId: null } }),
    prisma.teamTask.updateMany({ where: { assignedBy: userId }, data: { assignedBy: "deleted" } }),
  ]);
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

/** POST /internal/clients/:clientId/platform-connections/sync — mirror OAuth connections from social-service */
router.post("/clients/:clientId/platform-connections/sync", async (req, res) => {
  const { clientId } = req.params;
  const client = await prisma.client.findUnique({ where: { id: clientId }, select: { id: true } });
  if (!client) return res.status(404).json({ error: "Client not found" });

  const body = req.body as {
    connections?: Array<{
      platform: string;
      accountName: string;
      accountHandle: string;
      platformUserId: string;
      accessToken?: string;
      refreshToken?: string | null;
      expiresAt?: string | null;
    }>;
  };
  const incoming = body.connections ?? [];
  const syncedKeys = new Set<string>();

  for (const c of incoming) {
    const platformRaw = c.platform?.trim();
    const platformUserId = c.platformUserId?.trim();
    if (!platformRaw || !platformUserId) continue;
    const platform = platformRaw.toLowerCase();
    const key = `${platform}:${platformUserId}`;
    syncedKeys.add(key);
    await prisma.platformConnection.upsert({
      where: {
        clientId_platform_platformUserId: {
          clientId,
          platform,
          platformUserId,
        },
      },
      create: {
        clientId,
        platform,
        accountName: c.accountName?.trim() || platform,
        accountHandle: c.accountHandle?.trim() || platformUserId,
        platformUserId,
        accessToken: c.accessToken?.trim() || "synced-from-social",
        refreshToken: c.refreshToken?.trim() || null,
        expiresAt: c.expiresAt ? new Date(c.expiresAt) : null,
      },
      update: {
        accountName: c.accountName?.trim() || platform,
        accountHandle: c.accountHandle?.trim() || platformUserId,
        accessToken: c.accessToken?.trim() || undefined,
        refreshToken: c.refreshToken !== undefined ? (c.refreshToken?.trim() || null) : undefined,
        expiresAt: c.expiresAt ? new Date(c.expiresAt) : null,
      },
    });
  }

  const existing = await prisma.platformConnection.findMany({
    where: { clientId },
    select: { id: true, platform: true, platformUserId: true },
  });
  for (const row of existing) {
    const key = `${row.platform.toLowerCase()}:${row.platformUserId.trim()}`;
    if (!syncedKeys.has(key)) {
      await prisma.platformConnection.delete({ where: { id: row.id } });
    }
  }

  return res.json({ ok: true, count: syncedKeys.size });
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

/** GET /internal/clients/:clientId/summary - used by Social service for hashtag analysis context */
router.get("/clients/:clientId/summary", async (req, res) => {
  const { clientId } = req.params;
  const client = await prisma.client.findUnique({
    where: { id: clientId },
    select: { businessName: true, industry: true, targetAudience: true, businessDescription: true, brandTone: true },
  });
  if (!client) return res.status(404).json({ error: "Client not found" });
  return res.json({
    businessName: client.businessName,
    industry: client.industry,
    targetAudience: client.targetAudience,
    businessDescription: client.businessDescription,
    brandTone: client.brandTone,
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
        svcLog.warn("Approval email send failed:", err);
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
    ).catch(() => {});
  }
  return res.status(201).json(created);
});

/** GET /internal/approvals/check?contentId=&clientId= - used by Social service before auto-publish */
router.get("/approvals/check", async (req, res) => {
  const contentId = req.query.contentId as string;
  const clientId = req.query.clientId as string;
  if (!contentId) return res.status(400).json({ error: "contentId required" });
  if (!clientId) return res.status(400).json({ error: "clientId required for tenant isolation" });
  const request = await prisma.approvalRequest.findFirst({
    where: { contentId, clientId, type: "content_publish" },
    orderBy: { createdAt: "desc" },
  });
  if (!request) return res.json({ approved: true });
  return res.json({ approved: request.status === "approved" });
});

/** POST /internal/metrics - used by Social service insights worker to push platform metrics (upsert by day) */
router.post("/metrics", async (req, res) => {
  const body = req.body ?? {};
  const { clientId, platform, date, impressions, clicks, engagements, conversions, spend, revenue, breakdown } = body;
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
    breakdown: breakdown !== undefined ? (breakdown as object) : undefined,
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

/** GET /internal/content/due?before= - returns content items due for auto-publishing.
 *  MUST be defined BEFORE /content/:contentId to avoid Express param shadowing. */
router.get("/content/due", async (req, res) => {
  const before = req.query.before ? new Date(req.query.before as string) : new Date();
  const dueItems = await prisma.contentItem.findMany({
    where: {
      scheduledFor: { lte: before },
      status: { in: ["scheduled", "approved"] },
      posted: false,
      deletedAt: null,
    },
    select: { id: true, clientId: true, platform: true, scheduledFor: true, preferredSocialConnectionId: true },
    take: 50,
    orderBy: { scheduledFor: "asc" },
  });
  if (dueItems.length === 0) return res.json([]);
  const contentIds = dueItems.map((i) => i.id);
  const approvalRows = await prisma.approvalRequest.findMany({
    where: { contentId: { in: contentIds }, type: "content_publish" },
    orderBy: { createdAt: "desc" },
    select: { contentId: true, status: true },
  });
  const latestApprovalByContent = new Map<string, string>();
  for (const row of approvalRows) {
    if (row.contentId && !latestApprovalByContent.has(row.contentId)) {
      latestApprovalByContent.set(row.contentId, row.status);
    }
  }
  const filtered = dueItems.filter((item) => {
    const st = latestApprovalByContent.get(item.id);
    if (!st) return true;
    return st === "approved";
  });
  return res.json(filtered);
});

/** GET /internal/content/:contentId?clientId= - used by Social service publish worker */
router.get("/content/:contentId", async (req, res) => {
  const { contentId } = req.params;
  const clientId = req.query.clientId as string | undefined;
  const where: { id: string; clientId?: string; deletedAt: null } = { id: contentId, deletedAt: null };
  if (clientId) where.clientId = clientId;
  const item = await prisma.contentItem.findFirst({
    where,
    select: { id: true, clientId: true, caption: true, title: true, imageUrl: true, videoUrl: true, hashtags: true, platform: true },
  });
  if (!item) return res.status(404).json({ error: "Content not found" });

  // Publish workers need publicly fetchable media URLs (Meta/X cannot use data: URIs).
  let imageUrl = item.imageUrl;
  let videoUrl = item.videoUrl;
  const mediaUpdates: { imageUrl?: string | null; videoUrl?: string | null } = {};
  if (imageUrl?.startsWith("data:")) {
    try {
      const publicized = await ensurePublicMediaUrl(imageUrl, { folder: "content" });
      if (publicized && isPublicMediaUrl(publicized)) {
        imageUrl = publicized;
        mediaUpdates.imageUrl = publicized;
      }
    } catch (e) {
      svcLog.warn("[internal/content] image data-URI persist failed:", e instanceof Error ? e.message : e);
    }
  }
  if (videoUrl?.startsWith("data:")) {
    try {
      const publicized = await ensurePublicMediaUrl(videoUrl, { folder: "content" });
      if (publicized && isPublicMediaUrl(publicized)) {
        videoUrl = publicized;
        mediaUpdates.videoUrl = publicized;
      }
    } catch (e) {
      svcLog.warn("[internal/content] video data-URI persist failed:", e instanceof Error ? e.message : e);
    }
  }
  if (Object.keys(mediaUpdates).length > 0) {
    await prisma.contentItem.updateMany({
      where: { id: contentId, clientId: item.clientId },
      data: mediaUpdates,
    }).catch(() => {});
  }

  return res.json({ ...item, imageUrl, videoUrl });
});

/** PATCH /internal/content/:contentId - used by Social service after publish */
router.patch("/content/:contentId", async (req, res) => {
  const { contentId } = req.params;
  const body = req.body ?? {};
  const clientId = typeof body.clientId === "string" ? body.clientId : undefined;
  if (!clientId) {
    return res.status(400).json({ error: "clientId required in body for tenant isolation" });
  }
  const data: Record<string, unknown> = {};
  if (body.posted === true) {
    data.posted = true;
    data.postedAt = body.postedAt ? new Date(body.postedAt as string) : new Date();
    data.status = "published";
  }
  if (body.status && !data.status) data.status = body.status;
  if (body.publishError !== undefined) data.publishError = body.publishError;
  if (body.preferredSocialConnectionId !== undefined) {
    const psc = body.preferredSocialConnectionId;
    data.preferredSocialConnectionId =
      typeof psc === "string" && psc.trim() ? psc.trim() : null;
  }
  const updated = await prisma.contentItem.updateMany({
    where: { id: contentId, clientId },
    data: data as any,
  });
  if (updated.count === 0) return res.status(404).json({ error: "Content not found" });
  const item = await prisma.contentItem.findFirst({ where: { id: contentId, clientId } });

  if (data.status === "published" && item?.clientId) {
    dispatchWebhook(item.clientId, "content.published", { contentId, postedAt: data.postedAt }).catch(() => {});
  }

  return res.json(item);
});

/**
 * POST /internal/create-onboarding-client
 * Called by platform-service during public onboarding link completion.
 * Creates a minimal client with onboardingStatus="kyc" and auto-triggers pulse scan.
 */
router.post("/create-onboarding-client", async (req, res) => {
  const { agencyId, createdById, businessName, industry, businessDescription, websiteUrl, contactEmail, contactName } = req.body ?? {};
  if (!agencyId || !businessName || !industry) {
    return res.status(400).json({ error: "agencyId, businessName, and industry are required" });
  }

  const client = await prisma.client.create({
    data: {
      agencyId,
      createdById: createdById ?? null,
      businessName: String(businessName).trim(),
      industry: String(industry).trim(),
      businessDescription: businessDescription ? String(businessDescription).trim() : "",
      targetAudience: "",
      primaryGoal: "brand_awareness",
      targetMetrics: {},
      budget: {},
      websiteUrl: websiteUrl ? String(websiteUrl).trim() : null,
      contactEmail: contactEmail ? String(contactEmail).trim() : null,
      contactName: contactName ? String(contactName).trim() : null,
      onboardingStatus: "kyc",
    },
  });

  // Link the creating user as CLIENT_ADMIN stakeholder
  if (createdById) {
    await prisma.clientStakeholder.create({
      data: {
        clientId: client.id,
        userId: createdById,
        role: "CLIENT_ADMIN",
        invitedBy: "system_onboarding",
        inviteAcceptedAt: new Date(),
      },
    }).catch(() => {});
  }

  const withHandles = await prisma.client.findUnique({
    where: { id: client.id },
    include: {
      socialHandles: true,
      connectedPlatforms: { select: { accountHandle: true } },
    },
  });
  if (withHandles && canRunPulseCheck(withHandles).ok) {
    setImmediate(async () => {
      try {
        const pulseUrl = `http://localhost:${process.env.PORT ?? 4003}/internal/trigger-pulse`;
        await internalFetch(pulseUrl, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ clientId: client.id }),
        });
      } catch (e) {
        svcLog.warn("Auto pulse trigger failed for onboarding client", { clientId: client.id, err: e instanceof Error ? e.message : e });
      }
    });
  }

  return res.status(201).json({ id: client.id, businessName: client.businessName, onboardingStatus: client.onboardingStatus });
});

/**
 * POST /internal/trigger-pulse
 * Internal-only endpoint to trigger a pulse scan for a client.
 */
router.post("/trigger-pulse", async (req, res) => {
  const { clientId } = req.body ?? {};
  if (!clientId) return res.status(400).json({ error: "clientId required" });

  const client = await prisma.client.findUnique({
    where: { id: clientId },
    include: {
      socialHandles: true,
      connectedPlatforms: { select: { accountHandle: true } },
    },
  });
  if (!client) return res.status(404).json({ error: "Client not found" });

  const gate = canRunPulseCheck(client);
  if (!gate.ok) {
    return res.status(400).json({ error: gate.error, code: "PULSE_PREREQUISITES" });
  }

  await prisma.client.update({
    where: { id: clientId },
    data: { onboardingStatus: "scanning" },
  });

  return res.json({ triggered: true, clientId });
});

/**
 * POST /internal/competitor-intelligence
 * Called by social-service trend worker when competitor moves are detected.
 */
router.post("/competitor-intelligence", async (req, res) => {
  const { clientId, competitorMoves, competitors } = req.body ?? {};
  if (!clientId || !Array.isArray(competitorMoves)) {
    return res.status(400).json({ error: "clientId and competitorMoves[] required" });
  }
  try {
    const { processCompetitorIntelligence } = await import("./competitors");
    await processCompetitorIntelligence(clientId, competitorMoves, competitors ?? []);
    return res.json({ processed: competitorMoves.length });
  } catch (e) {
    svcLog.error("Competitor intelligence processing failed:", e);
    return res.status(500).json({ error: "Processing failed" });
  }
});

/**
 * POST /internal/cron/scheduled-reports
 * Run from Railway Cron / external scheduler daily (e.g. 09:00 UTC). Requires INTERNAL_SERVICE_TOKEN.
 * Sends HTML performance reports by email for clients with discoveryExtras.reportSchedule.
 */
router.post("/cron/scheduled-reports", async (_req, res) => {
  try {
    const result = await runScheduledReportEmails();
    return res.json({ ...result, ok: true as const });
  } catch (e) {
    svcLog.error("[cron/scheduled-reports]", e);
    return res.status(500).json({ ok: false as const, error: "scheduled-reports cron failed" });
  }
});

/**
 * POST /internal/cron/ad-sync
 * About every 6 hours: enqueue metrics refresh for active and paused campaigns that already have a platform id.
 */
router.post("/cron/ad-sync", async (_req, res) => {
  try {
    const result = await runAdSyncCron();
    return res.json({ ...result, ok: true as const });
  } catch (e) {
    svcLog.error("[cron/ad-sync]", e);
    return res.status(500).json({ ok: false as const, error: "ad-sync cron failed" });
  }
});

/**
 * POST /internal/cron/trend-refresh
 * Daily: enqueue AI trend reports for agencies with trend_intelligence (via social-service BullMQ).
 * Set TREND_CRON_MAX_CLIENTS (default 50). Requires SOCIAL_SERVICE_URL, PLATFORM_SERVICE_URL, INTERNAL_SERVICE_TOKEN.
 */
router.post("/cron/trend-refresh", async (_req, res) => {
  try {
    const result = await runTrendRefreshCron();
    return res.json({ ...result, ok: true as const });
  } catch (e) {
    svcLog.error("[cron/trend-refresh]", e);
    return res.status(500).json({ ok: false as const, error: "trend-refresh cron failed" });
  }
});

/**
 * POST /internal/cron/pulse-refresh
 * Scheduled full Pulse scans for eligible brands (stale by PULSE_CRON_MIN_HOURS_BETWEEN, default 168h).
 * Does not use manual daily quota. Set PULSE_CRON_MAX_CLIENTS (default 15). Requires INTERNAL_SERVICE_TOKEN.
 */
router.post("/cron/pulse-refresh", async (_req, res) => {
  try {
    const result = await runPulseRefreshCron();
    return res.json({ ...result, ok: true as const });
  } catch (e) {
    svcLog.error("[cron/pulse-refresh]", e);
    return res.status(500).json({ ok: false as const, error: "pulse-refresh cron failed" });
  }
});

/**
 * POST /internal/cron/pulse-snapshots
 * Monthly: upsert PulseSnapshot rows and push anonymized benchmarks to platform-service.
 */
router.post("/cron/pulse-snapshots", async (_req, res) => {
  try {
    const now = new Date();
    const snapshotMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
    const clients = await prisma.client.findMany({
      where: { presenceScore: { not: null } },
      select: {
        id: true,
        agencyId: true,
        presenceScore: true,
        presenceBreakdown: true,
        industry: true,
        businessLocation: true,
        targetGeographies: true,
      },
    });
    const entries: { industry: string; market: string; score: number }[] = [];
    for (const c of clients) {
      const market = getClientMarket({
        businessLocation: c.businessLocation,
        targetGeographies: c.targetGeographies ?? [],
      });
      const score = c.presenceScore!;
      await prisma.pulseSnapshot.upsert({
        where: {
          clientId_snapshotMonth: { clientId: c.id, snapshotMonth },
        },
        create: {
          clientId: c.id,
          agencyId: c.agencyId,
          score,
          breakdown: (c.presenceBreakdown ?? {}) as object,
          industry: c.industry,
          market,
          snapshotMonth,
        },
        update: {
          score,
          breakdown: (c.presenceBreakdown ?? {}) as object,
          industry: c.industry,
          market,
        },
      });
      entries.push({ industry: c.industry, market, score });
    }
    const platformUrl = getServiceUrl("PLATFORM_SERVICE_URL", "http://localhost:4002");
    let benchmarkPushed = 0;
    if (entries.length > 0) {
      const ingestRes = await internalFetch(`${platformUrl}/internal/benchmarks/ingest`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ entries }),
      });
      if (ingestRes.ok) {
        benchmarkPushed = entries.length;
      } else {
        svcLog.warn("[cron/pulse-snapshots] benchmark ingest failed", ingestRes.status);
      }
    }
    return res.json({
      snapshotCount: clients.length,
      benchmarkPushed,
      ok: true as const,
    });
  } catch (e) {
    svcLog.error("[cron/pulse-snapshots]", e);
    return res.status(500).json({ ok: false as const, error: "pulse-snapshots cron failed" });
  }
});

/**
 * POST /internal/cron/pulse-auto-rescan
 * Rescan clients whose Pulse is older than 30 days; alert on large drops.
 */
router.post("/cron/pulse-auto-rescan", async (_req, res) => {
  try {
    const max = parseInt(process.env.PULSE_CRON_MAX_CLIENTS ?? "15", 10) || 15;
    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const stale = await prisma.client.findMany({
      where: {
        presenceScore: { not: null },
        pulseGeneratedAt: { lt: thirtyDaysAgo },
      },
      select: { id: true, agencyId: true, businessName: true, presenceScore: true },
      take: max,
      orderBy: { pulseGeneratedAt: "asc" },
    });
    const authUrl = getServiceUrl("AUTH_SERVICE_URL", "http://localhost:4001");
    const platformUrl = getServiceUrl("PLATFORM_SERVICE_URL", "http://localhost:4002");
    let alerts = 0;
    let rescanned = 0;
    for (const client of stale) {
      const oldScore = client.presenceScore!;
      try {
        await executePulseScan(client.id, client.agencyId, "cron");
        rescanned += 1;
      } catch (e) {
        svcLog.warn("[cron/pulse-auto-rescan] scan failed", { clientId: client.id, err: e instanceof Error ? e.message : e });
        continue;
      }
      const updated = await prisma.client.findUnique({
        where: { id: client.id },
        select: { presenceScore: true },
      });
      const newScore = updated?.presenceScore ?? oldScore;
      if (newScore - oldScore > -5) continue;
      try {
        const usersRes = await internalFetch(`${authUrl}/internal/agency/${client.agencyId}/users`);
        if (usersRes.ok) {
          const users = (await usersRes.json()) as { id: string }[];
          const userIds = users.map((u) => u.id);
          if (userIds.length > 0) {
            await internalFetch(`${platformUrl}/internal/notifications`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                userIds,
                agencyId: client.agencyId,
                type: "pulse_score_drop",
                title: "Pulse Score dropped",
                body: `${client.businessName} dropped from ${oldScore} to ${newScore}`,
                link: `/dashboard/${client.id}?tab=pulse`,
              }),
            });
          }
        }
      } catch (e) {
        svcLog.warn("[cron/pulse-auto-rescan] notify failed", e);
      }
      await dispatchWebhook(client.id, "pulse.score_dropped", {
        clientId: client.id,
        oldScore,
        newScore,
        businessName: client.businessName,
      });
      await dispatchWebhook(client.id, "alert.triggered", {
        clientId: client.id,
        alertType: "pulse_score_drop",
        severity: "warning",
        oldScore,
        newScore,
        businessName: client.businessName,
      }).catch(() => {});
      alerts += 1;
    }
    return res.json({ rescanned, alerts, ok: true as const });
  } catch (e) {
    svcLog.error("[cron/pulse-auto-rescan]", e);
    return res.status(500).json({ ok: false as const, error: "pulse-auto-rescan cron failed" });
  }
});

/** GET /internal/leaderboard-data — anonymized client scores for opted-in agencies (platform leaderboard). */
router.get("/leaderboard-data", async (req, res) => {
  const agencyIdsRaw = req.query.agencyIds as string | undefined;
  const industry = req.query.industry as string | undefined;
  const marketFilter = req.query.market as string | undefined;
  if (!agencyIdsRaw) return res.status(400).json({ error: "agencyIds required" });
  const agencyIds = agencyIdsRaw.split(",").map((s) => s.trim()).filter(Boolean);
  if (agencyIds.length === 0) return res.json({ entries: [] });
  const rows = await prisma.client.findMany({
    where: {
      agencyId: { in: agencyIds },
      presenceScore: { not: null },
      ...(industry ? { industry } : {}),
    },
    select: {
      id: true,
      agencyId: true,
      businessName: true,
      presenceScore: true,
      industry: true,
      businessLocation: true,
      targetGeographies: true,
    },
  });
  const entries: Array<{
    clientId: string;
    agencyId: string;
    businessName: string;
    score: number;
    industry: string;
    market: string;
  }> = [];
  for (const c of rows) {
    const m = getClientMarket({
      businessLocation: c.businessLocation,
      targetGeographies: c.targetGeographies ?? [],
    });
    if (marketFilter && m !== marketFilter) continue;
    entries.push({
      clientId: c.id,
      agencyId: c.agencyId,
      businessName: c.businessName,
      score: c.presenceScore!,
      industry: c.industry,
      market: m,
    });
  }
  return res.json({ entries });
});

/** GET /internal/agency/:agencyId/pulse-my-rank — industry rank per client (platform /leaderboard/my-rank). */
router.get("/agency/:agencyId/pulse-my-rank", async (req, res) => {
  const { agencyId } = req.params;
  const clients = await prisma.client.findMany({
    where: { agencyId, presenceScore: { not: null } },
    select: { id: true, businessName: true, presenceScore: true, industry: true },
  });
  const results: Array<{
    clientId: string;
    businessName: string;
    score: number;
    industryRank: number;
    industryTotal: number;
  }> = [];
  for (const c of clients) {
    const industryTotal = await prisma.client.count({
      where: { industry: c.industry, presenceScore: { not: null } },
    });
    const higherCount = await prisma.client.count({
      where: { industry: c.industry, presenceScore: { gt: c.presenceScore! } },
    });
    results.push({
      clientId: c.id,
      businessName: c.businessName,
      score: c.presenceScore!,
      industryRank: higherCount + 1,
      industryTotal,
    });
  }
  return res.json({ clients: results });
});

/** POST /internal/pulse-leads/from-prospect-scan — lead capture from public prospect scan (platform-service). */
router.post("/pulse-leads/from-prospect-scan", async (req, res) => {
  const { websiteUrl, email, prospectScanId } = req.body ?? {};
  if (!websiteUrl || typeof websiteUrl !== "string") {
    return res.status(400).json({ error: "websiteUrl required" });
  }
  let host = "Website";
  try {
    const u = websiteUrl.startsWith("http") ? websiteUrl : `https://${websiteUrl}`;
    host = new URL(u).hostname;
  } catch {
    /* keep default */
  }
  const sid = typeof prospectScanId === "string" && prospectScanId ? prospectScanId : `ps-${Date.now()}`;
  const safeEmail =
    typeof email === "string" && email.includes("@") ? email.trim() : `prospect-scan+${sid}@pending.sabuji.local`;
  await prisma.pulseLead.create({
    data: {
      name: "Prospect",
      email: safeEmail,
      phone: "",
      businessName: host,
      websiteUrl: String(websiteUrl).slice(0, 2048),
      industry: "General",
      country: "Unknown",
      agentName: "prospect-scan",
      sessionId: `prospect-scan-${sid}`,
      source: "prospect_scan",
    },
  });
  return res.status(201).json({ ok: true });
});

/** GET /internal/stats/client-counts-by-agency — { [agencyId]: count } for admin dashboard */
router.get("/stats/client-counts-by-agency", async (_req, res) => {
  const rows = await prisma.client.findMany({
    select: { agencyId: true },
  });
  const map: Record<string, number> = {};
  for (const r of rows) {
    const agencyId = r.agencyId;
    if (!agencyId) continue;
    map[agencyId] = (map[agencyId] ?? 0) + 1;
  }
  return res.json(map);
});

/** GET /internal/integrations — report configured integration status (DB settings + env vars) */
router.get("/integrations", async (_req, res) => {
  const has = (key: string) => !!(process.env[key]?.trim());
  const [serperKey, newsKey, ytKey] = await Promise.all([
    resolveSetting("SERPER_API_KEY"),
    resolveSetting("NEWS_API_KEY"),
    resolveSetting("YOUTUBE_DATA_API_KEY"),
  ]);
  return res.json({
    webSearch: {
      configured: Boolean(serperKey),
      keys: { serper: Boolean(serperKey) },
    },
    newsApi: { configured: Boolean(newsKey) },
    youtubeDataApi: { configured: Boolean(ytKey) },
    ai: {
      claude: has("CLAUDE_API_KEY"),
      openai: has("OPENAI_API_KEY"),
      google: has("GOOGLE_AI_KEY") || has("GEMINI_API_KEY"),
    },
    aiMedia: {
      fal: Boolean(await resolveSetting("FAL_KEY")),
      meta: Boolean(await resolveSetting("META_API_KEY")),
    },
  });
});

/** POST /internal/integrations/test — test a specific integration */
router.post("/integrations/test", async (req, res) => {
  const { integration } = req.body ?? {};
  const results: Array<{ name: string; status: "ok" | "error" | "not_configured"; message?: string }> = [];

  invalidateSettingsCache();
  const resolve = (key: string) => resolveSetting(key);

  const testOne = async (name: string, fn: () => Promise<void>) => {
    try { await fn(); results.push({ name, status: "ok" }); }
    catch (e) { results.push({ name, status: "error", message: e instanceof Error ? e.message : "Failed" }); }
  };

  if (!integration || integration === "serper" || integration === "web_search") {
    const key = await resolve("SERPER_API_KEY");
    if (!key) {
      results.push({ name: "Web Search (Serper)", status: "not_configured", message: "SERPER_API_KEY missing" });
    } else {
      await testOne("Web Search (Serper)", async () => {
        const r = await fetch("https://google.serper.dev/search", {
          method: "POST",
          headers: { "X-API-KEY": key, "Content-Type": "application/json" },
          body: JSON.stringify({ q: "test", num: 1 }),
          signal: AbortSignal.timeout(10_000),
        });
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
      });
    }
  }

  if (!integration || integration === "news_api") {
    const key = await resolve("NEWS_API_KEY");
    if (!key) {
      results.push({ name: "NewsAPI", status: "not_configured", message: "NEWS_API_KEY missing" });
    } else {
      await testOne("NewsAPI", async () => {
        const r = await fetch(`https://newsapi.org/v2/top-headlines?country=us&pageSize=1&apiKey=${encodeURIComponent(key)}`, { signal: AbortSignal.timeout(10_000) });
        if (!r.ok) {
          const d = await r.json().catch(() => ({})) as { message?: string };
          throw new Error(d.message || `HTTP ${r.status}`);
        }
      });
    }
  }

  if (!integration || integration === "youtube_data") {
    const key = await resolve("YOUTUBE_DATA_API_KEY");
    if (!key) {
      results.push({ name: "YouTube Data API", status: "not_configured", message: "YOUTUBE_DATA_API_KEY missing" });
    } else {
      await testOne("YouTube Data API", async () => {
        const r = await fetch(`https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&maxResults=1&q=test&key=${encodeURIComponent(key)}`, { signal: AbortSignal.timeout(10_000) });
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
      });
    }
  }

  return res.json({ results });
});

/** GET /internal/webhooks/all — platform admin: list all webhook endpoints (all agencies) */
router.get("/webhooks/all", async (_req, res) => {
  const list = await prisma.webhookEndpoint.findMany({
    orderBy: { createdAt: "desc" },
    take: 1000,
    select: {
      id: true,
      agencyId: true,
      url: true,
      events: true,
      isActive: true,
      failCount: true,
      lastSentAt: true,
      createdAt: true,
      updatedAt: true,
    },
  });
  return res.json({ items: list });
});

/** PATCH /internal/webhooks/:endpointId/admin-disable — platform admin: force-disable endpoint */
router.patch("/webhooks/:endpointId/admin-disable", async (req, res) => {
  const { endpointId } = req.params;
  const updated = await prisma.webhookEndpoint.updateMany({
    where: { id: endpointId },
    data: { isActive: false },
  });
  if (updated.count === 0) return res.status(404).json({ error: "Webhook endpoint not found" });
  return res.json({ ok: true });
});

/** POST /internal/pulse-leads/confirm — called by social-service when WhatsApp message matches SABUJI-XXXX */
router.post("/pulse-leads/confirm", async (req, res) => {
  const phoneRaw = typeof req.body?.phone === "string" ? req.body.phone.trim() : "";
  const codeRaw = typeof req.body?.code === "string" ? req.body.code.trim() : "";
  if (!phoneRaw || !codeRaw) return res.status(400).json({ error: "phone and code required" });

  const digits = (s: string) => s.replace(/\D/g, "");
  const incoming = digits(phoneRaw);

  const normalizedMsg = codeRaw.toUpperCase().replace(/\s+/g, "");
  const m = normalizedMsg.match(/SABUJI[-]?([A-Z0-9]{4,8})/i);
  const short = m ? m[1].toUpperCase() : normalizedMsg.replace(/^SABUJI-?/i, "").replace(/[^A-Z0-9]/g, "").slice(0, 8);
  if (!short || short.length < 4) return res.status(400).json({ error: "Invalid code format" });

  const candidates = await prisma.pulseLead.findMany({
    where: {
      phoneConfirmed: false,
      confirmCode: { not: null },
      confirmCodeExp: { gt: new Date() },
    },
    orderBy: { createdAt: "desc" },
    take: 100,
  });

  const now = new Date();
  const match = candidates.find((row) => {
    const rc = (row.confirmCode ?? "").toUpperCase();
    const okCode = rc === `SABUJI-${short}` || rc === `SABUJI${short}` || rc.endsWith(short);
    if (!okCode) return false;
    const leadDigits = digits(row.phone);
    if (incoming.length < 7 || leadDigits.length < 7) return false;
    return incoming === leadDigits;
  });

  if (!match) return res.status(404).json({ error: "No matching lead" });

  await prisma.pulseLead.update({
    where: { id: match.id },
    data: { phoneConfirmed: true, status: "confirmed", confirmCode: null, confirmCodeExp: null, updatedAt: now },
  });
  return res.json({ ok: true, sessionId: match.sessionId });
});

/** POST /internal/pulse-leads/assert-valid-signup-token — validate before platform creates agency */
router.post("/pulse-leads/assert-valid-signup-token", async (req, res) => {
  const token = typeof req.body?.token === "string" ? req.body.token.trim() : "";
  const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
  if (!token || !email) return res.status(400).json({ error: "token and email required" });
  const row = await prisma.pulseLead.findUnique({ where: { magicToken: token } });
  const validStatuses = new Set(["approved", "link_sent"]);
  if (!row || !validStatuses.has(row.status)) {
    return res.status(400).json({ error: "Invalid invitation" });
  }
  if (row.email.toLowerCase() !== email) {
    return res.status(400).json({ error: "Email must match the invited address" });
  }
  if (!row.phoneConfirmed) return res.status(400).json({ error: "Invitation not active" });
  if (!row.emailVerifiedAt) return res.status(400).json({ error: "Verify your email first" });
  return res.json({ ok: true });
});

/** POST /internal/pulse-leads/complete-signup — mark lead as registered after successful signup */
router.post("/pulse-leads/complete-signup", async (req, res) => {
  const token = typeof req.body?.token === "string" ? req.body.token.trim() : "";
  const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
  const agencyId = typeof req.body?.agencyId === "string" ? req.body.agencyId.trim() : "";
  const userId = typeof req.body?.userId === "string" ? req.body.userId.trim() : "";
  if (!token || !email) return res.status(400).json({ error: "token and email required" });
  const row = await prisma.pulseLead.findUnique({ where: { magicToken: token } });
  const validStatuses = new Set(["approved", "link_sent"]);
  if (!row || !validStatuses.has(row.status)) {
    return res.status(400).json({ error: "Invalid invitation" });
  }
  if (row.email.toLowerCase() !== email) {
    return res.status(400).json({ error: "Email mismatch" });
  }
  if (!row.emailVerifiedAt) {
    return res.status(400).json({ error: "Email not verified" });
  }
  await prisma.pulseLead.update({
    where: { id: row.id },
    data: { status: "registered", magicToken: null, registeredAt: new Date() },
  });

  let clientId: string | null = null;
  if (agencyId && userId) {
    try {
      const { provisionBrandFromPulseLead } = await import("../lib/pulse-lead-provision-brand");
      const provisioned = await provisionBrandFromPulseLead({ lead: row, agencyId, userId });
      clientId = provisioned?.clientId ?? null;
    } catch (err) {
      svcLog.warn("[pulse-leads/complete-signup] brand provision failed:", err instanceof Error ? err.message : err);
    }
  }

  return res.json({ ok: true, ...(clientId ? { clientId } : {}) });
});

/** GET /internal/listening/active-keywords — for mention poll (social-service / cron) */
router.get("/listening/active-keywords", async (_req, res) => {
  try {
    const keywords = await getActiveListeningKeywords();
    return res.json(keywords);
  } catch (e) {
    svcLog.error("[listening/active-keywords]", e);
    return res.status(500).json({ error: "Failed to load keywords" });
  }
});

/** POST /internal/cron/mention-poll — fetch keywords and forward to social-service poll */
router.post("/cron/mention-poll", async (_req, res) => {
  const socialUrl = getServiceUrl("SOCIAL_SERVICE_URL", "http://localhost:4004").replace(/\/$/, "");
  try {
    const keywords = await getActiveListeningKeywords();
    const pollRes = await internalFetch(`${socialUrl}/internal/mentions/poll`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ keywords }),
    });
    const body = await pollRes.json().catch(() => ({}));
    const envelope =
      body && typeof body === "object" && !Array.isArray(body)
        ? (body as Record<string, unknown>)
        : {};
    // HTTP 200 + ok:true so external schedulers don’t retry when social-service degraded; inspect upstream*.
    return res.status(200).json({
      ...envelope,
      upstreamStatus: pollRes.status,
      upstreamOk: pollRes.ok,
      ok: true as const,
    });
  } catch (e) {
    svcLog.error("[cron/mention-poll]", e);
    return res.status(500).json({ ok: false as const, error: "mention poll failed" });
  }
});

/** POST /internal/mentions/ingest */
router.post("/mentions/ingest", async (req, res) => {
  try {
  const { mentions } = req.body ?? {};
  if (!Array.isArray(mentions) || mentions.length === 0) {
    return res.status(400).json({ error: "mentions array required" });
  }

  type InRow = {
    clientId: string;
    agencyId: string;
    source: string;
    platform?: string | null;
    query: string;
    title?: string | null;
    snippet: string;
    url?: string | null;
    author?: string | null;
    authorHandle?: string | null;
    publishedAt: string;
    sentiment?: string;
    sentimentScore?: number;
    metadata?: unknown;
  };

  const normalized: InRow[] = mentions.map((m: Record<string, unknown>) => ({
    clientId: String(m.clientId ?? ""),
    agencyId: String(m.agencyId ?? ""),
    source: String(m.source ?? "web"),
    platform: m.platform != null ? String(m.platform) : null,
    query: String(m.query ?? ""),
    title: m.title != null ? String(m.title) : null,
    snippet: String(m.snippet ?? ""),
    url: m.url != null ? String(m.url) : null,
    author: m.author != null ? String(m.author) : null,
    authorHandle: m.authorHandle != null ? String(m.authorHandle) : null,
    publishedAt: String(m.publishedAt ?? new Date().toISOString()),
    sentiment: m.sentiment != null ? String(m.sentiment) : undefined,
    sentimentScore: typeof m.sentimentScore === "number" ? m.sentimentScore : undefined,
    metadata: m.metadata,
  }));

  const toClassify = normalized.filter((m) => m.sentiment == null || m.sentimentScore == null);
  const classifiedMap = new Map<number, { sentiment: string; sentimentScore: number }>();
  if (toClassify.length > 0) {
    const indices: number[] = [];
    const payloads: Array<{ title?: string; snippet: string }> = [];
    for (let i = 0; i < normalized.length; i++) {
      if (normalized[i].sentiment == null || normalized[i].sentimentScore == null) {
        indices.push(i);
        payloads.push({ title: normalized[i].title ?? undefined, snippet: normalized[i].snippet });
      }
    }
    const agencyId = normalized[0]?.agencyId ?? null;
    const cls = await classifySentiment(payloads, agencyId);
    for (let k = 0; k < indices.length; k++) {
      classifiedMap.set(indices[k], cls[k]);
    }
  }

  const data: Array<{
    clientId: string;
    agencyId: string;
    source: string;
    platform: string | null;
    query: string;
    title: string | null;
    snippet: string;
    url: string | null;
    author: string | null;
    authorHandle: string | null;
    publishedAt: Date;
    sentiment: string;
    sentimentScore: number;
    metadata: object;
  }> = [];
  for (let i = 0; i < normalized.length; i++) {
    const m = normalized[i];
    const c = classifiedMap.get(i);
    const sentiment = m.sentiment ?? c?.sentiment ?? "neutral";
    const sentimentScore = m.sentimentScore ?? c?.sentimentScore ?? 0;
    const publishedAt = new Date(m.publishedAt);
    if (isNaN(publishedAt.getTime())) {
      return res.status(400).json({ error: `Invalid publishedAt at index ${i}` });
    }
    data.push({
      clientId: m.clientId,
      agencyId: m.agencyId,
      source: m.source,
      platform: m.platform ?? null,
      query: m.query,
      title: m.title ?? null,
      snippet: m.snippet,
      url: m.url ?? null,
      author: m.author ?? null,
      authorHandle: m.authorHandle ?? null,
      publishedAt,
      sentiment,
      sentimentScore,
      metadata: (m.metadata && typeof m.metadata === "object" ? m.metadata : {}) as object,
    });
  }

    const result = await prisma.brandMention.createMany({
      data,
    });
    const uniqueClients = [...new Set(normalized.map((m) => m.clientId))];
    for (const cid of uniqueClients) {
      const agencyId = normalized.find((m) => m.clientId === cid)?.agencyId;
      if (agencyId) {
        await checkForCrisis(cid, agencyId).catch((e) => svcLog.warn("[checkForCrisis]", e));
      }
    }
    return res.json({ inserted: result.count });
  } catch (e) {
    svcLog.error("[mentions/ingest]", e);
    return res.status(500).json({ error: "ingest failed" });
  }
});

/** GET /internal/listening/sentiment-score/:clientId */
router.get("/listening/sentiment-score/:clientId", async (req, res) => {
  const { clientId } = req.params;
  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  const [agg, bySent] = await Promise.all([
    prisma.brandMention.aggregate({
      where: { clientId, createdAt: { gte: thirtyDaysAgo } },
      _avg: { sentimentScore: true },
      _count: { _all: true },
    }),
    prisma.brandMention.groupBy({
      by: ["sentiment"],
      where: { clientId, createdAt: { gte: thirtyDaysAgo } },
      _count: { _all: true },
    }),
  ]);

  const mentionCount = agg._count._all;
  if (mentionCount === 0) {
    return res.json({
      score: 50,
      mentionCount: 0,
      breakdown: { positive: 0, neutral: 0, negative: 0 },
    });
  }

  const avg = agg._avg.sentimentScore ?? 0;
  const score = Math.round(((avg + 1) / 2) * 100);
  const breakdown = { positive: 0, neutral: 0, negative: 0 };
  for (const g of bySent) {
    const c = g._count._all;
    if (g.sentiment === "positive") breakdown.positive = c;
    else if (g.sentiment === "negative") breakdown.negative = c;
    else breakdown.neutral += c;
  }

  return res.json({
    score: Math.max(0, Math.min(100, score)),
    mentionCount,
    breakdown,
  });
});

/** GET /internal/clients/:clientId/pulse-badge-data */
router.get("/clients/:clientId/pulse-badge-data", async (req, res) => {
  const { clientId } = req.params;
  const client = await prisma.client.findUnique({
    where: { id: clientId },
    select: { presenceScore: true, agencyId: true },
  });
  if (!client) return res.status(404).json({ error: "Client not found" });
  return res.json({
    score: client.presenceScore,
    agencyId: client.agencyId,
  });
});

/** POST /internal/credit-allocations/monthly-reset — reset spentThisMonth on all allocations. */
router.post("/credit-allocations/monthly-reset", async (_req, res) => {
  try {
    const result = await prisma.clientCreditAllocation.updateMany({
      data: { spentThisMonth: 0 },
    });
    svcLog.info(`[credit-allocations/monthly-reset] Reset ${result.count} allocations`);
    return res.json({ ok: true, resetCount: result.count });
  } catch (e) {
    svcLog.error("[credit-allocations/monthly-reset]", e);
    return res.status(500).json({ error: "Monthly allocation reset failed" });
  }
});

/** POST /internal/backfill-campaign-content — link existing ContentItems to CampaignRequirements by title prefix.
 *  Body: { clientId } (required). Safe to run repeatedly; only touches rows with null campaignRequirementId. */
router.post("/backfill-campaign-content", async (req, res) => {
  const { clientId } = req.body ?? {};
  if (!clientId) return res.status(400).json({ error: "clientId required" });
  const campaigns = await prisma.campaignRequirement.findMany({
    where: { clientId, status: { in: ["active", "generated", "completed"] } },
    select: { id: true, name: true },
  });
  if (campaigns.length === 0) return res.json({ updated: 0, detail: "No active campaigns" });
  const unlinked = await prisma.contentItem.findMany({
    where: { clientId, campaignRequirementId: null, deletedAt: null },
    select: { id: true, title: true },
  });
  let updated = 0;
  for (const item of unlinked) {
    const match = campaigns.find((c) => item.title.startsWith(c.name));
    if (match) {
      await prisma.contentItem.update({
        where: { id: item.id },
        data: { campaignRequirementId: match.id },
      });
      updated++;
    }
  }
  return res.json({ updated, total: unlinked.length, campaigns: campaigns.length });
});

export { router as internalRoutes };
