import { Router } from "express";
import { createAiClient } from "../lib/ai-client";
import { prisma } from "../lib/db";
import { canAccessClient, canEditAsAgency } from "../lib/access";
import { getAiConfig } from "../lib/ai";
import { aiRateLimit } from "../middleware/ai-rate-limit";

const router = Router({ mergeParams: true });

function voiceDnaPrompt(
  client: { businessName: string; industry: string; businessDescription: string; brandTone: string | null },
  siteInfo: string,
  existingContent: string,
  language?: string,
): string {
  let langInstruction = "";
  if (language && language !== "en") {
    try {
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
  "writingStyle": { "sentenceLength": "short" | "medium" | "long", "formality": 1-10, "emotion": 1-10, "technicality": 1-10 },
  "contentDos": ["Use active voice", "Lead with benefits"],
  "contentDonts": ["Don't use jargon", "Avoid passive constructions"],
  "sampleHeadlines": ["headline 1", "headline 2", "headline 3"],
  "elevatorPitch": "one paragraph summary of the brand voice"
}`;
}

/** POST /clients/:clientId/brand-voice — auto-extract Brand Voice DNA from existing content */
router.post("/", aiRateLimit("content"), async (req: any, res) => {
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

  let apiKey: string;
  let model: string;
  let provider: string | undefined;
  try {
    const config = await getAiConfig(req.user.agencyId ?? null, "content");
    apiKey = config.apiKey;
    model = config.model;
    provider = config.provider;
  } catch {
    return res.status(503).json({ error: "AI not configured." });
  }

  const language = req.body?.language ?? (Array.isArray(client.languages) && client.languages.length > 0 ? client.languages[0] : "en");
  const existingContent = (client.contentCalendar ?? []).map((c) => `[${c.platform}] ${c.title}: ${c.caption}`).join("\n").slice(0, 3000);
  const siteInfo = client.siteAnalyses.map((s) => `Title: ${s.title ?? "N/A"}\nMeta: ${s.metaDescription ?? "N/A"}`).join("\n---\n").slice(0, 2000);

  const prompt = voiceDnaPrompt(client, siteInfo, existingContent, language);

  const anthropic = createAiClient(apiKey, provider);
  try {
    const response = await anthropic.messages.create({ model, max_tokens: 2000, messages: [{ role: "user", content: prompt }] });
    const text = response.content?.[0]?.type === "text" ? (response.content[0].text ?? "") : "";
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) return res.status(500).json({ error: "Could not parse AI response" });

    const voiceDna = JSON.parse(jsonMatch[0]);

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
        brandTone: voiceDna.elevatorPitch?.slice(0, 255) ?? client.brandTone,
      },
    });

    return res.json({ voiceDna, language });
  } catch (e) {
    console.error("Brand voice generation error:", e);
    return res.status(503).json({ error: "Brand voice generation failed." });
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

  return res.json({
    voiceDna: kit.voiceDna ?? null,
    brandTone: client.brandTone,
    availableLanguages: Object.keys(voiceProfiles),
    clientLanguages: client.languages,
  });
});

export { router as brandVoiceRoutes };
