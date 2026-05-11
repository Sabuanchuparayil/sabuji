import { Router } from "express";
import { requireAuth, requireAgencyOrPortal } from "../middleware/tenant";
import { prisma } from "../lib/db";
import { addTrendJob } from "../lib/queue";
import { internalFetch } from "../lib/internal-fetch";
import Anthropic from "@anthropic-ai/sdk";

import { getServiceUrl } from "../lib/env";

function getAnthropicClient(): Anthropic | null {
  const key = process.env.CLAUDE_API_KEY?.trim();
  if (!key) return null;
  return new Anthropic({ apiKey: key });
}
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

  // Fetch client context for better analysis
  const clientsServiceUrl = getServiceUrl("CLIENTS_SERVICE_URL", "http://localhost:4001");
  let clientContext = { industry: "general", businessName: "business", targetAudience: "" };
  try {
    const clientRes = await internalFetch(`${clientsServiceUrl}/internal/clients/${clientId}/summary`);
    if (clientRes.ok) {
      const data = await clientRes.json();
      clientContext = {
        industry: data.industry || "general",
        businessName: data.businessName || "business",
        targetAudience: data.targetAudience || "",
      };
    }
  } catch {
    // Use defaults
  }

  // Try AI-powered analysis first
  const anthropic = getAnthropicClient();
  if (anthropic) {
    try {
      const prompt = `Analyze these hashtags for ${platform} marketing. Context: ${clientContext.businessName} in the ${clientContext.industry} industry${clientContext.targetAudience ? `, targeting ${clientContext.targetAudience}` : ""}.

Hashtags to analyze: ${cleaned.map((t) => `#${t}`).join(", ")}

For EACH hashtag, provide analysis based on real social media patterns. Consider:
- How commonly this hashtag is used on ${platform}
- Whether it's too generic (millions of posts) or appropriately niche
- Its relevance to the ${clientContext.industry} industry
- Competition level (how hard to rank/stand out)

Return ONLY valid JSON with this exact structure:
{
  "analysis": [
    {
      "hashtag": "#example",
      "category": "generic" | "industry" | "niche" | "branded" | "promotional" | "trending" | "community",
      "estimatedReach": "very high" | "high" | "medium" | "low",
      "competitiveness": "very high" | "high" | "medium" | "low",
      "relevance": "high" | "medium" | "low",
      "reasoning": "Brief explanation of why this hashtag has these ratings",
      "suggestedAlternatives": ["#alt1", "#alt2", "#alt3"]
    }
  ],
  "recommended": ["#hashtag1", "#hashtag2"],
  "avoid": ["#hashtag3"],
  "strategy": "Brief 1-2 sentence strategy tip for using these hashtags effectively"
}

Important:
- estimatedReach: "very high" = millions of posts, "high" = 100k+, "medium" = 10k-100k, "low" = under 10k
- competitiveness: How hard it is to get visibility with this hashtag
- relevance: How well it fits ${clientContext.industry} and ${clientContext.businessName}
- suggestedAlternatives: More specific or trending variations that could work better
- Be specific and different for each hashtag - don't give same ratings to all`;

      const response = await anthropic.messages.create({
        model: "claude-sonnet-4-20250514",
        max_tokens: 2000,
        messages: [{ role: "user", content: prompt }],
      });

      const text = response.content[0]?.type === "text" ? response.content[0].text : "";
      const jsonMatch = text.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]);
        if (Array.isArray(parsed.analysis) && parsed.analysis.length > 0) {
          return res.json({
            analysis: parsed.analysis,
            recommended: Array.isArray(parsed.recommended) ? parsed.recommended : [],
            avoid: Array.isArray(parsed.avoid) ? parsed.avoid : [],
            strategy: typeof parsed.strategy === "string" ? parsed.strategy : undefined,
          });
        }
      }
    } catch (err) {
      console.warn("[hashtag-analysis] AI analysis failed, falling back to heuristics:", err instanceof Error ? err.message : err);
    }
  }

  // Fallback to improved heuristic analysis if AI is not available
  const analysis = cleaned.map((tag: string) => {
    const len = tag.length;
    const words = tag.split(/[_\-]/).filter(Boolean);
    
    // More nuanced generic detection
    const genericWords = ["love", "life", "happy", "photo", "video", "instagood", "follow", "like", "beautiful", "amazing", "best", "good", "nice", "cool", "fun", "great"];
    const isGeneric = len <= 3 || genericWords.includes(tag) || (len <= 6 && !tag.includes("_"));
    
    // Check for industry-specific patterns
    const industryLower = clientContext.industry.toLowerCase();
    const isIndustryRelated = tag.includes(industryLower.replace(/\s+/g, "")) || 
                              industryLower.split(/\s+/).some((w) => w.length > 3 && tag.includes(w));
    
    // Niche detection - more specific hashtags
    const isNiche = len > 12 || words.length >= 3 || /\d{4}/.test(tag) || tag.includes(platform);
    const isBranded = tag.includes("brand") || tag.includes("official") || tag.includes(clientContext.businessName.toLowerCase().replace(/\s+/g, ""));
    const isPromotional = ["sale", "deal", "offer", "discount", "promo", "free", "giveaway", "contest"].some((p) => tag.includes(p));
    const isCommunity = tag.endsWith("community") || tag.endsWith("tribe") || tag.endsWith("fam") || tag.endsWith("nation");
    const isTrending = tag.includes("2024") || tag.includes("2025") || tag.includes("2026") || tag.endsWith("trend") || tag.endsWith("viral");

    let category = "industry";
    if (isGeneric) category = "generic";
    else if (isBranded) category = "branded";
    else if (isPromotional) category = "promotional";
    else if (isCommunity) category = "community";
    else if (isTrending) category = "trending";
    else if (isNiche) category = "niche";

    // More varied reach/competition based on multiple factors
    let estimatedReach: string;
    let competitiveness: string;
    let relevance: string;

    if (isGeneric) {
      estimatedReach = "very high";
      competitiveness = "very high";
      relevance = isIndustryRelated ? "medium" : "low";
    } else if (isBranded) {
      estimatedReach = "low";
      competitiveness = "low";
      relevance = "high";
    } else if (isNiche) {
      estimatedReach = len > 20 ? "low" : "medium";
      competitiveness = "low";
      relevance = isIndustryRelated ? "high" : "medium";
    } else if (isCommunity) {
      estimatedReach = "medium";
      competitiveness = "medium";
      relevance = "high";
    } else if (isTrending) {
      estimatedReach = "high";
      competitiveness = "high";
      relevance = isIndustryRelated ? "high" : "medium";
    } else if (isPromotional) {
      estimatedReach = "high";
      competitiveness = "very high";
      relevance = "medium";
    } else {
      // Industry hashtags - vary based on length and specificity
      estimatedReach = len <= 8 ? "high" : len <= 12 ? "medium" : "low";
      competitiveness = len <= 8 ? "high" : "medium";
      relevance = isIndustryRelated ? "high" : "medium";
    }

    // Generate contextual alternatives
    const suggestedAlternatives: string[] = [];
    if (isGeneric) {
      suggestedAlternatives.push(`${tag}${platform}`, `${tag}of${platform}`, `daily${tag}`);
    } else if (isIndustryRelated) {
      suggestedAlternatives.push(`${tag}tips`, `${tag}life`, `${tag}${new Date().getFullYear()}`);
    } else {
      suggestedAlternatives.push(`${tag}daily`, `${tag}community`, `best${tag}`);
    }

    return {
      hashtag: `#${tag}`,
      category,
      estimatedReach,
      competitiveness,
      relevance,
      reasoning: `${category} hashtag with ${estimatedReach} reach potential${isIndustryRelated ? ", relevant to your industry" : ""}`,
      suggestedAlternatives: suggestedAlternatives.slice(0, 3).map((a) => `#${a.toLowerCase()}`),
    };
  });

  const recommended = analysis
    .filter((a) => (a.relevance === "high" || a.relevance === "medium") && a.competitiveness !== "very high")
    .map((a) => a.hashtag);
  const avoid = analysis
    .filter((a) => a.competitiveness === "very high" && a.relevance === "low")
    .map((a) => a.hashtag);

  return res.json({ analysis, recommended, avoid });
});

export { router as trendsRoutes };
