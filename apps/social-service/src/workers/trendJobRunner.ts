import Anthropic from "@anthropic-ai/sdk";
import { prisma } from "../lib/db";
import { getAiConfig } from "../lib/ai";
import { internalFetch } from "../lib/internal-fetch";
import { getServiceUrl } from "../lib/env";
import { decrypt } from "../lib/encryption";
import { fetchAggregatedPlatformTrends } from "../lib/platform-trends";

function getClientsServiceUrl(): string {
  return getServiceUrl("CLIENTS_SERVICE_URL", "http://localhost:4003");
}

export interface TrendJobData {
  clientId: string | null;
  agencyId: string;
  platform: string;
}

export async function runTrendJob(data: TrendJobData): Promise<void> {
  const { clientId, agencyId, platform } = data;
  let industry = "";
  let targetAudience = "";
  let competitors: string[] = [];
  let goals: string[] = [];
  let businessDescription = "";

  if (clientId) {
    const res = await internalFetch(`${getClientsServiceUrl()}/internal/clients/${clientId}/trend-context`);
    if (res.ok) {
      const ctx = await res.json();
      industry = ctx.industry ?? "";
      targetAudience = ctx.targetAudience ?? "";
      competitors = Array.isArray(ctx.competitors) ? ctx.competitors : [];
      goals = Array.isArray(ctx.goals) ? ctx.goals : [];
      businessDescription = ctx.businessDescription ?? "";
    }
  }

  let platformVerified: { hashtags: string[]; searchQueries: string[] } = { hashtags: [], searchQueries: [] };
  let platformSources: string[] = [];
  if (clientId) {
    try {
      const igConn = await prisma.platformConnection.findFirst({
        where: { clientId, platform: "instagram", isActive: true },
        select: { accessToken: true, metadata: true },
      });
      if (igConn) {
        const token = decrypt(igConn.accessToken);
        const meta = igConn.metadata as Record<string, unknown> | null;
        const igUser = meta?.instagramBusinessAccountId != null ? String(meta.instagramBusinessAccountId) : null;
        const agg = await fetchAggregatedPlatformTrends({
          metaAccessToken: token,
          instagramBusinessUserId: igUser,
        });
        const tagSet = new Set<string>();
        for (const h of [...agg.meta.hashtags, ...agg.tiktok.hashtags]) {
          const clean = String(h).replace(/^#/, "").toLowerCase();
          if (clean) tagSet.add(`#${clean}`);
        }
        platformVerified = {
          hashtags: [...tagSet].slice(0, 20),
          searchQueries: agg.google.queries.slice(0, 10),
        };
        platformSources = [...new Set([...agg.sources, "ai_enrichment"])];
      }
    } catch (e) {
      console.warn("[trendJob] platform trend fetch non-fatal:", e);
    }
  }
  if (platformSources.length === 0) platformSources = ["ai_enrichment"];

  const { apiKey, model } = await getAiConfig(agencyId, "trend_analysis");
  const anthropic = new Anthropic({ apiKey });
  const verifiedBlock =
    platformVerified.hashtags.length || platformVerified.searchQueries.length
      ? `
VERIFIED PLATFORM DATA (use these as factual anchors; do not contradict):
- Platform-sourced hashtag signals: ${JSON.stringify(platformVerified.hashtags)}
- Search interest (Google Trends / region): ${JSON.stringify(platformVerified.searchQueries)}
`
      : "";
  const prompt = `You are a social media trends analyst. Analyze current trends for:
- Platform: ${platform}
- Industry: ${industry || "general"}
- Target audience: ${targetAudience || "general"}
- Competitors: ${competitors.join(", ") || "none"}
- Goals: ${goals.join(", ") || "engagement"}
${businessDescription ? `- Business: ${businessDescription.slice(0, 500)}` : ""}
${verifiedBlock}

Return ONLY valid JSON (no markdown) with this exact structure:
{
  "trendingHashtags": ["tag1", "tag2", "tag3", "tag4", "tag5"],
  "trendingTopics": ["topic1", "topic2", "topic3"],
  "contentFormatTrends": ["e.g. Reels outperforming static posts", "..."],
  "audienceBehaviorInsights": ["e.g. Peak engagement 7-9pm", "..."],
  "competitorMoves": ["e.g. Competitor X is using more video", "..."],
  "recommendations": ["actionable suggestion 1", "..."],
  "confidence": 85
}`;

  const response = await anthropic.messages.create({
    model,
    max_tokens: 2000,
    messages: [{ role: "user", content: prompt }],
  });
  const text = response.content?.[0]?.type === "text" ? response.content[0].text : "";
  const match = text.match(/\{[\s\S]*\}/);
  if (!match) throw new Error("No JSON in trend response");
  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(match[0]) as Record<string, unknown>;
  } catch {
    throw new Error("Invalid JSON in trend response");
  }
  const mergeUnique = (a: string[], b: string[]) => {
    const out: string[] = [];
    const seen = new Set<string>();
    for (const x of [...a, ...b]) {
      const s = String(x).trim();
      if (!s || seen.has(s)) continue;
      seen.add(s);
      out.push(s);
    }
    return out;
  };
  const aiTags = Array.isArray(parsed.trendingHashtags) ? (parsed.trendingHashtags as string[]) : [];
  const aiTopics = Array.isArray(parsed.trendingTopics) ? (parsed.trendingTopics as string[]) : [];
  const merged: Record<string, unknown> = {
    ...parsed,
    trendingHashtags: mergeUnique(platformVerified.hashtags, aiTags),
    trendingTopics: mergeUnique(platformVerified.searchQueries, aiTopics),
    platformVerified,
    sources: platformSources.length ? platformSources : ["ai_enrichment"],
  };
  const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);

  await prisma.trendReport.create({
    data: {
      clientId,
      agencyId,
      platform,
      industry: industry || null,
      reportType: "full",
      data: merged as object,
      aiAnalysis: null,
      expiresAt,
    },
  });

  const competitorMoves = Array.isArray(merged["competitorMoves"]) ? (merged["competitorMoves"] as string[]) : [];
  if (clientId && competitorMoves.length > 0 && competitors.length > 0) {
    internalFetch(`${getClientsServiceUrl()}/internal/competitor-intelligence`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ clientId, competitorMoves, competitors }),
    }).catch((e) => console.warn("Failed to push competitor intelligence:", e));
  }
}
