import { Router } from "express";
import Anthropic from "@anthropic-ai/sdk";
import { prisma } from "../lib/db";
import { canAccessClient, isAgencyUser, canEditAsAgency } from "../lib/access";
import { getAiConfig } from "../lib/ai";
import { internalFetch } from "../lib/internal-fetch";
import { getServiceUrl } from "../lib/env";
import { generateStrategyChain } from "../lib/strategy-chain";

const router = Router({ mergeParams: true });

interface StrategyRequest {
  businessName: string;
  businessDescription: string;
  industry: string;
  targetAudience: string;
  competitors: string[];
  goals: string[];
  budget: number;
  platforms: string[];
  tone: string;
  painPoints: string[];
}

function buildStrategyPrompt(data: StrategyRequest, trends?: Record<string, unknown>): string {
  let trendBlock = "";
  if (trends && ((Array.isArray(trends.trendingHashtags) && trends.trendingHashtags.length > 0) || (Array.isArray(trends.trendingTopics) && trends.trendingTopics.length > 0))) {
    trendBlock = `

CURRENT TRENDS (use to inform strategy):
- Trending hashtags: ${Array.isArray(trends.trendingHashtags) ? trends.trendingHashtags.join(", ") : "—"}
- Trending topics: ${Array.isArray(trends.trendingTopics) ? trends.trendingTopics.join(", ") : "—"}
- Content format trends: ${Array.isArray(trends.contentFormatTrends) ? trends.contentFormatTrends.join("; ") : "—"}
- Audience behavior: ${Array.isArray(trends.audienceBehaviorInsights) ? trends.audienceBehaviorInsights.join("; ") : "—"}
- Competitor activity: ${Array.isArray(trends.competitorMoves) ? trends.competitorMoves.join("; ") : "—"}`;
  }
  return `You are an expert digital marketing strategist. Return ONLY valid JSON.

BUSINESS: ${data.businessName}
Description: ${data.businessDescription}
Industry: ${data.industry}
Tone: ${data.tone}
TARGET AUDIENCE: ${data.targetAudience}
GOALS: ${data.goals.join(", ")}
BUDGET: $${data.budget}/month
PLATFORMS: ${data.platforms.join(", ")}
COMPETITORS: ${data.competitors.join(", ")}
PAIN POINTS: ${data.painPoints.join(", ")}${trendBlock}

Return a JSON object with: strategyTitle, executiveSummary, competitorAnalysis, targetAudienceProfile, contentThemes (array), keyMessages (array), platformStrategies (object), budgetAllocation (object), expectedResults (object), implementationTimeline, keyMilestones (array).`;
}

async function deductCredit(agencyId: string | null) {
  if (!agencyId) return;
  const url = getServiceUrl("PLATFORM_SERVICE_URL", "http://localhost:4002");
  await internalFetch(`${url}/internal/credits/deduct`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ agencyId, amount: 1 }),
  });
}

/** GET /clients/:clientId/strategy — agency only; clients see shared strategy via GET /shares?forStakeholder=true */
router.get("/", async (req: any, res) => {
  if (!isAgencyUser(req.user)) return res.status(403).json({ error: "Strategy is agency-only. Ask your agency to share it with you." });
  const allowed = await canAccessClient(req.user, req.params.clientId);
  if (!allowed) return res.status(404).json({ error: "Client not found" });
  const strategy = await prisma.marketingStrategy.findUnique({
    where: { clientId: req.params.clientId },
    include: { predictions: true },
  });
  if (!strategy) return res.status(404).json({ error: "Strategy not found" });
  return res.json(strategy);
});

/** POST /clients/:clientId/strategy — agency only */
router.post("/", async (req: any, res) => {
  if (!canEditAsAgency(req.user)) return res.status(403).json({ error: "Only agency editors can generate strategy" });
  try {
    const { clientId } = req.params;
    const allowed = await canAccessClient(req.user, clientId);
    if (!allowed) return res.status(404).json({ error: "Client not found" });
    const client = await prisma.client.findFirst({ where: { id: clientId } });
    if (!client) return res.status(404).json({ error: "Client not found" });

    const platformUrl = getServiceUrl("PLATFORM_SERVICE_URL", "http://localhost:4002");
    const agencyId = req.user.agencyId;
    if (agencyId) {
      const checkRes = await internalFetch(`${platformUrl}/internal/credits/check`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ agencyId, required: 1 }),
      });
      const checkData = await checkRes.json();
      if (!checkData.allowed) return res.status(402).json({ error: checkData.reason ?? "Insufficient credits" });
    }

    const body = req.body ?? {};
    let trends: Record<string, unknown> | undefined;
    const socialUrl = process.env.SOCIAL_SERVICE_URL?.trim() || (process.env.NODE_ENV !== "production" ? "http://localhost:4004" : undefined);
    if (socialUrl) {
      try {
        const trendRes = await internalFetch(`${socialUrl}/internal/trends/${clientId}?platform=instagram`);
        if (trendRes.ok) trends = (await trendRes.json()) as Record<string, unknown>;
      } catch (_) {}
    }
    const budgetObj = client.budget && typeof client.budget === "object" ? (client.budget as { monthly?: number }) : {};
    const clientPlatforms = Array.isArray(client.preferredPlatforms) ? client.preferredPlatforms : [];
    const clientPainPoints = Array.isArray(client.painPoints) ? client.painPoints : [];
    const strategyData: StrategyRequest = {
      businessName: body.businessName ?? client.businessName,
      businessDescription: body.businessDescription ?? client.businessDescription,
      industry: body.industry ?? client.industry,
      targetAudience: body.targetAudience ?? client.targetAudience,
      competitors: body.competitors ?? client.competitorWebsites ?? [],
      goals: body.goals ?? client.marketingGoals ?? [],
      budget: body.budget ?? budgetObj.monthly ?? 0,
      platforms: body.platforms?.length ? body.platforms : clientPlatforms,
      tone: body.tone ?? client.brandTone ?? "professional",
      painPoints: body.painPoints?.length ? body.painPoints : clientPainPoints,
    };

    const { apiKey, model } = await getAiConfig(req.user.agencyId ?? null, "strategy");
    const anthropic = new Anthropic({ apiKey });
    let strategy: Awaited<ReturnType<typeof generateStrategyChain>>;
    try {
      strategy = await generateStrategyChain(anthropic as any, model, strategyData, trends);
    } catch (chainErr) {
      console.error("Strategy chain error:", chainErr);
      return res.status(500).json({ error: "Failed to generate strategy. Please try again." });
    }

    const saved = await prisma.marketingStrategy.upsert({
      where: { clientId },
      update: {
        strategyTitle: strategy.strategyTitle,
        executiveSummary: strategy.executiveSummary,
        competitorAnalysis: strategy.competitorAnalysis,
        targetAudienceProfile: strategy.targetAudienceProfile,
        contentThemes: strategy.contentThemes,
        contentPillars: strategy.contentPillars as object,
        keyMessages: strategy.keyMessages,
        platformStrategies: strategy.platformStrategies as object,
        budgetAllocation: strategy.budgetAllocation as object,
        expectedResults: strategy.expectedResults as object,
        implementationTimeline: strategy.implementationTimeline,
        keyMilestones: strategy.keyMilestones,
      },
      create: {
        clientId,
        strategyTitle: strategy.strategyTitle,
        executiveSummary: strategy.executiveSummary,
        competitorAnalysis: strategy.competitorAnalysis,
        targetAudienceProfile: strategy.targetAudienceProfile,
        contentThemes: strategy.contentThemes,
        contentPillars: strategy.contentPillars as object,
        keyMessages: strategy.keyMessages,
        platformStrategies: strategy.platformStrategies as object,
        budgetAllocation: strategy.budgetAllocation as object,
        expectedResults: strategy.expectedResults as object,
        implementationTimeline: strategy.implementationTimeline,
        keyMilestones: strategy.keyMilestones,
      },
    });

    try {
      const predRes = await anthropic.messages.create({
        model,
        max_tokens: 1000,
        messages: [{
          role: "user",
          content: `Based on ${strategyData.industry} business, $${strategyData.budget}/month, ${strategyData.platforms.join(", ")}. Return JSON: { "predictions": [ {"type":"reach","timeframe":"week_1","value":15000,"confidence":80}, {"type":"engagement","timeframe":"week_1","value":750,"confidence":75} ] }`,
        }],
      });
      const predText = predRes.content?.[0]?.type === "text" ? predRes.content[0].text : "";
      const predMatch = predText.match(/\{[\s\S]*\}/);
      if (predMatch) {
        const { predictions } = JSON.parse(predMatch[0]) as { predictions?: Array<{ type: string; timeframe: string; value: number; confidence: number }> };
        if (Array.isArray(predictions)) {
          for (const p of predictions) {
            await prisma.prediction.create({
              data: {
                strategyId: saved.id,
                predictionType: p.type,
                timeframe: p.timeframe,
                predictedValue: p.value,
                confidence: p.confidence,
                methodology: "AI-generated",
              },
            });
          }
        }
      }
    } catch (_) {}

    await deductCredit(req.user.agencyId);
    return res.status(201).json(saved);
  } catch (e) {
    console.error("Strategy error:", e);
    return res.status(500).json({ error: "Failed to generate strategy" });
  }
});

export { router as strategyRoutes };
