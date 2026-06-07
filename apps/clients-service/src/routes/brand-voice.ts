import { svcLog, extendRequestTimeout } from "@sabuji/shared";
import { Router } from "express";
import { prisma } from "../lib/db";
import { canAccessClient, canEditAsAgency } from "../lib/access";
import { runWithAiFallback, AiConfigError } from "../lib/ai";
import { aiRateLimit } from "../middleware/ai-rate-limit";
import { checkCreditsAndDeduct, refundCredits, recordUsage, incrementClientSpent } from "../lib/plan-limits-check";
import { getCreditWeight } from "../lib/credit-weights";
import { invalidateStyleLockPreset } from "../lib/style-lock-compiler";

const router = Router({ mergeParams: true });

/** Strip markdown fences and take the outermost JSON object from model output. */
function extractJsonObjectFromAiText(text: string): string | null {
  let t = text.trim();
  if (t.startsWith("```")) {
    t = t.replace(/^```(?:json)?\s*/i, "").replace(/\s*```\s*$/i, "").trim();
  }
  const jsonMatch = t.match(/\{[\s\S]*\}/);
  return jsonMatch ? jsonMatch[0] : null;
}

function normalizeVoiceDnaShape(raw: Record<string, unknown>): Record<string, unknown> {
  const ws = raw.writingStyle;
  if (ws && typeof ws === "object" && !Array.isArray(ws)) {
    const w = { ...(ws as Record<string, unknown>) };
    for (const k of ["formality", "emotion", "technicality"]) {
      const v = w[k];
      if (typeof v === "string") {
        const digits = v.replace(/[^\d]/g, "");
        const n = digits ? parseInt(digits, 10) : NaN;
        if (!Number.isNaN(n)) {
          w[k] = Math.min(10, Math.max(1, n));
        } else {
          w[k] = 5; // Default midpoint when string contains no digits
        }
      } else if (typeof v === "number") {
        if (!Number.isFinite(v)) {
          delete w[k];
        } else {
          w[k] = Math.min(10, Math.max(1, v));
        }
      }
    }
    raw = { ...raw, writingStyle: w };
  }
  return raw;
}

function voiceDnaPrompt(
  client: { businessName: string; industry: string; businessDescription: string; brandTone: string | null },
  siteInfo: string,
  existingContent: string,
  language?: string,
): string {
  let langInstruction = "";
  if (language && language !== "en") {
    try {
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      const { getLanguageConfig } = require("@sabuji/regional-data");
      const langCfg = getLanguageConfig(language);
      if (langCfg) {
        langInstruction = `\nLANGUAGE CONTEXT: Generate voice DNA adapted for ${langCfg.name} (${langCfg.nativeName}) content. Sample headlines and elevator pitch should be written in ${langCfg.name}. The toneAttributes, contentDos, contentDonts may remain in English for internal reference.\n`;
      }
    } catch { /* regional-data not available */ }
  }

  return `Analyze this brand's content and extract a Brand Voice DNA profile. Return ONLY valid JSON.

BUSINESS: ${client.businessName}
INDUSTRY: ${client.industry}
DESCRIPTION: ${client.businessDescription}
BRAND TONE HINT: ${client.brandTone ?? "not set"}${langInstruction}

WEBSITE CONTENT:
${siteInfo || "No website data available"}

EXISTING SOCIAL CONTENT:
${existingContent || "No existing content"}

Return JSON:
{
  "voiceArchetype": "The Sage" | "The Explorer" | "The Creator" | "The Ruler" | "The Caregiver" | "The Magician" | "The Hero" | "The Outlaw" | "The Lover" | "The Jester" | "The Everyman" | "The Innocent",
  "toneAttributes": ["confident", "warm", "approachable"],
  "vocabulary": { "preferred": ["innovate", "transform"], "avoid": ["cheap", "basic"] },
  "writingStyle": { "sentenceLength": "short" | "medium" | "long", "formality": <integer 1-10>, "emotion": <integer 1-10>, "technicality": <integer 1-10> },
  "contentDos": ["Use active voice", "Lead with benefits"],
  "contentDonts": ["Don't use jargon", "Avoid passive constructions"],
  "sampleHeadlines": ["headline 1", "headline 2", "headline 3"],
  "elevatorPitch": "one paragraph summary of the brand voice"
}`;
}

/** POST /clients/:clientId/brand-voice — auto-extract Brand Voice DNA from existing content */
router.post("/", aiRateLimit("content"), async (req: any, res) => {
  extendRequestTimeout(req, 180_000);
  if (!canEditAsAgency(req.user)) return res.status(403).json({ error: "Only agency editors can generate brand voice" });
  const { clientId } = req.params;
  const allowed = await canAccessClient(req.user, clientId);
  if (!allowed) return res.status(404).json({ error: "Client not found" });

  const client = await prisma.client.findUnique({
    where: { id: clientId },
    include: {
      siteAnalyses: { where: { type: "client" }, take: 3, orderBy: { crawledAt: "desc" } },
      contentCalendar: { take: 10, orderBy: { createdAt: "desc" } },
      socialHandles: true,
    },
  });
  if (!client) return res.status(404).json({ error: "Client not found" });

  const agencyId: string | null = req.user.agencyId ?? null;
  const creditCost = getCreditWeight("brand_voice");
  if (agencyId) {
    const creditCheck = await checkCreditsAndDeduct(agencyId, creditCost);
    if (!creditCheck.allowed) return res.status(402).json({ error: creditCheck.reason ?? "Insufficient credits" });
  }

  const language = req.body?.language ?? (Array.isArray(client.languages) && client.languages.length > 0 ? client.languages[0] : "en");
  const existingContent = (client.contentCalendar ?? []).map((c) => `[${c.platform}] ${c.title}: ${c.caption}`).join("\n").slice(0, 3000);
  const siteInfo = client.siteAnalyses.map((s) => `Title: ${s.title ?? "N/A"}\nMeta: ${s.metaDescription ?? "N/A"}`).join("\n---\n").slice(0, 2000);

  const prompt = voiceDnaPrompt(client, siteInfo, existingContent, language);

  try {
    const response = await runWithAiFallback(req.user.agencyId ?? client.agencyId ?? null, "content", async ({ client: aiClient, model }) =>
      aiClient.messages.create({ model, max_tokens: 2000, messages: [{ role: "user", content: prompt }] })
    );
    const text = response.content?.[0]?.type === "text" ? (response.content[0].text ?? "") : "";
    const jsonStr = extractJsonObjectFromAiText(text);
    if (!jsonStr) {
      if (agencyId) refundCredits(agencyId, creditCost).catch(() => {});
      return res.status(500).json({ error: "Could not parse AI response" });
    }

    let voiceDna: Record<string, unknown>;
    try {
      voiceDna = normalizeVoiceDnaShape(JSON.parse(jsonStr) as Record<string, unknown>);
    } catch {
      if (agencyId) refundCredits(agencyId, creditCost).catch(() => {});
      return res.status(500).json({ error: "AI returned invalid JSON for brand voice. Try again or switch model in API Interface." });
    }

    const pitch =
      typeof voiceDna.elevatorPitch === "string"
        ? voiceDna.elevatorPitch.slice(0, 255)
        : typeof voiceDna.elevatorPitch === "number"
          ? String(voiceDna.elevatorPitch).slice(0, 255)
          : client.brandTone;

    const existingKit = (typeof client.brandKit === "object" && client.brandKit) ? (client.brandKit as Record<string, unknown>) : {};
    const voiceProfiles = (existingKit.voiceProfiles as Record<string, unknown>) ?? {};
    voiceProfiles[language] = voiceDna;

    await prisma.client.update({
      where: { id: clientId },
      data: {
        brandKit: {
          ...existingKit,
          voiceDna,
          voiceProfiles,
        } as any,
        brandTone: pitch ?? client.brandTone,
      },
    });
    await invalidateStyleLockPreset(clientId).catch(() => {});

    if (agencyId) recordUsage(agencyId, "brand_voice");
    incrementClientSpent(clientId, creditCost);
    void import("../lib/send-action-email").then(async ({ notifyStrategyReadyEmails, getAppBase, buildAppLink }) => {
      const appBase = await getAppBase();
      return notifyStrategyReadyEmails({
        clientId,
        businessName: client.businessName ?? "Client",
        type: "Brand Voice DNA",
        creatorUserId: req.user?.sub,
        viewUrl: buildAppLink(appBase, `/dashboard/${clientId}/brand-voice`),
      });
    }).catch(() => {});
    return res.json({ voiceDna, language });
  } catch (e) {
    if (agencyId) await refundCredits(agencyId, creditCost);
    svcLog.error("Brand voice generation error:", e);
    if (e instanceof AiConfigError) {
      return res.status(503).json({ error: "AI not configured. Set CLAUDE_API_KEY or configure AI in API Settings.", code: "AI_NOT_CONFIGURED" });
    }
    const errMsg = e instanceof Error ? e.message : String(e);
    if (errMsg.includes("rate") || errMsg.includes("429")) {
      return res.status(503).json({ error: "AI rate limit reached. Please try again in a moment.", code: "RATE_LIMIT" });
    }
    if (errMsg.includes("invalid") && errMsg.includes("key")) {
      return res.status(503).json({ error: "AI API key is invalid. Check your API configuration.", code: "INVALID_KEY" });
    }
    if (errMsg.includes("timeout") || errMsg.includes("ETIMEDOUT") || errMsg.includes("ECONNREFUSED")) {
      return res.status(503).json({ error: "AI service temporarily unavailable. Please try again.", code: "AI_UNAVAILABLE" });
    }
    return res.status(503).json({ error: "Brand voice generation failed. Please try again or check API configuration.", code: "GENERATION_FAILED" });
  }
});

/** GET /clients/:clientId/brand-voice — retrieve current voice DNA */
router.get("/", async (req: any, res) => {
  const { clientId } = req.params;
  const allowed = await canAccessClient(req.user, clientId);
  if (!allowed) return res.status(404).json({ error: "Client not found" });

  const client = await prisma.client.findUnique({ where: { id: clientId }, select: { brandKit: true, brandTone: true, languages: true } });
  if (!client) return res.status(404).json({ error: "Client not found" });

  const kit = (typeof client.brandKit === "object" && client.brandKit) ? (client.brandKit as Record<string, unknown>) : {};
  const voiceProfiles = (kit.voiceProfiles as Record<string, unknown>) ?? {};
  const requestedLang = typeof req.query.language === "string" ? req.query.language : undefined;

  if (requestedLang && voiceProfiles[requestedLang]) {
    return res.json({ voiceDna: voiceProfiles[requestedLang], language: requestedLang, brandTone: client.brandTone });
  }

  const defaultLang = Array.isArray(client.languages) && client.languages.length > 0 ? client.languages[0] : undefined;
  const fromProfile = defaultLang && voiceProfiles[defaultLang] ? voiceProfiles[defaultLang] : null;
  const effectiveVoice = (kit.voiceDna as Record<string, unknown> | undefined) ?? fromProfile ?? null;

  return res.json({
    voiceDna: effectiveVoice,
    brandTone: client.brandTone,
    availableLanguages: Object.keys(voiceProfiles),
    clientLanguages: client.languages,
  });
});

export { router as brandVoiceRoutes };
