import { Router } from "express";
import { requireAuth, requireAgencyOrPortal } from "../middleware/tenant";
import { prisma } from "../lib/db";
import { addTrendJob } from "../lib/queue";
import { internalFetch } from "../lib/internal-fetch";

import { getServiceUrl } from "../lib/env";

function getPlatformServiceUrl(): string {
  return getServiceUrl("PLATFORM_SERVICE_URL", "http://localhost:4002");
}

const router = Router();
router.use(requireAuth);
router.use(requireAgencyOrPortal);

function canAccessClient(user: { agencyId?: string | null; isPlatformAdmin?: boolean; stakeholderClients?: { clientId: string }[] }, clientId: string): boolean {
  if (user.isPlatformAdmin) return true;
  if (user.agencyId) return true;
  if (user.stakeholderClients?.some((s) => s.clientId === clientId)) return true;
  return false;
}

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
  if (!canAccessClient(req.user!, clientId)) return res.status(403).json({ error: "Forbidden" });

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

export { router as trendsRoutes };
