import { svcLog} from "@sabuji/shared";
import { Router, type NextFunction, type Response } from "express";
import { prisma } from "../lib/db";
import { canAccessClient, canEditAsAgency } from "../lib/access";
import { runWithAiFallback, AiConfigError } from "../lib/ai";
import { aiRateLimit } from "../middleware/ai-rate-limit";
import { checkCreditsAndDeduct, refundCredits } from "../lib/plan-limits-check";
import { getCreditWeight } from "../lib/credit-weights";

const router = Router({ mergeParams: true });

async function ensureWrite(req: any, res: Response, next: NextFunction) {
  if (!canEditAsAgency(req.user)) return res.status(403).json({ error: "Editors only" });
  const allowed = await canAccessClient(req.user, req.params.clientId);
  if (!allowed) return res.status(404).json({ error: "Client not found" });
  next();
}

router.post("/build-personas", ensureWrite, aiRateLimit("strategy"), async (req: any, res: Response) => {
  const { clientId } = req.params;
  const b = req.body ?? {};

  const client = await prisma.client.findUnique({
    where: { id: clientId },
    select: {
      businessName: true, businessDescription: true, industry: true,
      targetAudience: true, marketingGoals: true, painPoints: true,
      preferredPlatforms: true, targetGeographies: true,
    },
  });
  if (!client) return res.status(404).json({ error: "Client not found" });

  const product = typeof b.product === "string" ? b.product.trim() : "";
  const count = Math.min(5, Math.max(1, parseInt(b.count) || 3));

  const agencyId: string | null = req.user?.agencyId ?? null;
  const creditCost = getCreditWeight("strategy");
  if (agencyId) {
    const creditCheck = await checkCreditsAndDeduct(agencyId, creditCost);
    if (!creditCheck.allowed) return res.status(402).json({ error: creditCheck.reason ?? "Insufficient credits" });
  }

  const prompt = `You are an audience strategist for paid social advertising.

BRAND: ${client.businessName}
INDUSTRY: ${client.industry}
DESCRIPTION: ${client.businessDescription}
TARGET AUDIENCE: ${client.targetAudience}
GOALS: ${Array.isArray(client.marketingGoals) ? client.marketingGoals.join(", ") : ""}
PAIN POINTS: ${Array.isArray(client.painPoints) ? client.painPoints.join(", ") : ""}
PLATFORMS: ${Array.isArray(client.preferredPlatforms) ? client.preferredPlatforms.join(", ") : ""}
GEOS: ${Array.isArray(client.targetGeographies) ? (client.targetGeographies.join(", ") || "Global") : "Global"}
${product ? `SPECIFIC PRODUCT: ${product}` : ""}

Build ${count} detailed buyer personas for ad targeting. Each persona should map to real platform targeting options.

Return ONLY valid JSON:
{
  "personas": [
    {
      "name": "Persona name (e.g. 'Busy Professional Sarah')",
      "demographics": { "ageRange": "25-34", "gender": "all|male|female", "income": "description", "education": "description", "location": "description" },
      "psychographics": { "interests": ["..."], "values": ["..."], "lifestyle": "..." },
      "behavior": { "onlineBehavior": "...", "purchaseTriggers": ["..."], "objections": ["..."] },
      "platformTargeting": {
        "facebook": { "interests": ["..."], "behaviors": ["..."], "customAudience": "description" },
        "instagram": { "interests": ["..."], "contentPreferences": ["..."] }
      },
      "funnelStage": "awareness|consideration|conversion",
      "estimatedValue": "high|medium|low",
      "messagingAngle": "Best way to reach this persona"
    }
  ]
}`;

  try {
    const result = await runWithAiFallback(req.user.agencyId, "strategy", async (ctx) => {
      const response = await ctx.client.messages.create({
        model: ctx.model,
        max_tokens: 4000,
        messages: [{ role: "user", content: prompt }],
      });
      const text = (response.content ?? []).filter((b: any) => b.type === "text").map((b: any) => b.text).join("");
      const jsonMatch = text.match(/\{[\s\S]*\}/);
      if (!jsonMatch) throw new Error("No JSON");
      return JSON.parse(jsonMatch[0]);
    });
    return res.json(result);
  } catch (e) {
    if (agencyId) await refundCredits(agencyId, creditCost).catch(() => {});
    if (e instanceof AiConfigError) return res.status(503).json({ error: "AI not configured", code: "AI_NOT_CONFIGURED" });
    svcLog.error("[audience] persona error:", e instanceof Error ? e.message : e);
    return res.status(500).json({ error: "Failed to build personas" });
  }
});

router.post("/funnel-structure", ensureWrite, aiRateLimit("strategy"), async (req: any, res: Response) => {
  const { clientId } = req.params;
  const b = req.body ?? {};

  const client = await prisma.client.findUnique({
    where: { id: clientId },
    select: { businessName: true, businessDescription: true, industry: true, targetAudience: true, marketingGoals: true, budget: true },
  });
  if (!client) return res.status(404).json({ error: "Client not found" });

  const agencyId2: string | null = req.user?.agencyId ?? null;
  const creditCost2 = getCreditWeight("strategy");
  if (agencyId2) {
    const creditCheck = await checkCreditsAndDeduct(agencyId2, creditCost2);
    if (!creditCheck.allowed) return res.status(402).json({ error: creditCheck.reason ?? "Insufficient credits" });
  }

  const totalBudget = typeof b.totalBudget === "number" ? b.totalBudget : 1000;
  const duration = typeof b.durationDays === "number" ? b.durationDays : 30;
  const platforms = Array.isArray(b.platforms) ? b.platforms : ["facebook", "instagram"];
  const objective = typeof b.objective === "string" ? b.objective : "conversions";

  const prompt = `You are a performance marketing strategist specializing in paid social ad funnels.

BRAND: ${client.businessName}
INDUSTRY: ${client.industry}
DESCRIPTION: ${client.businessDescription}
AUDIENCE: ${client.targetAudience}
GOALS: ${Array.isArray(client.marketingGoals) ? client.marketingGoals.join(", ") : ""}
TOTAL BUDGET: $${totalBudget}
DURATION: ${duration} days
PLATFORMS: ${platforms.join(", ")}
PRIMARY OBJECTIVE: ${objective}

Design a complete advertising funnel with budget allocation, audience targeting per stage, and KPIs.

Return ONLY valid JSON:
{
  "funnel": {
    "tofu": {
      "name": "Top of Funnel - Awareness",
      "budgetPercent": 40,
      "budgetAmount": 400,
      "objective": "reach/awareness",
      "platforms": ["facebook"],
      "audiences": ["cold audiences", "interest-based"],
      "contentTypes": ["video", "carousel"],
      "kpis": { "cpm": "$5-10", "reach": "40000-80000", "videoViews": "10000+" },
      "duration": "ongoing"
    },
    "mofu": {
      "name": "Middle of Funnel - Consideration",
      "budgetPercent": 35,
      "budgetAmount": 350,
      "objective": "engagement/traffic",
      "platforms": ["facebook", "instagram"],
      "audiences": ["video viewers", "page engagers", "website visitors"],
      "contentTypes": ["testimonials", "demos", "blog posts"],
      "kpis": { "cpc": "$0.50-1.50", "ctr": "2-4%", "pageViews": "5000+" },
      "duration": "days 7+"
    },
    "bofu": {
      "name": "Bottom of Funnel - Conversion",
      "budgetPercent": 25,
      "budgetAmount": 250,
      "objective": "conversions",
      "platforms": ["facebook", "instagram"],
      "audiences": ["retargeting", "lookalike", "cart abandoners"],
      "contentTypes": ["offers", "urgency", "social proof"],
      "kpis": { "cpa": "$10-25", "roas": "3-5x", "conversions": "10-25" },
      "duration": "days 14+"
    }
  },
  "timeline": [
    { "week": 1, "focus": "Launch TOFU + setup pixels", "budget": "$250" }
  ],
  "tips": ["tip 1"]
}`;

  try {
    const result = await runWithAiFallback(req.user.agencyId, "strategy", async (ctx) => {
      const response = await ctx.client.messages.create({
        model: ctx.model,
        max_tokens: 4000,
        messages: [{ role: "user", content: prompt }],
      });
      const text = (response.content ?? []).filter((b: any) => b.type === "text").map((b: any) => b.text).join("");
      const jsonMatch = text.match(/\{[\s\S]*\}/);
      if (!jsonMatch) throw new Error("No JSON");
      return JSON.parse(jsonMatch[0]);
    });
    return res.json(result);
  } catch (e) {
    if (agencyId2) await refundCredits(agencyId2, creditCost2).catch(() => {});
    if (e instanceof AiConfigError) return res.status(503).json({ error: "AI not configured", code: "AI_NOT_CONFIGURED" });
    svcLog.error("[audience] funnel error:", e instanceof Error ? e.message : e);
    return res.status(500).json({ error: "Failed to generate funnel structure" });
  }
});

export { router as audienceRoutes };
