import { Router } from "express";
import { prisma } from "../lib/db";
import { addPublishJob } from "../lib/queue";

const router = Router();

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

export { router as internalRoutes };
