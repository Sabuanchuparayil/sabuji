import { svcLog} from "@sabuji/shared";
import { Router } from "express";
import { prisma } from "../lib/db";
import { addPublishJob } from "../lib/queue";
import { addTrendJob } from "../lib/queue";
import { addAdSyncJob } from "../lib/queue";
import { monitoringRoutes } from "./monitoring";
import { runMentionPoll } from "../lib/mention-poller";

const router = Router();

router.use(monitoringRoutes);

/** POST /internal/mentions/poll — body: { keywords: PollKeyword[] } */
router.post("/mentions/poll", async (req, res) => {
  const { keywords } = req.body ?? {};
  if (!Array.isArray(keywords)) {
    return res.status(400).json({ error: "keywords array required" });
  }
  try {
    const result = await runMentionPoll(keywords);
    return res.json(result);
  } catch (e) {
    svcLog.error("[internal/mentions/poll]", e);
    return res.status(500).json({ error: "poll failed" });
  }
});

/** GET /internal/trends/:clientId — internal: get latest trends for strategy */
router.get("/trends/:clientId", async (req, res) => {
  const clientId = req.params.clientId;
  const platform = (req.query.platform as string) || "instagram";
  const latest = await prisma.trendReport.findFirst({
    where: { clientId, platform, expiresAt: { gt: new Date() } },
    orderBy: { fetchedAt: "desc" },
  });
  if (!latest) {
    return res.json({ trendingHashtags: [], trendingTopics: [], contentFormatTrends: [], audienceBehaviorInsights: [], competitorMoves: [], recommendations: [], confidence: 0 });
  }
  const data = latest.data as Record<string, unknown>;
  res.json({
    trendingHashtags: Array.isArray(data.trendingHashtags) ? data.trendingHashtags : [],
    trendingTopics: Array.isArray(data.trendingTopics) ? data.trendingTopics : [],
    contentFormatTrends: Array.isArray(data.contentFormatTrends) ? data.contentFormatTrends : [],
    audienceBehaviorInsights: Array.isArray(data.audienceBehaviorInsights) ? data.audienceBehaviorInsights : [],
    competitorMoves: Array.isArray(data.competitorMoves) ? data.competitorMoves : [],
    recommendations: Array.isArray(data.recommendations) ? data.recommendations : [],
    confidence: typeof data.confidence === "number" ? data.confidence : 0,
  });
});

/** POST /internal/release-publish — called by Clients service when approval is granted. Queues publish job for content. */
router.post("/release-publish", async (req, res) => {
  const body = req.body ?? {};
  const contentId = body.contentId ?? req.query.contentId;
  if (!contentId) return res.status(400).json({ error: "contentId required" });
  const job = await prisma.publishJob.findFirst({
    where: { contentItemId: contentId, status: "awaiting_approval" },
    orderBy: { createdAt: "desc" },
  });
  if (!job) return res.status(404).json({ error: "No awaiting-approval job found for this content" });
  await prisma.publishJob.update({ where: { id: job.id }, data: { status: "queued" } });
  const delay = job.scheduledFor ? Math.max(0, new Date(job.scheduledFor).getTime() - Date.now()) : 0;
  await addPublishJob(job.id, delay > 0 ? { delay } : undefined);
  return res.json({ jobId: job.id, status: "queued" });
});

/** POST /internal/ads/campaigns/:id/launch — called by Clients service when campaign_launch approval is granted. Performs actual platform launch. */
router.post("/ads/campaigns/:id/launch", async (req, res) => {
  const id = req.params.id;
  const campaign = await prisma.adCampaign.findUnique({ where: { id }, include: { connection: true } });
  if (!campaign) return res.status(404).json({ error: "Campaign not found" });
  if (campaign.status !== "pending_review") {
    return res.status(400).json({ error: "Campaign must be pending_review to launch via approval" });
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
      await addAdSyncJob(id).catch((e) => svcLog.warn("[ads] ad-sync enqueue:", e));
      return res.json({ ok: true, platformCampaignId: result.platformCampaignId });
    } catch (e) {
      return res.status(502).json({ error: e instanceof Error ? e.message : "Launch failed" });
    }
  }
  res.status(501).json({ error: "Ad launch not yet implemented for this platform" });
});

/** POST /internal/ads/campaigns/:id/revert-review — called by Clients service when campaign_launch is rejected. Moves campaign back to draft. */
router.post("/ads/campaigns/:id/revert-review", async (req, res) => {
  const id = req.params.id;
  const campaign = await prisma.adCampaign.findUnique({ where: { id } });
  if (!campaign) return res.status(404).json({ error: "Campaign not found" });
  if (campaign.status !== "pending_review") return res.status(400).json({ error: "Campaign is not pending_review" });
  await prisma.adCampaign.update({
    where: { id },
    data: { status: "draft" },
  });
  return res.json({ ok: true });
});

/** GET /internal/agency/:agencyId/connection-counts — returns { [clientId]: count } for usage aggregation */
router.get("/agency/:agencyId/connection-counts", async (req, res) => {
  const { agencyId } = req.params;
  const rows = await prisma.platformConnection.groupBy({
    by: ["clientId"],
    where: { agencyId, isActive: true },
    _count: { id: true },
  });
  const counts: Record<string, number> = {};
  for (const r of rows) counts[r.clientId] = r._count.id;
  return res.json(counts);
});

/** GET /internal/health — no auth health check */
router.get("/health", (_req, res) => res.json({ status: "ok", service: "social" }));

/** POST /internal/trigger-competitor-scan — enqueue trend jobs for competitor refresh */
router.post("/trigger-competitor-scan", async (req, res) => {
  const { clientId, agencyId, platform, platforms } = req.body ?? {};
  if (!clientId || !agencyId) {
    return res.status(400).json({ error: "clientId and agencyId are required" });
  }
  const targets = Array.isArray(platforms) && platforms.length > 0
    ? platforms
    : [typeof platform === "string" ? platform : "instagram"];
  for (const p of targets) {
    await addTrendJob(String(agencyId), String(p), String(clientId));
  }
  return res.json({ queued: true, jobs: targets.length });
});

/**
 * POST /internal/cron/enqueue-client-trends
 * Called by clients-service daily cron. Enqueues trend AI jobs with stable jobIds (one per client/platform/day when Redis is enabled).
 */
router.post("/cron/enqueue-client-trends", async (req, res) => {
  const { clientId, agencyId, platforms, jobIdSuffix } = req.body ?? {};
  if (!clientId || !agencyId) {
    return res.status(400).json({ error: "clientId and agencyId are required" });
  }
  const targets = Array.isArray(platforms) && platforms.length > 0
    ? platforms.map(String)
    : ["instagram"];
  const suffix =
    typeof jobIdSuffix === "string" && jobIdSuffix.length > 0
      ? jobIdSuffix.slice(0, 32)
      : new Date().toISOString().slice(0, 10);
  let queued = 0;
  for (const p of targets) {
    const jobId = `trend-cron-${clientId}-${p}-${suffix}`;
    await addTrendJob(String(agencyId), p, String(clientId), { jobId });
    queued++;
  }
  return res.json({ ok: true, queued, platforms: targets });
});

/** POST /internal/users/:userId/delete — GDPR: revoke and remove OAuth tokens for all connections owned by the user's agency */
router.post("/users/:userId/delete", async (req, res) => {
  const { userId } = req.params;
  const agencyId = req.body?.agencyId;
  if (!agencyId) {
    return res.json({ ok: true, message: "No agencyId provided, nothing to clean" });
  }

  try {
    // Scrub access/refresh tokens for all connections in this agency
    const connections = await prisma.platformConnection.findMany({
      where: { agencyId },
      select: { id: true },
    });
    if (connections.length > 0) {
      await prisma.platformConnection.updateMany({
        where: { agencyId },
        data: { accessToken: "REDACTED", refreshToken: null, isActive: false },
      });
    }

    // Also scrub Google integrations
    await prisma.googleIntegration.updateMany({
      where: { agencyId },
      data: { accessToken: "REDACTED", refreshToken: null, isActive: false },
    });

    return res.json({ ok: true, connectionsRedacted: connections.length });
  } catch (e) {
    svcLog.error("[internal/users/delete] GDPR cleanup failed:", e);
    return res.status(500).json({ error: "GDPR cleanup failed" });
  }
});

/** GET /internal/users/:userId/export-data — GDPR: export social connections and publish jobs */
router.get("/users/:userId/export-data", async (req, res) => {
  const agencyId = (req.query.agencyId as string) || undefined;
  if (!agencyId) {
    return res.json({ connections: [], publishJobs: [] });
  }

  try {
    const connections = await prisma.platformConnection.findMany({
      where: { agencyId },
      select: {
        id: true,
        platform: true,
        accountName: true,
        accountHandle: true,
        isActive: true,
        createdAt: true,
      },
    });

    const publishJobs = await prisma.publishJob.findMany({
      where: { connection: { agencyId } },
      select: {
        id: true,
        platform: true,
        status: true,
        platformPostUrl: true,
        publishedAt: true,
        createdAt: true,
      },
      take: 500,
      orderBy: { createdAt: "desc" },
    });

    return res.json({ connections, publishJobs });
  } catch (e) {
    svcLog.error("[internal/users/export-data] GDPR export failed:", e);
    return res.status(500).json({ error: "Export failed" });
  }
});

export { router as internalRoutes };
