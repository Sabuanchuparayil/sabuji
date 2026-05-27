import { svcLog, extendRequestTimeout } from "@sabuji/shared";
import { Router } from "express";
import { prisma } from "../lib/db";
import { canAccessClient, canEditAsAgency } from "../lib/access";
import { runWithAiFallback, AiConfigError } from "../lib/ai";
import { aiRateLimit } from "../middleware/ai-rate-limit";
import { checkCreditsAndDeduct, refundCredits, recordUsage, incrementClientSpent } from "../lib/plan-limits-check";
import { getCreditWeight } from "../lib/credit-weights";
import { getRegionalStrategyComplianceAppendix } from "@sabuji/regional-data";
import { getClientMarket } from "../lib/pulse-engine";

const router = Router({ mergeParams: true });

/** Map provider/SDK errors to safe JSON for the dashboard (no secrets). */
function intelligenceBriefErrorPayload(e: unknown): { status: number; body: Record<string, string> } {
  if (e instanceof AiConfigError) {
    return {
      status: 503,
      body: {
        error:
          "AI not configured. Add API keys under Dashboard → API Interface (or set CLAUDE_API_KEY on the server).",
        code: "AI_NOT_CONFIGURED",
      },
    };
  }
  const msg = e instanceof Error ? e.message : String(e);
  const lower = msg.toLowerCase();
  if (msg.includes("429") || lower.includes("rate limit") || lower.includes("too many requests")) {
    return {
      status: 503,
      body: {
        error: "AI provider rate limit reached. Try again in a few minutes.",
        code: "AI_RATE_LIMIT",
      },
    };
  }
  if (lower.includes("credit balance") || lower.includes("billing") || lower.includes("insufficient") || msg.includes("402")) {
    return {
      status: 503,
      body: {
        error: "AI provider billing issue — credit balance may be depleted. Add credits or switch to another provider in API Interface.",
        code: "AI_BILLING",
      },
    };
  }
  if (
    lower.includes("401") ||
    lower.includes("403") ||
    lower.includes("unauthorized") ||
    lower.includes("invalid api key") ||
    lower.includes("incorrect api key") ||
    lower.includes("authentication")
  ) {
    return {
      status: 503,
      body: {
        error:
          "The AI provider rejected the API key, or the provider type does not match the key (e.g. DeepSeek keys must use provider “DeepSeek”, not Anthropic). Update API Interface or Platform Admin API Settings.",
        code: "AI_AUTH_FAILED",
      },
    };
  }
  if (
    lower.includes("model") &&
    (lower.includes("not found") || lower.includes("does not exist") || lower.includes("invalid") || lower.includes("unknown"))
  ) {
    return {
      status: 503,
      body: {
        error:
          "The configured AI model is not valid for this provider. Check the model name in API Interface / admin API Settings.",
        code: "AI_MODEL_INVALID",
      },
    };
  }
  const body: Record<string, string> = {
    error:
      "Intelligence brief generation failed. Check your API keys and try again, or contact support if it persists.",
    code: "INTELLIGENCE_FAILED",
  };
  if (process.env.NODE_ENV !== "production") {
    body.hint = msg.slice(0, 280);
  }
  return { status: 503, body };
}

/** POST /clients/:clientId/intelligence — generate Brand Intelligence Brief */
router.post("/", aiRateLimit("strategy"), async (req: any, res) => {
  extendRequestTimeout(req, 180_000);
  if (!canEditAsAgency(req.user)) return res.status(403).json({ error: "Only agency editors can generate intelligence brief" });
  const { clientId } = req.params;
  const allowed = await canAccessClient(req.user, clientId);
  if (!allowed) return res.status(404).json({ error: "Client not found" });

  const client = await prisma.client.findUnique({
    where: { id: clientId },
    include: {
      siteAnalyses: { orderBy: { crawledAt: "desc" }, take: 10 },
      insights: { take: 20 },
      socialHandles: true,
    },
  });
  if (!client) return res.status(404).json({ error: "Client not found" });

  const agencyId: string | null = req.user.agencyId ?? null;
  const creditCost = getCreditWeight("intelligence");
  if (agencyId) {
    const creditCheck = await checkCreditsAndDeduct(agencyId, creditCost);
    if (!creditCheck.allowed) return res.status(402).json({ error: creditCheck.reason ?? "Insufficient credits" });
  }

  const competitorData = client.siteAnalyses.filter((s) => s.type === "competitor").map((s) => `URL: ${s.url}\nTitle: ${s.title ?? "N/A"}\nSEO Score: ${s.seoScore ?? "N/A"}\nMeta: ${s.metaDescription ?? "N/A"}`).join("\n---\n").slice(0, 3000);
  const clientData = client.siteAnalyses.filter((s) => s.type === "client").map((s) => `URL: ${s.url}\nSEO: ${s.seoScore ?? "N/A"}\nMeta: ${s.metaDescription ?? "N/A"}`).join("\n").slice(0, 1000);
  const socialPresence = client.socialHandles.map((h) => `${h.platform}: @${h.handle ?? "connected"}`).join(", ");
  const currentInsights = client.insights.map((i) => `[${i.insightType}] ${i.title}: ${i.description}`).join("\n").slice(0, 2000);

  const primaryMarket = getClientMarket({
    businessLocation: client.businessLocation,
    targetGeographies: client.targetGeographies,
  });
  const regionalCompliance = getRegionalStrategyComplianceAppendix(primaryMarket);

  const prompt = `Generate a Brand Intelligence Brief for this business. Return ONLY valid JSON.

BUSINESS: ${client.businessName}
INDUSTRY: ${client.industry}
DESCRIPTION: ${client.businessDescription}
WEBSITE: ${client.websiteUrl ?? "N/A"}
SOCIAL PRESENCE: ${socialPresence || "None detected"}
COMPETITORS: ${client.competitorWebsites?.join(", ") ?? "None listed"}

REGIONAL COMPLIANCE (must follow for channel recommendations and competitive analysis):
${regionalCompliance}

CLIENT SITE DATA:
${clientData || "No data"}

COMPETITOR SITE DATA:
${competitorData || "No competitor data"}

CURRENT INSIGHTS:
${currentInsights || "None"}

Return JSON with:
{
  "executiveSummary": "2-3 sentence overview",
  "marketPosition": { "strengths": ["..."], "weaknesses": ["..."], "opportunities": ["..."], "threats": ["..."] },
  "competitorMatrix": [{ "name": "competitor", "strengths": ["..."], "gaps": ["..."], "strategy": "their approach" }],
  "audienceInsights": { "primarySegments": ["..."], "unservedNiches": ["..."], "contentPreferences": ["..."] },
  "channelOpportunities": [{ "channel": "Instagram", "priority": "high" | "medium" | "low", "reason": "..." }],
  "quickWins": ["actionable item 1", "actionable item 2", "actionable item 3"],
  "strategicRecommendations": ["recommendation 1", "recommendation 2"]
}`;

  try {
    const response = await runWithAiFallback(req.user.agencyId ?? client.agencyId ?? null, "strategy", async ({ client: aiClient, model }) =>
      aiClient.messages.create({ model, max_tokens: 3000, messages: [{ role: "user", content: prompt }] })
    );
    const text = response.content?.[0]?.type === "text" ? (response.content[0].text ?? "") : "";
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      if (agencyId) refundCredits(agencyId, creditCost).catch(() => {});
      return res.status(502).json({
        error:
          "The AI response did not contain JSON. Try again, or switch model/provider in API Interface.",
        code: "BRIEF_NON_JSON",
      });
    }

    let brief: Record<string, unknown>;
    try {
      brief = JSON.parse(jsonMatch[0]) as Record<string, unknown>;
    } catch {
      if (agencyId) refundCredits(agencyId, creditCost).catch(() => {});
      return res.status(502).json({
        error:
          "The AI returned malformed JSON. Try again, or use another model in API Interface.",
        code: "BRIEF_PARSE_FAILED",
      });
    }

    // Store as insights
    const quickWins = Array.isArray(brief.quickWins) ? (brief.quickWins as unknown[]).filter((x): x is string => typeof x === "string") : [];
    const channelOpportunities = Array.isArray(brief.channelOpportunities)
      ? (brief.channelOpportunities as unknown[]).filter(
          (x): x is { channel: string; reason: string; priority: string } =>
            !!x &&
            typeof x === "object" &&
            typeof (x as { channel?: unknown }).channel === "string" &&
            typeof (x as { reason?: unknown }).reason === "string" &&
            typeof (x as { priority?: unknown }).priority === "string"
        )
      : [];
    const insightsToCreate = [
      ...quickWins.map((qw) => ({ clientId, insightType: "quick_win" as const, title: "Quick win", description: qw, platform: "strategic", confidence: 0.8 })),
      ...channelOpportunities.map((co) => ({
        clientId,
        insightType: "channel_opportunity" as const,
        title: `${co.channel} — ${co.priority} priority`,
        description: co.reason,
        platform: co.channel.toLowerCase(),
        confidence: co.priority === "high" ? 0.9 : co.priority === "medium" ? 0.7 : 0.5,
      })),
    ];

    await prisma.clientInsight.deleteMany({ where: { clientId, insightType: { in: ["quick_win", "channel_opportunity"] } } });
    if (insightsToCreate.length > 0) {
      await prisma.clientInsight.createMany({ data: insightsToCreate });
    }

    const existingKit =
      typeof client.brandKit === "object" && client.brandKit ? (client.brandKit as Record<string, unknown>) : {};
    await prisma.client.update({
      where: { id: clientId },
      data: {
        brandKit: {
          ...existingKit,
          intelligenceBrief: brief,
          intelligenceBriefGeneratedAt: new Date().toISOString(),
        } as any,
      },
    });

    if (agencyId) recordUsage(agencyId, "intelligence");
    incrementClientSpent(clientId, creditCost);
    void import("../lib/send-action-email").then(async ({ notifyStrategyReadyEmails, getAppBase, buildAppLink }) => {
      const appBase = await getAppBase();
      return notifyStrategyReadyEmails({
        clientId,
        businessName: client.businessName ?? "Client",
        type: "Brand Intelligence Brief",
        creatorUserId: req.user?.sub,
        viewUrl: buildAppLink(appBase, `/dashboard/${clientId}/intelligence`),
      });
    }).catch(() => {});
    return res.json({ brief });
  } catch (e) {
    if (agencyId) await refundCredits(agencyId, creditCost);
    svcLog.error("Intelligence brief error:", e);
    const { status, body } = intelligenceBriefErrorPayload(e);
    return res.status(status).json(body);
  }
});

/** GET /clients/:clientId/intelligence — get latest insights */
router.get("/", async (req: any, res) => {
  const { clientId } = req.params;
  const allowed = await canAccessClient(req.user, clientId);
  if (!allowed) return res.status(404).json({ error: "Client not found" });

  const row = await prisma.client.findUnique({
    where: { id: clientId },
    select: { brandKit: true },
  });
  const kit = row?.brandKit && typeof row.brandKit === "object" && !Array.isArray(row.brandKit) ? (row.brandKit as Record<string, unknown>) : {};
  const storedBrief = kit.intelligenceBrief ?? null;
  const briefGeneratedAt = typeof kit.intelligenceBriefGeneratedAt === "string" ? kit.intelligenceBriefGeneratedAt : null;

  const insights = await prisma.clientInsight.findMany({
    where: { clientId, insightType: { in: ["quick_win", "channel_opportunity", "presence_score", "seo_gap", "social_gap", "brand_gap"] } },
    orderBy: { createdAt: "desc" },
    take: 50,
  });

  return res.json({ insights, brief: storedBrief, briefGeneratedAt });
});

export { router as intelligenceRoutes };
