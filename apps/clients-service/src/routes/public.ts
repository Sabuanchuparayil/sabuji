import { Router, type Request } from "express";
import { prisma } from "../lib/db";

const router = Router();

const teaserHits = new Map<string, number[]>();
function teaserRateLimitOk(ip: string): boolean {
  const now = Date.now();
  const windowMs = 60_000;
  const max = 30;
  let arr = teaserHits.get(ip) ?? [];
  arr = arr.filter((t) => t > now - windowMs);
  if (arr.length >= max) { teaserHits.set(ip, arr); return false; }
  arr.push(now);
  teaserHits.set(ip, arr);
  return true;
}

function getTeaserIp(req: Request): string {
  const xf = req.headers["x-forwarded-for"];
  if (typeof xf === "string") {
    const parts = xf.split(",").map((s) => s.trim()).filter(Boolean);
    const trustedProxyCount = parseInt(process.env.TRUSTED_PROXY_COUNT || "1", 10);
    const idx = Math.max(0, parts.length - trustedProxyCount);
    return parts[idx] || req.socket.remoteAddress || "unknown";
  }
  return req.socket.remoteAddress || "unknown";
}

/**
 * GET /public/pulse/:clientId/teaser
 * Public shareable Pulse teaser — no authentication required.
 * Returns a limited view of the Pulse report suitable for embedding/sharing.
 */
router.get("/pulse/:clientId/teaser", async (req, res) => {
  if (!teaserRateLimitOk(getTeaserIp(req))) {
    return res.status(429).json({ error: "Too many requests" });
  }
  const { clientId } = req.params;
  const client = await prisma.client.findUnique({
    where: { id: clientId },
    select: {
      id: true,
      businessName: true,
      industry: true,
      lifecycleStatus: true,
      presenceScore: true,
      presenceBreakdown: true,
      pulseGeneratedAt: true,
      pulseReport: true,
    },
  });

  if (!client || client.lifecycleStatus === "archived" || !client.pulseReport) {
    return res.status(404).json({ error: "No pulse data available" });
  }

  const report = client.pulseReport as Record<string, unknown>;
  const breakdown = client.presenceBreakdown as Record<string, number> | null;
  const score = client.presenceScore ?? 0;
  const benchmarkMedian = typeof report.benchmarkMedian === "number" ? report.benchmarkMedian : 58;

  let percentile: string | null = null;
  if (score >= benchmarkMedian + 20) percentile = "top 10%";
  else if (score >= benchmarkMedian + 10) percentile = "top 25%";
  else if (score >= benchmarkMedian) percentile = "above average";
  else if (score >= benchmarkMedian - 10) percentile = "below average";
  else percentile = "needs attention";

  const strengthCount =
    (Array.isArray((report.strengths as any)?.website) ? (report.strengths as any).website.length : 0) +
    (Array.isArray((report.strengths as any)?.social) ? (report.strengths as any).social.length : 0) +
    (Array.isArray((report.strengths as any)?.brand) ? (report.strengths as any).brand.length : 0);

  const gapCount =
    (Array.isArray((report.weaknesses as any)?.website) ? (report.weaknesses as any).website.length : 0) +
    (Array.isArray((report.weaknesses as any)?.social) ? (report.weaknesses as any).social.length : 0) +
    (Array.isArray((report.weaknesses as any)?.brand) ? (report.weaknesses as any).brand.length : 0);

  res.set("Cache-Control", "public, max-age=300, s-maxage=600");

  return res.json({
    clientId: client.id,
    businessName: client.businessName,
    industry: client.industry,
    presenceScore: score,
    scoreLabel: report.scoreLabel ?? null,
    trend: report.trend ?? null,
    breakdown: breakdown
      ? {
          contentQuality: breakdown.contentQuality,
          postingConsistency: breakdown.postingConsistency,
          engagementRate: breakdown.engagementRate,
          seoHealth: breakdown.seoHealth,
          brandVoiceConsistency: breakdown.brandVoiceConsistency,
          competitorGap: breakdown.competitorGap,
        }
      : null,
    percentileVsBenchmark: percentile,
    strengthCount,
    gapCount,
    generatedAt: client.pulseGeneratedAt,
    cta: "Run a full Pulse Check for detailed insights, recommendations, and regional benchmarks.",
  });
});

export { router as publicRoutes };
