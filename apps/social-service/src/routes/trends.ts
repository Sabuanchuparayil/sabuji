import { Router } from "express";
import { requireAuth, requireAgencyOrPortal } from "../middleware/tenant";
import { prisma } from "../lib/db";
import { addTrendJob } from "../lib/queue";
import { internalFetch } from "../lib/internal-fetch";

import { getServiceUrl } from "../lib/env";
import { verifyClientAccess } from "../lib/verify-client-access";

function getPlatformServiceUrl(): string {
  return getServiceUrl("PLATFORM_SERVICE_URL", "http://localhost:4002");
}

const router = Router();
router.use(requireAuth);
router.use(requireAgencyOrPortal);

async function isTrendIntelligenceEnabled(agencyId: string | null): Promise<boolean> {
  if (!agencyId) return false;
  try {
    const res = await internalFetch(`${getPlatformServiceUrl()}/internal/agency/${agencyId}/feature/trend_intelligence`);
    const data = (await res.json()) as { enabled?: boolean };
    return !!data.enabled;
  } catch {
    return false;
  }
}

/** GET /trends/:clientId — get latest trend report, optionally trigger refresh */
router.get("/:clientId", async (req, res) => {
  const clientId = req.params.clientId;
  const platform = (req.query.platform as string) || "instagram";
  const trigger = req.query.trigger === "true";
  const allowed = await verifyClientAccess(req.user!, clientId);
  if (!allowed) return res.status(403).json({ error: "Forbidden" });

  if (!req.user!.isPlatformAdmin) {
    const enabled = await isTrendIntelligenceEnabled(req.user!.agencyId ?? null);
    if (!enabled) return res.status(403).json({ error: "Trend Intelligence is not enabled for your agency." });
  }

  const latest = await prisma.trendReport.findFirst({
    where: { clientId, platform, expiresAt: { gt: new Date() } },
    orderBy: { fetchedAt: "desc" },
  });

  if (trigger && (!latest || Date.now() - latest.fetchedAt.getTime() > 60 * 60 * 1000)) {
    const agencyId = req.user!.agencyId ?? "platform";
    await addTrendJob(agencyId, platform, clientId);
  }

  if (!latest) {
    return res.json({
      trendingHashtags: [],
      trendingTopics: [],
      contentFormatTrends: [],
      audienceBehaviorInsights: [],
      competitorMoves: [],
      recommendations: [],
      confidence: 0,
      fetchedAt: null,
    });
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
    fetchedAt: latest.fetchedAt,
  });
});

/** POST /trends/:clientId/hashtag-analysis — analyze hashtags for reach, relevance, competition */
router.post("/:clientId/hashtag-analysis", async (req: any, res) => {
  const clientId = req.params.clientId;
  const allowed = await verifyClientAccess(req.user!, clientId);
  if (!allowed) return res.status(403).json({ error: "Forbidden" });

  const { hashtags, platform = "instagram" } = req.body ?? {};
  if (!Array.isArray(hashtags) || hashtags.length === 0) {
    return res.status(400).json({ error: "hashtags array is required" });
  }
  if (hashtags.length > 30) {
    return res.status(400).json({ error: "Maximum 30 hashtags per analysis" });
  }

  const cleaned = hashtags
    .map((h: unknown) => typeof h === "string" ? h.trim().replace(/^#/, "").toLowerCase() : "")
    .filter(Boolean);

  const analysis = cleaned.map((tag: string) => {
    const len = tag.length;
    const isGeneric = len <= 4 || ["love", "life", "happy", "photo", "video", "instagood", "follow", "like"].includes(tag);
    const isNiche = len > 15 || tag.includes("_") || /\d{4}/.test(tag);
    const isBranded = tag.includes("brand") || tag.includes("official");

    let category = "industry";
    if (isGeneric) category = "generic";
    else if (isNiche) category = "niche";
    else if (isBranded) category = "branded";
    else if (tag.includes("sale") || tag.includes("deal") || tag.includes("offer")) category = "promotional";

    let estimatedReach = "medium";
    let competitiveness = "medium";
    if (isGeneric) { estimatedReach = "very high"; competitiveness = "very high"; }
    else if (isNiche) { estimatedReach = "low"; competitiveness = "low"; }
    else if (isBranded) { estimatedReach = "low"; competitiveness = "low"; }

    const relevance = isGeneric ? "low" : isNiche ? "high" : "medium";

    const suggestedAlternatives: string[] = [];
    if (isGeneric) {
      suggestedAlternatives.push(`${tag}${platform}`, `${tag}community`, `${tag}daily`);
    } else {
      suggestedAlternatives.push(`${tag}tips`, `${tag}${new Date().getFullYear()}`);
    }

    return { hashtag: `#${tag}`, category, estimatedReach, competitiveness, relevance, suggestedAlternatives: suggestedAlternatives.map((a) => `#${a}`) };
  });

  const recommended = analysis
    .filter((a: { relevance: string }) => a.relevance === "high" || a.relevance === "medium")
    .map((a: { hashtag: string }) => a.hashtag);
  const avoid = analysis
    .filter((a: { competitiveness: string; relevance: string }) => a.competitiveness === "very high" && a.relevance === "low")
    .map((a: { hashtag: string }) => a.hashtag);

  return res.json({ analysis, recommended, avoid });
});

export { router as trendsRoutes };
