import { svcLog, extendRequestTimeout } from "@sabuji/shared";
import { Router } from "express";
import { createAiClient } from "../lib/ai-client";
import { prisma } from "../lib/db";
import { canAccessClient, isAgencyUser, canEditAsAgency } from "../lib/access";
import { getAiConfig, getAiConfigProviders } from "../lib/ai";
import { internalFetch } from "../lib/internal-fetch";
import { getServiceUrl } from "../lib/env";
import { generateStrategyChain } from "../lib/strategy-chain";
import { getClientMarket } from "../lib/pulse-engine";
import { excludedSocialPlatformsForMarket, getPulseCoveragePlatformIds } from "@sabuji/regional-data";
import { aiRateLimit } from "../middleware/ai-rate-limit";
import { dispatchWebhook } from "../lib/webhook-dispatcher";
import { getCreditWeight } from "../lib/credit-weights";
import { recordUsage, incrementClientSpent } from "../lib/plan-limits-check";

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
  businessLocation?: string;
  serviceArea?: string;
  targetGeographies?: string[];
  languages?: string[];
  currency?: string;
  clientNotes?: string;
  discoveryFollowUpQa?: { q: string; a: string }[];
  primaryMarket?: string;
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
router.post("/", aiRateLimit("strategy"), async (req: any, res) => {
  extendRequestTimeout(req, 300_000);
  const { clientId } = req.params;
  svcLog.info("[strategy] POST received", { clientId });
  if (!canEditAsAgency(req.user)) return res.status(403).json({ error: "Only agency editors can generate strategy" });
  try {
    const allowed = await canAccessClient(req.user, clientId);
    if (!allowed) return res.status(404).json({ error: "Client not found" });
    const client = await prisma.client.findFirst({ where: { id: clientId } });
    if (!client) return res.status(404).json({ error: "Client not found" });

    const platformUrl = getServiceUrl("PLATFORM_SERVICE_URL", "http://localhost:4002");
    // Some tokens may not carry agencyId; fall back to the client's agency.
    const agencyId = req.user.agencyId ?? client.agencyId ?? null;

    const body = req.body ?? {};
    const socialUrl = process.env.SOCIAL_SERVICE_URL?.trim() || (process.env.NODE_ENV !== "production" ? "http://localhost:4004" : undefined);
    const tStart = Date.now();

    // Fire credit check and trends fetch in parallel for speed.
    // Trends are best-effort (non-critical) — errors silently return null.
    // Credit check is a security gate — network/timeout errors must NOT default
    // to allowed; they surface as 503 so generation is blocked, not bypassed.
    let creditAllowed: { allowed: boolean; reason?: string };
    let trends: Record<string, unknown> | null;
    if (agencyId) {
      const creditPromise = internalFetch(`${platformUrl}/internal/credits/check`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ agencyId, required: getCreditWeight("strategy") }),
      }).then((r) => {
        if (!r.ok) throw new Error(`Credit service responded ${r.status}`);
        return r.json() as Promise<{ allowed: boolean; reason?: string }>;
      });
      const trendsPromise = socialUrl
        ? internalFetch(`${socialUrl}/internal/trends/${clientId}?platform=instagram`)
            .then((r) => (r.ok ? (r.json() as Promise<Record<string, unknown>>) : null))
            .catch(() => null)
        : Promise.resolve(null);

      try {
        [creditAllowed, trends] = await Promise.all([creditPromise, trendsPromise]);
      } catch (creditErr) {
        svcLog.error("[strategy] Credit check failed — blocking generation to prevent billing bypass:", creditErr);
        return res.status(503).json({ error: "Credit verification service is temporarily unavailable. Please try again in a moment." });
      }
    } else {
      creditAllowed = { allowed: true };
      trends = socialUrl
        ? await internalFetch(`${socialUrl}/internal/trends/${clientId}?platform=instagram`)
            .then((r) => (r.ok ? (r.json() as Promise<Record<string, unknown>>) : null))
            .catch(() => null)
        : null;
    }

    if (!creditAllowed.allowed) {
      return res.status(402).json({ error: creditAllowed.reason ?? "Insufficient credits" });
    }

    // Deduct credits (non-blocking check passed)
    if (agencyId) {
      const deductRes = await internalFetch(`${platformUrl}/internal/credits/deduct`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ agencyId, amount: getCreditWeight("strategy") }),
      });
      if (!deductRes.ok) return res.status(402).json({ error: (await deductRes.json().catch(() => ({}))).error ?? "Insufficient credits" });
    }
    svcLog.info(`[strategy] pre-flight done in ${Date.now() - tStart}ms (credits+trends parallel)`);
    const budgetObj = client.budget && typeof client.budget === "object" ? (client.budget as { monthly?: number }) : {};
    const clientPlatforms = Array.isArray(client.preferredPlatforms) ? client.preferredPlatforms : [];
    const clientPainPoints = Array.isArray(client.painPoints) ? client.painPoints : [];
    const clientGeo = client as { businessLocation?: string; serviceArea?: string; targetGeographies?: string[]; languages?: string[]; currency?: string };
    const clientExtras = client.discoveryExtras && typeof client.discoveryExtras === "object" && !Array.isArray(client.discoveryExtras) ? client.discoveryExtras as Record<string, unknown> : {};
    const followUpQa = Array.isArray(clientExtras.followUpQa) ? clientExtras.followUpQa as { q: string; a: string }[] : [];
    const primaryMarket = getClientMarket({
      businessLocation: body.businessLocation ?? clientGeo.businessLocation,
      targetGeographies: body.targetGeographies?.length ? body.targetGeographies : clientGeo.targetGeographies,
    });
    const banned = new Set(excludedSocialPlatformsForMarket(primaryMarket));
    let resolvedPlatforms: string[] =
      Array.isArray(body.platforms) && body.platforms.length > 0
        ? body.platforms.map((x: unknown) => String(x))
        : [...clientPlatforms];
    resolvedPlatforms = resolvedPlatforms.filter((p) => !banned.has(p.toLowerCase()));
    if (resolvedPlatforms.length === 0) {
      resolvedPlatforms = getPulseCoveragePlatformIds(primaryMarket).filter((p) => !banned.has(p));
    }
    const strategyData: StrategyRequest = {
      businessName: body.businessName ?? client.businessName,
      businessDescription: body.businessDescription ?? client.businessDescription,
      industry: body.industry ?? client.industry,
      targetAudience: body.targetAudience ?? client.targetAudience,
      competitors: body.competitors ?? client.competitorWebsites ?? [],
      goals: body.goals ?? client.marketingGoals ?? [],
      budget: body.budget ?? budgetObj.monthly ?? 0,
      platforms: resolvedPlatforms,
      tone: body.tone ?? client.brandTone ?? "professional",
      painPoints: body.painPoints?.length ? body.painPoints : clientPainPoints,
      businessLocation: body.businessLocation ?? clientGeo.businessLocation,
      serviceArea: body.serviceArea ?? clientGeo.serviceArea,
      targetGeographies: body.targetGeographies?.length ? body.targetGeographies : clientGeo.targetGeographies,
      languages: body.languages?.length ? body.languages : clientGeo.languages,
      currency: body.currency ?? clientGeo.currency ?? "USD",
      clientNotes: (client as { clientNotes?: string | null }).clientNotes ?? undefined,
      discoveryFollowUpQa: followUpQa.length > 0 ? followUpQa : undefined,
      primaryMarket,
    };

    const agencyIdOrNull = agencyId;
    const providers = await getAiConfigProviders(agencyIdOrNull, "strategy");
    const configsToTry: { apiKey: string; model: string; provider: string | undefined }[] =
      Array.isArray(providers) && providers.length > 0
        ? providers.map((p) => ({ apiKey: p.apiKey, model: p.model, provider: p.provider }))
        : await (async () => {
            try {
              const c = await getAiConfig(agencyIdOrNull, "strategy");
              return [{ apiKey: c.apiKey, model: c.model, provider: c.provider }];
            } catch {
              return [];
            }
          })();
    if (configsToTry.length === 0) {
      return res.status(503).json({ error: "AI not configured. Set CLAUDE_API_KEY or configure AI in API Settings." });
    }

    let strategy: Awaited<ReturnType<typeof generateStrategyChain>> | null = null;
    let winningAiClient: ReturnType<typeof createAiClient> | null = null;
    let winningModel: string = "";
    let lastErr: unknown = null;
    for (let i = 0; i < configsToTry.length; i++) {
      const { apiKey, model, provider } = configsToTry[i];
      svcLog.info(`[strategy] try ${i + 1}/${configsToTry.length} — provider: ${provider ?? "default"}, model: ${model}`);
      const aiClient = createAiClient(apiKey, provider);
      try {
        strategy = await generateStrategyChain(aiClient as any, model, strategyData, trends ?? undefined);
        winningAiClient = aiClient;
        winningModel = model;
        if (i > 0) svcLog.info(`[strategy] succeeded with fallback provider: ${provider}`);
        break;
      } catch (chainErr: any) {
        lastErr = chainErr;
        const msg = String(chainErr?.message ?? "").toLowerCase();
        const is429 = chainErr?.message?.includes("429") || chainErr?.status === 429;
        const isQuota = msg.includes("quota") || msg.includes("credit balance") || msg.includes("billing") || msg.includes("insufficient") || chainErr?.status === 402;
        const isAuth = chainErr?.status === 401 || msg.includes("authentication_error") || msg.includes("invalid x-api-key") || msg.includes("invalid api key");
        const isModel = chainErr?.status === 404 || msg.includes("model") || msg.includes("not found");
        if (i < configsToTry.length - 1) {
          const reason = is429 || isQuota ? "429/quota" : isAuth ? "auth/key" : isModel ? "model" : "provider error";
          svcLog.warn(`[strategy] provider ${provider} failed (${reason}), trying next:`, chainErr?.message?.slice(0, 120));
          continue;
        }
        svcLog.error("Strategy chain error:", chainErr);
        break;
      }
    }
    if (!strategy) {
      if (agencyId) {
        await internalFetch(`${platformUrl}/internal/credits/refund`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ agencyId, amount: getCreditWeight("strategy") }),
        }).catch(() => {});
      }
      return res.status(503).json({ error: "Strategy generation failed. Your discovery data was saved — you can try again from the Strategy tab." });
    }

    let saved: Awaited<ReturnType<typeof prisma.marketingStrategy.upsert>>;
    try {
      saved = await prisma.marketingStrategy.upsert({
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
    } catch (saveErr) {
      svcLog.error("Strategy save error:", saveErr);
      if (agencyId) {
        await internalFetch(`${platformUrl}/internal/credits/refund`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ agencyId, amount: getCreditWeight("strategy") }),
        }).catch(() => {});
      }
      return res.status(503).json({ error: "Failed to save strategy. Your discovery data was saved — try again from the Strategy tab." });
    }

    // Auto-generate milestones from keyMilestones
    try {
      const existingMilestones = await prisma.milestone.count({ where: { strategyId: saved.id } });
      if (existingMilestones === 0 && strategy.keyMilestones.length > 0) {
        const horizonDays = 90;
        const interval = Math.floor(horizonDays / strategy.keyMilestones.length);
        const startDate = new Date();
        for (let i = 0; i < strategy.keyMilestones.length; i++) {
          const targetDate = new Date(startDate);
          targetDate.setDate(targetDate.getDate() + interval * (i + 1));
          const lower = strategy.keyMilestones[i].toLowerCase();
          let category = "general";
          if (lower.includes("content") || lower.includes("post")) category = "content";
          else if (lower.includes("engage") || lower.includes("comment")) category = "engagement";
          else if (lower.includes("follow") || lower.includes("grow") || lower.includes("reach")) category = "growth";
          else if (lower.includes("brand") || lower.includes("voice")) category = "brand";
          else if (lower.includes("campaign") || lower.includes("launch")) category = "campaign";
          await prisma.milestone.create({
            data: {
              strategyId: saved.id,
              title: strategy.keyMilestones[i].slice(0, 500),
              targetDate,
              category,
            },
          });
        }
      }
    } catch (milestoneErr) {
      svcLog.warn("Auto-milestone generation failed (non-fatal):", milestoneErr);
    }

    // Run predictions in the background — don't block the response.
    void (async () => {
      try {
        if (!winningAiClient || !winningModel) return;
        const predRes = await (winningAiClient as any).messages.create({
          model: winningModel,
          max_tokens: 600,
          messages: [{
            role: "user",
            content: `Based on ${strategyData.industry} business, $${strategyData.budget}/month, ${strategyData.platforms.join(", ")}. Return JSON: { "predictions": [ {"type":"reach","timeframe":"week_1","value":15000,"confidence":80}, {"type":"engagement","timeframe":"week_1","value":750,"confidence":75} ] }`,
          }],
        });
        const predText = predRes.content?.[0]?.type === "text" ? (predRes.content[0].text ?? "") : "";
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
      } catch (predErr) {
        svcLog.warn("Strategy predictions failed (non-fatal background):", predErr);
      }
    })();

    const admins = await prisma.clientStakeholder.findMany({ where: { clientId, role: "CLIENT_ADMIN" }, select: { userId: true } });
    if (admins.length > 0) {
      const authUrl = getServiceUrl("AUTH_SERVICE_URL", "http://localhost:4001");
      const ids = admins.map((a) => a.userId).join(",");
      internalFetch(`${authUrl}/internal/users?ids=${ids}`)
        .then((uRes) => uRes.ok ? uRes.json() : [])
        .then((users: { id: string; email?: string }[]) => {
          const emails = users.map((u) => u.email).filter(Boolean) as string[];
          if (emails.length) {
            import("../lib/email").then(({ sendStrategyReadyEmail }) =>
              sendStrategyReadyEmail(emails, client.businessName ?? "Client").catch(() => {})
            ).catch(() => {});
          }
        })
        .catch(() => {});
      import("../lib/notify-in-app").then(({ createNotifications }) =>
        createNotifications({
          userIds: admins.map((a) => a.userId),
          type: "strategy_ready",
          title: "Strategy ready",
          body: `Marketing strategy for ${client.businessName ?? "client"} is ready.`,
          link: `/portal/${clientId}/shared`,
          metadata: { clientId },
          agencyId: client.agencyId,
        }).catch(() => {})
      ).catch(() => {});
    }
    dispatchWebhook(clientId, "strategy.generated", {
      strategyId: saved.id, clientId, title: saved.strategyTitle,
    }).catch(() => {});

    if (agencyId) recordUsage(agencyId, "strategy");
    incrementClientSpent(clientId, getCreditWeight("strategy"));
    svcLog.info(`[strategy] total strategy generation: ${Date.now() - tStart}ms`);
    return res.status(201).json(saved);
  } catch (e) {
    svcLog.error("Strategy error:", e);
    return res.status(503).json({ error: "Strategy generation failed. Your discovery data was saved — try again from the Strategy tab." });
  }
});

export { router as strategyRoutes };
