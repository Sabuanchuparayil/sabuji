import { Router } from "express";
import { createAiClient } from "../lib/ai-client";
import type { Prisma } from "../generated/clients-client/client";
import { prisma } from "../lib/db";
import { canAccessClient, canEditAsAgency } from "../lib/access";
import { getAiConfig } from "../lib/ai";
import { aiRateLimit } from "../middleware/ai-rate-limit";

const router = Router({ mergeParams: true });

/** POST /clients/:clientId/discovery/follow-ups — agency editors only */
router.post("/follow-ups", aiRateLimit("discovery_followups"), async (req: any, res) => {
  if (!canEditAsAgency(req.user)) return res.status(403).json({ error: "Discovery is restricted to agency editors" });
  try {
    const allowed = await canAccessClient(req.user, req.params.clientId);
    if (!allowed) return res.status(404).json({ error: "Client not found" });
    const { lastKey, lastValue, businessProfile } = req.body ?? {};
    if (!lastKey || lastValue === undefined) return res.status(400).json({ error: "lastKey and lastValue required" });
    let apiKey: string;
    let model: string;
    let provider: string | undefined;
    try {
      const config = await getAiConfig(req.user?.agencyId ?? null, "discovery");
      apiKey = config.apiKey;
      model = config.model;
      provider = config.provider;
    } catch (configErr) {
      console.error("AI config for discovery:", configErr);
      return res.status(503).json({ error: "AI not configured. Set CLAUDE_API_KEY or configure AI in API Settings.", questions: [] });
    }
    const anthropic = createAiClient(apiKey, provider);
    const profile = typeof businessProfile === "object" ? businessProfile : {};
    const response = await anthropic.messages.create({
      model,
      max_tokens: 300,
      messages: [{
        role: "user",
        content: `You are a marketing strategist conducting discovery. The user just answered the question "${lastKey}" with: "${String(lastValue)}". Business context: ${JSON.stringify(profile)}. Return ONLY a JSON object with one key "questions" (array of 0-2 short follow-up questions to dig deeper, or empty if no follow-up is needed). Example: {"questions":["What's your main differentiator?"]}`,
      }],
    });
    const text = response.content?.[0]?.type === "text" ? (response.content[0] as { text: string }).text : "";
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    const questions: string[] = jsonMatch ? (JSON.parse(jsonMatch[0]) as { questions?: string[] }).questions ?? [] : [];
    return res.json({ questions: Array.isArray(questions) ? questions.slice(0, 2) : [] });
  } catch (e) {
    console.error("Follow-ups error:", e);
    return res.status(200).json({
      questions: [],
      error: process.env.NODE_ENV === "production" ? "Follow-up suggestions unavailable." : (e instanceof Error ? e.message : "AI request failed"),
    });
  }
});

/** POST /clients/:clientId/discovery — agency editors only */
router.post("/", async (req: any, res) => {
  if (!canEditAsAgency(req.user)) return res.status(403).json({ error: "Discovery is restricted to agency editors" });
  try {
    const allowed = await canAccessClient(req.user, req.params.clientId);
    if (!allowed) return res.status(404).json({ error: "Client not found" });
    const client = await prisma.client.findFirst({ where: { id: req.params.clientId } });
    if (!client) return res.status(404).json({ error: "Client not found" });
    const discoveryData = req.body ?? {};
    const platforms = discoveryData.platforms ?? client.preferredPlatforms ?? [];
    const painPointsArr = discoveryData.painPoints ?? client.painPoints ?? [];
    const discoveryExtras = discoveryData.discoveryExtras ?? (client as { discoveryExtras?: unknown }).discoveryExtras;
    const targetGeographies = discoveryData.targetGeographies ?? (client as { targetGeographies?: string[] }).targetGeographies ?? [];
    const languages = discoveryData.languages ?? (client as { languages?: string[] }).languages ?? [];
    const updateData: Record<string, unknown> = {
        businessName: discoveryData.businessName ?? client.businessName,
        businessDescription: discoveryData.businessDescription ?? client.businessDescription,
        industry: discoveryData.industry ?? client.industry,
        targetAudience: discoveryData.targetAudience ?? client.targetAudience,
        competitorWebsites: discoveryData.competitors ?? client.competitorWebsites,
        marketingGoals: discoveryData.goals ?? client.marketingGoals,
        budget: (discoveryData.budget ? { monthly: discoveryData.budget } : client.budget) as Prisma.InputJsonValue,
        preferredPlatforms: Array.isArray(platforms) ? platforms : [],
        brandTone: discoveryData.tone ?? client.brandTone ?? undefined,
        painPoints: Array.isArray(painPointsArr) ? painPointsArr : [],
        discoveryExtras: discoveryExtras as Prisma.InputJsonValue | undefined,
        businessLocation: discoveryData.businessLocation ?? (client as { businessLocation?: string }).businessLocation ?? undefined,
        serviceArea: discoveryData.serviceArea ?? (client as { serviceArea?: string }).serviceArea ?? undefined,
        targetGeographies: Array.isArray(targetGeographies) ? targetGeographies : [],
        languages: Array.isArray(languages) ? languages : [],
        currency: discoveryData.currency ?? (client as { currency?: string }).currency ?? 'USD',
        timezone: discoveryData.timezone ?? (client as { timezone?: string }).timezone ?? 'UTC',
    };
    const updated = await prisma.client.update({
      where: { id: req.params.clientId },
      data: updateData as any,
    });
    return res.json(updated);
  } catch (e) {
    console.error("Discovery error:", e);
    return res.status(500).json({ error: "Failed to save discovery data" });
  }
});

export { router as discoveryRoutes };
