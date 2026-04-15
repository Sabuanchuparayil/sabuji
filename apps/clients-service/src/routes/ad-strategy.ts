import { svcLog} from "@sabuji/shared";
import { Router, type Response } from "express";
import { prisma } from "../lib/db";
import { canAccessClient, canEditAsAgency } from "../lib/access";
import { runWithAiFallback, AiConfigError } from "../lib/ai";
import { aiRateLimit } from "../middleware/ai-rate-limit";
import { checkCreditsAndDeduct, refundCredits, recordUsage, incrementClientSpent } from "../lib/plan-limits-check";
import { getCreditWeight } from "../lib/credit-weights";

const router = Router({ mergeParams: true });

async function ensureWrite(req: any, res: any, next: () => void) {
  if (!canEditAsAgency(req.user)) return res.status(403).json({ error: "Editors only" });
  const allowed = await canAccessClient(req.user, req.params.clientId);
  if (!allowed) return res.status(404).json({ error: "Client not found" });
  next();
}

router.post("/plan", ensureWrite, aiRateLimit("strategy"), async (req: any, res: Response) => {
  const { clientId } = req.params;

  const b = req.body ?? {};

  const client = await prisma.client.findUnique({
    where: { id: clientId },
    select: {
      businessName: true, businessDescription: true, industry: true,
      targetAudience: true, marketingGoals: true, budget: true,
      preferredPlatforms: true, currency: true,
    },
  });
  if (!client) return res.status(404).json({ error: "Client not found" });

  const agencyId: string | null = req.user.agencyId ?? null;
  const creditCost = getCreditWeight("ad_strategy");
  if (agencyId) {
    const creditCheck = await checkCreditsAndDeduct(agencyId, creditCost);
    if (!creditCheck.allowed) return res.status(402).json({ error: creditCheck.reason ?? "Insufficient credits" });
  }

  const campaignPerf = await prisma.campaignPerformance.findMany({
    where: { campaign: { clientId } },
    take: 10,
    orderBy: { updatedAt: "desc" },
    include: { campaign: { select: { campaignName: true, platform: true, campaignType: true } } },
  });

  const monthlyBudget = typeof b.monthlyBudget === "number" ? b.monthlyBudget : 1000;
  const objective = typeof b.objective === "string" ? b.objective : "balanced_growth";
  const platforms = Array.isArray(b.platforms) ? b.platforms : client.preferredPlatforms;
  const timeHorizon = typeof b.timeHorizon === "string" ? b.timeHorizon : "3_months";

  const historyText = campaignPerf.length > 0
    ? campaignPerf.map((cp) => `${cp.campaign.campaignName} (${cp.campaign.platform}): spend $${cp.spend}, CTR ${cp.ctr}%, CPA $${cp.costPerConversion}, ROI ${cp.roi}x`).join("\n")
    : "No historical campaign data available.";

  const prompt = `You are a paid media strategist planning an ad budget and ROI forecast.

BRAND: ${client.businessName}
INDUSTRY: ${client.industry}
DESCRIPTION: ${client.businessDescription}
AUDIENCE: ${client.targetAudience}
GOALS: ${client.marketingGoals.join(", ")}
MONTHLY BUDGET: ${client.currency ?? "USD"} ${monthlyBudget}
PLATFORMS: ${platforms.join(", ")}
OBJECTIVE: ${objective.replace(/_/g, " ")}
TIME HORIZON: ${timeHorizon.replace(/_/g, " ")}

HISTORICAL PERFORMANCE:
${historyText}

Generate a comprehensive paid media strategy with budget allocation, expected ROI, and optimization roadmap.

Return ONLY valid JSON:
{
  "strategy": {
    "overview": "2-3 sentence strategy summary",
    "monthlyBudgetSplit": [
      { "platform": "facebook", "budget": 500, "percent": 50, "objective": "conversions", "expectedRoas": "3-5x" }
    ],
    "projections": {
      "month1": { "spend": 1000, "impressions": "50000-100000", "clicks": "1000-2000", "conversions": "20-50", "estimatedRoas": "2-3x" },
      "month2": { "spend": 1000, "impressions": "60000-120000", "clicks": "1500-2500", "conversions": "30-70", "estimatedRoas": "3-4x" },
      "month3": { "spend": 1000, "impressions": "70000-140000", "clicks": "2000-3000", "conversions": "40-90", "estimatedRoas": "4-5x" }
    },
    "optimizationRoadmap": [
      { "week": "1-2", "action": "Launch and data collection", "priority": "high" }
    ],
    "kpiBenchmarks": {
      "targetCtr": "2-4%",
      "targetCpa": "$10-25",
      "targetRoas": "3-5x",
      "targetCpm": "$5-15"
    },
    "risks": ["risk 1"],
    "recommendations": ["rec 1"]
  }
}`;

  try {
    const result = await runWithAiFallback(req.user.agencyId, "strategy", async (ctx) => {
      const response = await ctx.client.messages.create({
        model: ctx.model,
        max_tokens: 4000,
        messages: [{ role: "user", content: prompt }],
      });
      const text = response.content.filter((b: any) => b.type === "text").map((b: any) => b.text).join("");
      const jsonMatch = text.match(/\{[\s\S]*\}/);
      if (!jsonMatch) throw new Error("No JSON");
      return JSON.parse(jsonMatch[0]);
    });
    if (agencyId) recordUsage(agencyId, "ad_strategy");
    incrementClientSpent(clientId, creditCost);
    return res.json(result);
  } catch (e) {
    if (agencyId) refundCredits(agencyId, creditCost).catch(() => {});
    if (e instanceof AiConfigError) return res.status(503).json({ error: "AI not configured", code: "AI_NOT_CONFIGURED" });
    svcLog.error("[ad-strategy] plan error:", e instanceof Error ? e.message : e);
    return res.status(500).json({ error: "Failed to generate ad strategy" });
  }
});

router.post("/analyze-creatives", ensureWrite, aiRateLimit("content"), async (req: any, res: Response) => {
  const { clientId } = req.params;

  const campaigns = await prisma.campaign.findMany({
    where: { clientId },
    include: {
      adCreatives: { include: { metrics: { orderBy: { date: "desc" }, take: 7 } } },
      performance: true,
    },
    take: 10,
    orderBy: { updatedAt: "desc" },
  });

  if (campaigns.length === 0) return res.json({ analysis: [], patterns: [], recommendations: [] });

  const creativesData = campaigns.flatMap((c) =>
    c.adCreatives.map((cr) => {
      const totalImpressions = cr.metrics.reduce((s, m) => s + m.impressions, 0);
      const totalClicks = cr.metrics.reduce((s, m) => s + m.clicks, 0);
      const totalConversions = cr.metrics.reduce((s, m) => s + m.conversions, 0);
      const totalSpend = cr.metrics.reduce((s, m) => s + m.spend, 0);
      return {
        campaign: c.campaignName,
        type: cr.creativeType,
        headline: cr.headline,
        cta: cr.cta,
        impressions: totalImpressions,
        clicks: totalClicks,
        conversions: totalConversions,
        spend: totalSpend,
        ctr: totalImpressions > 0 ? ((totalClicks / totalImpressions) * 100).toFixed(2) : "0",
        cvr: totalClicks > 0 ? ((totalConversions / totalClicks) * 100).toFixed(2) : "0",
      };
    })
  );

  if (creativesData.length === 0) return res.json({ analysis: [], patterns: [], recommendations: [] });

  const prompt = `You are an ad creative analyst. Analyze these ad creative performance data and identify patterns.

CREATIVES DATA:
${JSON.stringify(creativesData, null, 2)}

Identify which creative elements (headlines, CTAs, types, copy angles) perform best and worst.

Return ONLY valid JSON:
{
  "analysis": [
    { "creative": "headline text", "performance": "high|medium|low", "ctr": "2.5%", "insight": "Why it works/doesn't" }
  ],
  "patterns": [
    { "pattern": "Pattern description", "evidence": "Supporting data", "actionable": true }
  ],
  "recommendations": [
    { "priority": "high|medium|low", "action": "What to do", "expectedImpact": "Impact description" }
  ]
}`;

  try {
    const result = await runWithAiFallback(req.user.agencyId, "content", async (ctx) => {
      const response = await ctx.client.messages.create({
        model: ctx.model,
        max_tokens: 3000,
        messages: [{ role: "user", content: prompt }],
      });
      const text = response.content.filter((b: any) => b.type === "text").map((b: any) => b.text).join("");
      const jsonMatch = text.match(/\{[\s\S]*\}/);
      if (!jsonMatch) throw new Error("No JSON");
      return JSON.parse(jsonMatch[0]);
    });
    return res.json(result);
  } catch (e) {
    if (e instanceof AiConfigError) return res.status(503).json({ error: "AI not configured", code: "AI_NOT_CONFIGURED" });
    svcLog.error("[ad-strategy] analysis error:", e instanceof Error ? e.message : e);
    return res.status(500).json({ error: "Failed to analyze creatives" });
  }
});

export { router as adStrategyRoutes };
