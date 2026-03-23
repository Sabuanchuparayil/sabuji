import { Router } from "express";
import { prisma } from "../lib/db";
import { canAccessClient, canEditAsAgency } from "../lib/access";
import { runWithAiFallback, AiConfigError } from "../lib/ai";
import { aiRateLimit } from "../middleware/ai-rate-limit";

const router = Router({ mergeParams: true });

/** POST /clients/:clientId/intelligence — generate Brand Intelligence Brief */
router.post("/", aiRateLimit("strategy"), async (req: any, res) => {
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

  const competitorData = client.siteAnalyses.filter((s) => s.type === "competitor").map((s) => `URL: ${s.url}\nTitle: ${s.title ?? "N/A"}\nSEO Score: ${s.seoScore ?? "N/A"}\nMeta: ${s.metaDescription ?? "N/A"}`).join("\n---\n").slice(0, 3000);
  const clientData = client.siteAnalyses.filter((s) => s.type === "client").map((s) => `URL: ${s.url}\nSEO: ${s.seoScore ?? "N/A"}\nMeta: ${s.metaDescription ?? "N/A"}`).join("\n").slice(0, 1000);
  const socialPresence = client.socialHandles.map((h) => `${h.platform}: @${h.handle ?? "connected"}`).join(", ");
  const currentInsights = client.insights.map((i) => `[${i.insightType}] ${i.title}: ${i.description}`).join("\n").slice(0, 2000);

  const prompt = `Generate a Brand Intelligence Brief for this business. Return ONLY valid JSON.

BUSINESS: ${client.businessName}
INDUSTRY: ${client.industry}
DESCRIPTION: ${client.businessDescription}
WEBSITE: ${client.websiteUrl ?? "N/A"}
SOCIAL PRESENCE: ${socialPresence || "None detected"}
COMPETITORS: ${client.competitorWebsites?.join(", ") ?? "None listed"}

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
    if (!jsonMatch) return res.status(500).json({ error: "Could not parse AI response" });

    const brief = JSON.parse(jsonMatch[0]);

    // Store as insights
    const insightsToCreate = [
      ...(brief.quickWins || []).map((qw: string) => ({ clientId, insightType: "quick_win" as const, title: "Quick win", description: qw, platform: "strategic", confidence: 0.8 })),
      ...(brief.channelOpportunities || []).map((co: { channel: string; reason: string; priority: string }) => ({ clientId, insightType: "channel_opportunity" as const, title: `${co.channel} — ${co.priority} priority`, description: co.reason, platform: co.channel.toLowerCase(), confidence: co.priority === "high" ? 0.9 : co.priority === "medium" ? 0.7 : 0.5 })),
    ];

    await prisma.clientInsight.deleteMany({ where: { clientId, insightType: { in: ["quick_win", "channel_opportunity"] } } });
    if (insightsToCreate.length > 0) {
      await prisma.clientInsight.createMany({ data: insightsToCreate });
    }

    return res.json({ brief });
  } catch (e) {
    console.error("Intelligence brief error:", e);
    if (e instanceof AiConfigError) {
      return res.status(503).json({
        error: "AI not configured. Add API keys under Dashboard → API Interface (or set CLAUDE_API_KEY on the server).",
        code: "AI_NOT_CONFIGURED",
      });
    }
    const msg = e instanceof Error ? e.message : "";
    if (msg.includes("429") || msg.toLowerCase().includes("rate limit")) {
      return res.status(503).json({ error: "AI provider rate limit reached. Try again in a few minutes.", code: "AI_RATE_LIMIT" });
    }
    return res.status(503).json({
      error: "Intelligence brief generation failed. Check API keys and try again, or contact support if it persists.",
      code: "INTELLIGENCE_FAILED",
    });
  }
});

/** GET /clients/:clientId/intelligence — get latest insights */
router.get("/", async (req: any, res) => {
  const { clientId } = req.params;
  const allowed = await canAccessClient(req.user, clientId);
  if (!allowed) return res.status(404).json({ error: "Client not found" });

  const insights = await prisma.clientInsight.findMany({
    where: { clientId, insightType: { in: ["quick_win", "channel_opportunity", "presence_score", "seo_gap", "social_gap", "brand_gap"] } },
    orderBy: { createdAt: "desc" },
    take: 50,
  });

  return res.json({ insights });
});

export { router as intelligenceRoutes };
