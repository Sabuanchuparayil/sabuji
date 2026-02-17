import { Router } from "express";
import { prisma } from "../lib/db";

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

/** GET /internal/health — no auth health check */
router.get("/health", (_req, res) => res.json({ status: "ok", service: "social" }));

export { router as internalRoutes };
