import { svcLog} from "@sabuji/shared";
import { Router } from "express";
import { prisma } from "../lib/db";
import { canAccessClient, isAgencyUser } from "../lib/access";
import { runWithAiFallback, AiConfigError } from "../lib/ai";
import { aiRateLimit } from "../middleware/ai-rate-limit";
import { internalFetch } from "../lib/internal-fetch";
import { getServiceUrl } from "../lib/env";
import { checkCreditsAndDeduct, refundCredits, recordUsage, incrementClientSpent } from "../lib/plan-limits-check";
import { getCreditWeight } from "../lib/credit-weights";

const router = Router({ mergeParams: true });

function getIntelligenceServiceUrl(): string {
  return getServiceUrl("INTELLIGENCE_SERVICE_URL", "http://localhost:4007");
}

async function ensureAgencyRead(req: any, res: any, next: () => void) {
  if (!isAgencyUser(req.user)) return res.status(403).json({ error: "ROI reports are agency-only" });
  const allowed = await canAccessClient(req.user, req.params.clientId);
  if (!allowed) return res.status(404).json({ error: "Client not found" });
  next();
}

interface PeriodMetrics {
  impressions: number;
  clicks: number;
  engagements: number;
  conversions: number;
  spend: number;
  revenue: number;
}

async function getMetricsForPeriod(clientId: string, startDate: Date, endDate: Date): Promise<PeriodMetrics> {
  const metrics = await prisma.performanceMetric.findMany({
    where: { clientId, date: { gte: startDate, lte: endDate } },
    take: 500,
  });
  return metrics.reduce<PeriodMetrics>(
    (acc, m) => ({
      impressions: acc.impressions + m.impressions,
      clicks: acc.clicks + m.clicks,
      engagements: acc.engagements + m.engagements,
      conversions: acc.conversions + m.conversions,
      spend: acc.spend + m.spend,
      revenue: acc.revenue + (m.revenue ?? 0),
    }),
    { impressions: 0, clicks: 0, engagements: 0, conversions: 0, spend: 0, revenue: 0 }
  );
}

function computeROIMetrics(current: PeriodMetrics, previous: PeriodMetrics) {
  const roi = current.spend > 0 ? ((current.revenue - current.spend) / current.spend) * 100 : 0;
  const prevRoi = previous.spend > 0 ? ((previous.revenue - previous.spend) / previous.spend) * 100 : 0;
  const ctr = current.impressions > 0 ? (current.clicks / current.impressions) * 100 : 0;
  const cpc = current.clicks > 0 ? current.spend / current.clicks : 0;
  const cpa = current.conversions > 0 ? current.spend / current.conversions : 0;
  const engagementRate = current.impressions > 0 ? (current.engagements / current.impressions) * 100 : 0;

  const pctChange = (curr: number, prev: number) =>
    prev > 0 ? ((curr - prev) / prev) * 100 : curr > 0 ? 100 : 0;

  return {
    roi: Math.round(roi * 100) / 100,
    roiDelta: Math.round(pctChange(roi, prevRoi) * 100) / 100,
    totalSpend: current.spend,
    totalRevenue: current.revenue,
    impressions: current.impressions,
    clicks: current.clicks,
    conversions: current.conversions,
    ctr: Math.round(ctr * 100) / 100,
    cpc: Math.round(cpc * 100) / 100,
    cpa: Math.round(cpa * 100) / 100,
    engagementRate: Math.round(engagementRate * 100) / 100,
    spendDelta: pctChange(current.spend, previous.spend),
    revenueDelta: pctChange(current.revenue, previous.revenue),
    impressionsDelta: pctChange(current.impressions, previous.impressions),
  };
}

/** GET /clients/:clientId/roi/summary — ROI summary with period comparison */
router.get("/summary", ensureAgencyRead, async (req: any, res) => {
  const { clientId } = req.params;
  const days = Math.min(Math.max(Number(req.query.days) || 30, 7), 365);

  const now = new Date();
  const currentStart = new Date(now.getTime() - days * 86_400_000);
  const previousStart = new Date(currentStart.getTime() - days * 86_400_000);

  const [current, previous] = await Promise.all([
    getMetricsForPeriod(clientId, currentStart, now),
    getMetricsForPeriod(clientId, previousStart, currentStart),
  ]);

  const channelBreakdown = await prisma.performanceMetric.groupBy({
    by: ["platform"],
    where: { clientId, date: { gte: currentStart, lte: now } },
    _sum: { impressions: true, clicks: true, engagements: true, conversions: true, spend: true, revenue: true },
  });

  const channels = channelBreakdown.map((ch) => ({
    platform: ch.platform,
    spend: ch._sum.spend ?? 0,
    revenue: ch._sum.revenue ?? 0,
    conversions: ch._sum.conversions ?? 0,
    roi: (ch._sum.spend ?? 0) > 0 ? (((ch._sum.revenue ?? 0) - (ch._sum.spend ?? 0)) / (ch._sum.spend ?? 0)) * 100 : 0,
  }));

  const roiMetrics = computeROIMetrics(current, previous);

  return res.json({
    period: { days, from: currentStart.toISOString(), to: now.toISOString() },
    ...roiMetrics,
    channelBreakdown: channels,
  });
});

/** GET /clients/:clientId/roi/report — detailed report with strategy milestones */
router.get("/report", ensureAgencyRead, async (req: any, res) => {
  const { clientId } = req.params;
  const days = Math.min(Math.max(Number(req.query.days) || 30, 7), 365);

  const now = new Date();
  const currentStart = new Date(now.getTime() - days * 86_400_000);
  const previousStart = new Date(currentStart.getTime() - days * 86_400_000);

  const [current, previous, client, strategy, contentStats] = await Promise.all([
    getMetricsForPeriod(clientId, currentStart, now),
    getMetricsForPeriod(clientId, previousStart, currentStart),
    prisma.client.findUnique({
      where: { id: clientId },
      select: { businessName: true, industry: true, presenceScore: true, presenceBreakdown: true },
    }),
    prisma.marketingStrategy.findFirst({
      where: { clientId },
      include: { milestones: { orderBy: { targetDate: "asc" } } },
    }),
    prisma.contentItem.groupBy({
      by: ["platform"],
      where: { clientId, createdAt: { gte: currentStart } },
      _count: true,
    }),
  ]);

  const roiMetrics = computeROIMetrics(current, previous);

  const milestonesProgress = (strategy?.milestones ?? []).map((m) => ({
    title: m.title,
    targetDate: m.targetDate,
    status: m.status,
    completed: m.status === "COMPLETED",
  }));

  // Fetch benchmark data if available
  let benchmark = null;
  if (client?.industry) {
    try {
      const intUrl = getIntelligenceServiceUrl();
      const benchRes = await internalFetch(`${intUrl}/intelligence/benchmarks?industry=${encodeURIComponent(client.industry)}`);
      if (benchRes.ok) benchmark = await benchRes.json();
    } catch { /* non-fatal */ }
  }

  return res.json({
    period: { days, from: currentStart.toISOString(), to: now.toISOString() },
    business: { name: client?.businessName, industry: client?.industry, presenceScore: client?.presenceScore },
    metrics: roiMetrics,
    milestones: milestonesProgress,
    contentProduced: contentStats.map((c) => ({ platform: c.platform, count: c._count })),
    benchmark,
  });
});

/** POST /clients/:clientId/roi/generate — AI-generated executive ROI narrative */
router.post("/generate", ensureAgencyRead, aiRateLimit("roi_generate"), async (req: any, res) => {
  const { clientId } = req.params;

  const days = Math.min(Math.max(Number(req.body.days) || 30, 7), 365);

  const now = new Date();
  const currentStart = new Date(now.getTime() - days * 86_400_000);
  const previousStart = new Date(currentStart.getTime() - days * 86_400_000);

  const [current, previous, client, strategy] = await Promise.all([
    getMetricsForPeriod(clientId, currentStart, now),
    getMetricsForPeriod(clientId, previousStart, currentStart),
    prisma.client.findUnique({
      where: { id: clientId },
      select: { businessName: true, industry: true, targetAudience: true, primaryGoal: true, presenceScore: true, marketingGoals: true },
    }),
    prisma.marketingStrategy.findFirst({
      where: { clientId },
      include: { milestones: true },
    }),
  ]);

  if (!client) return res.status(404).json({ error: "Client not found" });

  const agencyId: string | null = req.user.agencyId ?? null;
  const creditCost = getCreditWeight("roi_generate");
  if (agencyId) {
    const creditCheck = await checkCreditsAndDeduct(agencyId, creditCost);
    if (!creditCheck.allowed) return res.status(402).json({ error: creditCheck.reason ?? "Insufficient credits" });
  }

  const roiMetrics = computeROIMetrics(current, previous);

  const prompt = `You are a digital marketing ROI analyst creating an executive summary for a client.

Business: ${client.businessName}
Industry: ${client.industry}
Primary Goal: ${client.primaryGoal}
Marketing Goals: ${client.marketingGoals.join(", ")}
Target Audience: ${client.targetAudience.slice(0, 300)}
Presence Score: ${client.presenceScore ?? "N/A"}/100

Period: Last ${days} days
Current Period Metrics:
- Total Spend: $${current.spend.toFixed(2)}
- Total Revenue: $${current.revenue.toFixed(2)}
- ROI: ${roiMetrics.roi}%
- Impressions: ${current.impressions}
- Clicks: ${current.clicks} (CTR: ${roiMetrics.ctr}%)
- Conversions: ${current.conversions}
- Engagement Rate: ${roiMetrics.engagementRate}%
- CPC: $${roiMetrics.cpc}
- CPA: $${roiMetrics.cpa}

Previous Period Comparison:
- ROI Change: ${roiMetrics.roiDelta > 0 ? "+" : ""}${roiMetrics.roiDelta}%
- Spend Change: ${roiMetrics.spendDelta > 0 ? "+" : ""}${Math.round(roiMetrics.spendDelta)}%
- Revenue Change: ${roiMetrics.revenueDelta > 0 ? "+" : ""}${Math.round(roiMetrics.revenueDelta)}%

Strategy Milestones: ${(strategy?.milestones ?? []).map((m) => `${m.title} (${m.status})`).join(", ") || "None set"}

Return ONLY valid JSON (no markdown) with this structure:
{
  "executiveSummary": "2-3 paragraph narrative summarizing performance, wins, and areas for improvement",
  "keyWins": ["achievement 1", "achievement 2", "achievement 3"],
  "areasForImprovement": ["area 1", "area 2"],
  "recommendations": [
    { "action": "specific action", "expectedImpact": "expected result", "priority": "high|medium|low" }
  ],
  "spendEfficiency": "brief assessment of spend efficiency",
  "nextPeriodForecast": "brief forecast for next period based on trends"
}`;

  try {
    const response = await runWithAiFallback(agencyId, "content", async ({ client, model }) =>
      client.messages.create({
        model,
        max_tokens: 2000,
        messages: [{ role: "user", content: prompt }],
      })
    );
    const text = response.content?.[0]?.type === "text" ? (response.content[0].text ?? "") : "";
    const match = text.match(/\{[\s\S]*\}/);
    if (!match) {
      if (agencyId) refundCredits(agencyId, creditCost).catch(() => {});
      return res.status(500).json({ error: "AI returned no valid JSON" });
    }
    const narrative = JSON.parse(match[0]);

    if (agencyId) recordUsage(agencyId, "roi_generate");
    incrementClientSpent(clientId, creditCost);
    return res.json({
      period: { days, from: currentStart.toISOString(), to: now.toISOString() },
      metrics: roiMetrics,
      narrative,
      generatedAt: new Date().toISOString(),
    });
  } catch (e) {
    if (agencyId) await refundCredits(agencyId, creditCost);
    svcLog.error("ROI narrative generation failed:", e);
    if (e instanceof AiConfigError) {
      return res.status(503).json({ error: "AI not configured. Set CLAUDE_API_KEY or configure AI in API Settings." });
    }
    return res.status(503).json({ error: "AI service unavailable" });
  }
});

export { router as roiRoutes };
