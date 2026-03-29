import { Router } from "express";
import { prisma } from "../lib/db";
import { internalFetch } from "../lib/internal-fetch";
import { getServiceUrl } from "../lib/env";
import { dispatchWebhook } from "../lib/webhook-dispatcher";
import { resolveSetting, invalidateSettingsCache } from "../lib/platform-settings";
import { canRunPulseCheck } from "../lib/pulse-prerequisites";
import { runScheduledReportEmails } from "../lib/scheduled-reports";
import { runTrendRefreshCron } from "../lib/trend-refresh-cron";
import { runPulseRefreshCron } from "../lib/pulse-refresh-cron";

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

/** GET /internal/content/due?before= - returns content items due for auto-publishing.
 *  MUST be defined BEFORE /content/:contentId to avoid Express param shadowing. */
router.get("/content/due", async (req, res) => {
  const before = req.query.before ? new Date(req.query.before as string) : new Date();
  const dueItems = await prisma.contentItem.findMany({
    where: {
      scheduledFor: { lte: before },
      status: { in: ["scheduled", "approved"] },
      posted: false,
    },
    select: { id: true, clientId: true, platform: true, scheduledFor: true },
    take: 50,
    orderBy: { scheduledFor: "asc" },
  });
  return res.json(dueItems);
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
    data.status = "published";
  }
  if (body.status && !data.status) data.status = body.status;
  if (body.publishError !== undefined) data.publishError = body.publishError;
  const updated = await prisma.contentItem.updateMany({
    where: { id: contentId },
    data: data as any,
  });
  if (updated.count === 0) return res.status(404).json({ error: "Content not found" });
  const item = await prisma.contentItem.findUnique({ where: { id: contentId } });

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
        const pulseUrl = `http://127.0.0.1:${process.env.PORT ?? 4003}/internal/trigger-pulse`;
        await internalFetch(pulseUrl, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ clientId: client.id }),
        });
      } catch (e) {
        console.warn("Auto pulse trigger failed for onboarding client:", client.id, e);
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
    console.error("Competitor intelligence processing failed:", e);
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
    return res.json(result);
  } catch (e) {
    console.error("[cron/scheduled-reports]", e);
    return res.status(500).json({ error: "scheduled-reports cron failed" });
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
    return res.json(result);
  } catch (e) {
    console.error("[cron/trend-refresh]", e);
    return res.status(500).json({ error: "trend-refresh cron failed" });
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
    return res.json(result);
  } catch (e) {
    console.error("[cron/pulse-refresh]", e);
    return res.status(500).json({ error: "pulse-refresh cron failed" });
  }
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
  const [cseKey, cseCx, newsKey, ytKey] = await Promise.all([
    resolveSetting("GOOGLE_CSE_API_KEY"),
    resolveSetting("GOOGLE_CSE_CX"),
    resolveSetting("NEWS_API_KEY"),
    resolveSetting("YOUTUBE_DATA_API_KEY"),
  ]);
  return res.json({
    googleCse: {
      configured: Boolean(cseKey && cseCx),
      keys: { apiKey: Boolean(cseKey), cx: Boolean(cseCx) },
    },
    newsApi: { configured: Boolean(newsKey) },
    youtubeDataApi: { configured: Boolean(ytKey) },
    ai: {
      claude: has("CLAUDE_API_KEY"),
      openai: has("OPENAI_API_KEY"),
      google: has("GOOGLE_AI_KEY") || has("GEMINI_API_KEY"),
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

  if (!integration || integration === "google_cse") {
    const key = await resolve("GOOGLE_CSE_API_KEY");
    const cx = await resolve("GOOGLE_CSE_CX");
    if (!key || !cx) {
      results.push({ name: "Google Web Search", status: "not_configured", message: "GOOGLE_CSE_API_KEY or GOOGLE_CSE_CX missing" });
    } else {
      await testOne("Google Web Search", async () => {
        const url = `https://www.googleapis.com/customsearch/v1?key=${encodeURIComponent(key)}&cx=${encodeURIComponent(cx)}&q=test&num=1`;
        const r = await fetch(url, { signal: AbortSignal.timeout(10_000) });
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

export { router as internalRoutes };
