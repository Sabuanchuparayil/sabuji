import Anthropic from "@anthropic-ai/sdk";
import { Worker } from "bullmq";
import { connectionOptions } from "../lib/queue";
import { prisma } from "../lib/db";
import { getAiConfig } from "../lib/ai";
import { internalFetch } from "../lib/internal-fetch";

import { getServiceUrl } from "../lib/env";

function getClientsServiceUrl(): string {
  return getServiceUrl("CLIENTS_SERVICE_URL", "http://localhost:4003");
}

interface TrendJobData {
  clientId: string | null;
  agencyId: string;
  platform: string;
}

export function startTrendWorker() {
  const worker = new Worker<TrendJobData>(
    "trends",
    async (job) => {
      const { clientId, agencyId, platform } = job.data;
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

      const { apiKey, model } = await getAiConfig(agencyId, "trend_analysis");
      const anthropic = new Anthropic({ apiKey });
      const prompt = `You are a social media trends analyst. Analyze current trends for:
- Platform: ${platform}
- Industry: ${industry || "general"}
- Target audience: ${targetAudience || "general"}
- Competitors: ${competitors.join(", ") || "none"}
- Goals: ${goals.join(", ") || "engagement"}
${businessDescription ? `- Business: ${businessDescription.slice(0, 500)}` : ""}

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
      const data = JSON.parse(match[0]) as Record<string, unknown>;
      const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
      // When adapters implement getTrends(), fetch platform API data here and merge into data

      await prisma.trendReport.create({
        data: {
          clientId,
          agencyId,
          platform,
          industry: industry || null,
          reportType: "full",
          data: data as object,
          aiAnalysis: null,
          expiresAt,
        },
      });

      // Push competitor intelligence to clients-service for alert creation
      const competitorMoves = Array.isArray(data.competitorMoves) ? data.competitorMoves as string[] : [];
      if (clientId && competitorMoves.length > 0 && competitors.length > 0) {
        internalFetch(`${getClientsServiceUrl()}/internal/competitor-intelligence`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ clientId, competitorMoves, competitors }),
        }).catch((e) => console.warn("Failed to push competitor intelligence:", e));
      }
    },
    { connection: connectionOptions.connection, concurrency: 2 }
  );
  worker.on("failed", (j, err) => console.error("Trend job failed:", j?.id, err?.message));
  return worker;
}
