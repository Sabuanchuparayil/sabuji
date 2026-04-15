import { svcLog} from "@sabuji/shared";
import { Router } from "express";
import { prisma } from "../lib/db";
import { canAccessClient } from "../lib/access";
import { runWithAiFallback, AiConfigError } from "../lib/ai";
import { aiRateLimit } from "../middleware/ai-rate-limit";
import { checkCreditsAndDeduct, refundCredits, recordUsage, incrementClientSpent } from "../lib/plan-limits-check";
import { getCreditWeight } from "../lib/credit-weights";

const router = Router({ mergeParams: true });

interface VoiceCheckResult {
  score: number;
  verdict: "on_brand" | "mostly_on_brand" | "off_brand";
  issues: Array<{ area: string; detail: string; suggestion: string }>;
  highlights: string[];
  rewriteSuggestion?: string;
}

/**
 * POST /clients/:clientId/voice-check
 * Body: { text: string, platform?: string, language?: string }
 * Returns a brand voice alignment score (0-100) with detailed feedback.
 */
router.post("/", aiRateLimit("content"), async (req: any, res) => {
  const { clientId } = req.params;
  const allowed = await canAccessClient(req.user, clientId);
  if (!allowed) return res.status(404).json({ error: "Client not found" });

  const { text, platform, language } = req.body ?? {};
  if (!text || typeof text !== "string" || text.trim().length < 5) {
    return res.status(400).json({ error: "text is required (minimum 5 characters)" });
  }

  const client = await prisma.client.findUnique({
    where: { id: clientId },
    select: { brandKit: true, brandTone: true, businessName: true, industry: true },
  });
  if (!client) return res.status(404).json({ error: "Client not found" });

  const kit = (typeof client.brandKit === "object" && client.brandKit) ? client.brandKit as Record<string, unknown> : {};
  const voiceDna = kit.voiceDna as Record<string, unknown> | undefined;

  if (!voiceDna) {
    return res.status(400).json({
      error: "Brand voice DNA has not been generated yet. Run POST /clients/:clientId/brand-voice first.",
    });
  }

  const agencyId: string | null = req.user.agencyId ?? null;
  const creditCost = getCreditWeight("voice_check");
  if (agencyId) {
    const creditCheck = await checkCreditsAndDeduct(agencyId, creditCost);
    if (!creditCheck.allowed) return res.status(402).json({ error: creditCheck.reason ?? "Insufficient credits" });
  }

  const voiceContext = buildVoiceContext(voiceDna);

  const prompt = `You are a Brand Voice Guardian for "${client.businessName}" (${client.industry}).

BRAND VOICE DNA:
${voiceContext}

CONTENT TO CHECK:
"""
${text.slice(0, 3000)}
"""
${platform ? `Platform: ${platform}` : ""}
${language ? `Language: ${language}` : ""}

Analyze this content against the brand voice DNA. Return ONLY valid JSON:
{
  "score": <0-100 integer, where 100 = perfect brand alignment>,
  "verdict": "on_brand" | "mostly_on_brand" | "off_brand",
  "issues": [
    { "area": "<tone|vocabulary|style|dos_donts>", "detail": "<what's wrong>", "suggestion": "<how to fix>" }
  ],
  "highlights": ["<what the content does well>"],
  "rewriteSuggestion": "<optional: a rewritten version that better aligns with brand voice>"
}

Scoring guide:
- 90-100: Perfect brand alignment
- 70-89: Mostly on brand with minor adjustments needed
- 50-69: Recognizable but needs significant tone/style work
- 0-49: Off brand — doesn't reflect the brand voice`;

  try {
    const response = await runWithAiFallback(req.user.agencyId ?? null, "content", async ({ client, model }) =>
      client.messages.create({
        model,
        max_tokens: 2000,
        messages: [{ role: "user", content: prompt }],
      })
    );

    const responseText = response.content?.[0]?.type === "text" ? (response.content[0].text ?? "") : "";
    const jsonMatch = responseText.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      if (agencyId) refundCredits(agencyId, creditCost).catch(() => {});
      return res.status(500).json({ error: "Could not parse AI response" });
    }

    const result = JSON.parse(jsonMatch[0]) as VoiceCheckResult;

    result.score = Math.min(100, Math.max(0, Math.round(result.score)));
    if (!result.verdict) {
      if (result.score >= 70) result.verdict = "on_brand";
      else if (result.score >= 50) result.verdict = "mostly_on_brand";
      else result.verdict = "off_brand";
    }

    if (agencyId) recordUsage(agencyId, "voice_check");
    incrementClientSpent(clientId, creditCost);
    return res.json(result);
  } catch (e) {
    if (agencyId) await refundCredits(agencyId, creditCost);
    svcLog.error("Voice check error:", e);
    if (e instanceof AiConfigError) {
      return res.status(503).json({ error: "AI not configured. Set CLAUDE_API_KEY or configure AI in API Settings." });
    }
    return res.status(503).json({ error: "Voice check failed." });
  }
});

/**
 * POST /clients/:clientId/voice-check/batch
 * Body: { items: [{ id: string, text: string }], platform?, language? }
 * Scores multiple texts at once (max 10).
 */
router.post("/batch", aiRateLimit("content_batch"), async (req: any, res) => {
  const { clientId } = req.params;
  const allowed = await canAccessClient(req.user, clientId);
  if (!allowed) return res.status(404).json({ error: "Client not found" });

  const { items, platform, language } = req.body ?? {};
  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: "items array is required" });
  }

  const client = await prisma.client.findUnique({
    where: { id: clientId },
    select: { brandKit: true, brandTone: true, businessName: true, industry: true },
  });
  if (!client) return res.status(404).json({ error: "Client not found" });

  const kit = (typeof client.brandKit === "object" && client.brandKit) ? client.brandKit as Record<string, unknown> : {};
  const voiceDna = kit.voiceDna as Record<string, unknown> | undefined;
  if (!voiceDna) {
    return res.status(400).json({ error: "Brand voice DNA not generated yet." });
  }

  const voiceContext = buildVoiceContext(voiceDna);
  const batch = items.slice(0, 10) as Array<{ id: string; text: string }>;

  const textsBlock = batch.map((item, i) => `[${i}] ID="${item.id}":\n${String(item.text).slice(0, 1000)}`).join("\n---\n");

  const prompt = `You are a Brand Voice Guardian for "${client.businessName}" (${client.industry}).

BRAND VOICE DNA:
${voiceContext}

Score each content piece below against the brand voice DNA.
${platform ? `Platform: ${platform}` : ""}
${language ? `Language: ${language}` : ""}

CONTENT ITEMS:
${textsBlock}

Return ONLY a JSON array with one object per item:
[
  { "id": "<item id>", "score": <0-100>, "verdict": "on_brand"|"mostly_on_brand"|"off_brand", "topIssue": "<one-line summary or null>" },
  ...
]`;

  try {
    const response = await runWithAiFallback(req.user.agencyId ?? null, "content", async ({ client, model }) =>
      client.messages.create({
        model,
        max_tokens: 2000,
        messages: [{ role: "user", content: prompt }],
      })
    );

    const responseText = response.content?.[0]?.type === "text" ? (response.content[0].text ?? "") : "";
    const arrayMatch = responseText.match(/\[[\s\S]*\]/);
    if (!arrayMatch) return res.status(500).json({ error: "Could not parse AI response" });

    const results = JSON.parse(arrayMatch[0]) as Array<{ id: string; score: number; verdict: string; topIssue: string | null }>;
    return res.json({ results, count: results.length });
  } catch (e) {
    svcLog.error("Batch voice check error:", e);
    if (e instanceof AiConfigError) {
      return res.status(503).json({ error: "AI not configured. Set CLAUDE_API_KEY or configure AI in API Settings." });
    }
    return res.status(503).json({ error: "Batch voice check failed." });
  }
});

function buildVoiceContext(voiceDna: Record<string, unknown>): string {
  const parts: string[] = [];
  if (voiceDna.voiceArchetype) parts.push(`Archetype: ${voiceDna.voiceArchetype}`);
  if (Array.isArray(voiceDna.toneAttributes)) parts.push(`Tone: ${(voiceDna.toneAttributes as string[]).join(", ")}`);
  if (voiceDna.vocabulary && typeof voiceDna.vocabulary === "object") {
    const vocab = voiceDna.vocabulary as { preferred?: string[]; avoid?: string[] };
    if (vocab.preferred?.length) parts.push(`Preferred words: ${vocab.preferred.join(", ")}`);
    if (vocab.avoid?.length) parts.push(`Words to avoid: ${vocab.avoid.join(", ")}`);
  }
  if (voiceDna.writingStyle && typeof voiceDna.writingStyle === "object") {
    const ws = voiceDna.writingStyle as Record<string, unknown>;
    parts.push(`Writing style: sentences=${ws.sentenceLength}, formality=${ws.formality}/10, emotion=${ws.emotion}/10, technicality=${ws.technicality}/10`);
  }
  if (Array.isArray(voiceDna.contentDos)) parts.push(`DO: ${(voiceDna.contentDos as string[]).join("; ")}`);
  if (Array.isArray(voiceDna.contentDonts)) parts.push(`DON'T: ${(voiceDna.contentDonts as string[]).join("; ")}`);
  if (voiceDna.elevatorPitch) parts.push(`Voice summary: ${voiceDna.elevatorPitch}`);
  return parts.join("\n");
}

export { router as voiceCheckRoutes };
