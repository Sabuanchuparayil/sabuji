import { svcLog} from "@sabuji/shared";
import { Router, type Response } from "express";
import { prisma } from "../lib/db";
import { canAccessClient, canEditAsAgency } from "../lib/access";
import { runWithAiFallback, AiConfigError } from "../lib/ai";
import { aiRateLimit } from "../middleware/ai-rate-limit";
import { checkCreditsAndDeduct, refundCredits } from "../lib/plan-limits-check";
import { getCreditWeight } from "../lib/credit-weights";
import { buildContentPromptPrefix, normalizeLanguageCode } from "@sabuji/regional-data";

const router = Router({ mergeParams: true });

async function ensureWrite(req: any, res: any, next: () => void) {
  if (!canEditAsAgency(req.user)) return res.status(403).json({ error: "Editors only" });
  const allowed = await canAccessClient(req.user, req.params.clientId);
  if (!allowed) return res.status(404).json({ error: "Client not found" });
  next();
}

const OBJECTIVES = ["traffic", "conversions", "awareness", "engagement", "lead_generation", "app_installs"];
const PLATFORMS = ["facebook", "instagram", "linkedin", "tiktok", "x", "youtube"];

router.post("/generate", ensureWrite, aiRateLimit("content"), async (req: any, res: Response) => {
  const { clientId } = req.params;
  const b = req.body ?? {};

  const platform = PLATFORMS.includes(b.platform) ? b.platform : "facebook";
  const objective = OBJECTIVES.includes(b.objective) ? b.objective : "traffic";
  const productOrService = typeof b.productOrService === "string" ? b.productOrService.trim() : "";
  const targetAudience = typeof b.targetAudience === "string" ? b.targetAudience.trim() : "";
  const tone = typeof b.tone === "string" ? b.tone.trim() : "professional";
  const variations = Math.min(5, Math.max(1, parseInt(b.variations) || 3));
  const cta = typeof b.cta === "string" ? b.cta.trim() : "";
  const constraints = typeof b.constraints === "string" ? b.constraints.trim() : "";

  const client = await prisma.client.findUnique({
    where: { id: clientId },
    select: {
      businessName: true,
      businessDescription: true,
      industry: true,
      targetAudience: true,
      brandTone: true,
      languages: true,
    },
  });
  if (!client) return res.status(404).json({ error: "Client not found" });

  const langCode = normalizeLanguageCode(
    typeof b.language === "string" ? b.language : client.languages?.[0] ?? "en",
  );
  const langPrefix = buildContentPromptPrefix(langCode);

  const agencyId: string | null = req.user?.agencyId ?? null;
  const creditCost = getCreditWeight("content");
  if (agencyId) {
    const creditCheck = await checkCreditsAndDeduct(agencyId, creditCost);
    if (!creditCheck.allowed) return res.status(402).json({ error: creditCheck.reason ?? "Insufficient credits" });
  }

  const prompt = `${langPrefix ? `${langPrefix}\n\n` : ""}You are an expert paid advertising copywriter who specializes in high-CTR ad copy.

BRAND: ${client.businessName}
INDUSTRY: ${client.industry}
DESCRIPTION: ${client.businessDescription}
${productOrService ? `PRODUCT/SERVICE: ${productOrService}` : ""}
TARGET AUDIENCE: ${targetAudience || client.targetAudience}
PLATFORM: ${platform}
AD OBJECTIVE: ${objective.replace(/_/g, " ")}
TONE: ${tone || client.brandTone || "professional"}
OUTPUT LANGUAGE: ${langCode}
${cta ? `PREFERRED CTA: ${cta}` : ""}
${constraints ? `CONSTRAINTS: ${constraints}` : ""}

Platform-specific rules:
- Facebook/Instagram: Primary text ~125 chars, headline ~40 chars, description ~30 chars
- LinkedIn: Text ~150 chars, headline ~50 chars
- TikTok: Short, punchy, gen-z friendly
- X: Under 280 chars total
- YouTube: Title ~70 chars, description ~100 chars

Generate ${variations} high-CTR ad copy variations. Each must have a different angle (e.g. pain point, benefit, social proof, urgency, curiosity).

Return ONLY valid JSON:
{
  "variations": [
    {
      "angle": "pain_point|benefit|social_proof|urgency|curiosity|emotional|comparison",
      "headline": "...",
      "primaryText": "...",
      "description": "...",
      "cta": "...",
      "estimatedCtrImpact": "high|medium|low",
      "reasoning": "Why this angle works for the target audience"
    }
  ]
}`;

  try {
    const result = await runWithAiFallback(req.user.agencyId, "content", async (ctx) => {
      const response = await ctx.client.messages.create({
        model: ctx.model,
        max_tokens: 3000,
        messages: [{ role: "user", content: prompt }],
      });
      const text = (response.content ?? [])
        .filter((b: any) => b.type === "text")
        .map((b: any) => b.text)
        .join("");
      const jsonMatch = text.match(/\{[\s\S]*\}/);
      if (!jsonMatch) throw new Error("No JSON in response");
      return JSON.parse(jsonMatch[0]);
    });

    return res.json(result);
  } catch (e) {
    if (agencyId) await refundCredits(agencyId, creditCost).catch(() => {});
    if (e instanceof AiConfigError) {
      return res.status(503).json({ error: "AI not configured", code: "AI_NOT_CONFIGURED" });
    }
    svcLog.error("[ad-copy] error:", e instanceof Error ? e.message : e);
    return res.status(500).json({ error: "Failed to generate ad copy" });
  }
});

router.post("/improve", ensureWrite, aiRateLimit("content"), async (req: any, res: Response) => {
  const b = req.body ?? {};
  const existingCopy = typeof b.existingCopy === "string" ? b.existingCopy.trim() : "";
  const platform = typeof b.platform === "string" ? b.platform : "facebook";
  const feedback = typeof b.feedback === "string" ? b.feedback.trim() : "";

  if (!existingCopy) return res.status(400).json({ error: "existingCopy is required" });

  const agencyId: string | null = req.user?.agencyId ?? null;
  const creditCost = getCreditWeight("content");
  if (agencyId) {
    const creditCheck = await checkCreditsAndDeduct(agencyId, creditCost);
    if (!creditCheck.allowed) return res.status(402).json({ error: creditCheck.reason ?? "Insufficient credits" });
  }

  const prompt = `You are a paid advertising optimization expert. Improve this ad copy for higher CTR.

EXISTING AD COPY:
${existingCopy}

PLATFORM: ${platform}
${feedback ? `USER FEEDBACK: ${feedback}` : ""}

Provide 3 improved versions with specific changes explained.

Return ONLY valid JSON:
{
  "improvements": [
    {
      "version": "...",
      "changes": ["change 1", "change 2"],
      "expectedImpact": "Description of expected impact on CTR"
    }
  ],
  "generalTips": ["tip 1", "tip 2"]
}`;

  try {
    const result = await runWithAiFallback(req.user.agencyId, "content", async (ctx) => {
      const response = await ctx.client.messages.create({
        model: ctx.model,
        max_tokens: 2000,
        messages: [{ role: "user", content: prompt }],
      });
      const text = (response.content ?? [])
        .filter((b: any) => b.type === "text")
        .map((b: any) => b.text)
        .join("");
      const jsonMatch = text.match(/\{[\s\S]*\}/);
      if (!jsonMatch) throw new Error("No JSON in response");
      return JSON.parse(jsonMatch[0]);
    });
    return res.json(result);
  } catch (e) {
    if (agencyId) await refundCredits(agencyId, creditCost).catch(() => {});
    if (e instanceof AiConfigError) {
      return res.status(503).json({ error: "AI not configured", code: "AI_NOT_CONFIGURED" });
    }
    return res.status(500).json({ error: "Failed to improve ad copy" });
  }
});

export { router as adCopyRoutes };
