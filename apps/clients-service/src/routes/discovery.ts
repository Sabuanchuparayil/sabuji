import { svcLog} from "@sabuji/shared";
import { Router } from "express";
import { normalizeLanguageList } from "@sabuji/regional-data";
import type { Prisma } from "../generated/clients-client/client";
import { prisma } from "../lib/db";
import { canAccessClient, canEditAsAgency } from "../lib/access";
import { runWithAiFallback, AiConfigError } from "../lib/ai";
import { aiRateLimit } from "../middleware/ai-rate-limit";
import { checkCreditsAndDeduct, refundCredits, recordUsage, incrementClientSpent } from "../lib/plan-limits-check";
import { getCreditWeight } from "../lib/credit-weights";

const router = Router({ mergeParams: true });

/** POST /clients/:clientId/discovery/follow-ups — agency editors only */
router.post("/follow-ups", aiRateLimit("discovery_followups"), async (req: any, res) => {
  if (!canEditAsAgency(req.user)) return res.status(403).json({ error: "Discovery is restricted to agency editors" });
  const agencyId: string | null = req.user?.agencyId ?? null;
  const creditCost = getCreditWeight("discovery_followups");
  const { lastKey, lastValue, businessProfile } = req.body ?? {};
  if (!lastKey || lastValue === undefined) {
    return res.status(400).json({ error: "lastKey and lastValue required" });
  }
  try {
    const allowed = await canAccessClient(req.user, req.params.clientId);
    if (!allowed) return res.status(404).json({ error: "Client not found" });

    if (agencyId) {
      const creditCheck = await checkCreditsAndDeduct(agencyId, creditCost);
      if (!creditCheck.allowed) return res.status(402).json({ error: creditCheck.reason ?? "Insufficient credits" });
    }
    const profile = typeof businessProfile === "object" ? businessProfile : {};
    const capturedKeys = Object.keys(profile as object).join(", ");
    const industryHint = (profile as { industry?: string }).industry ?? "industry";
    const response = await runWithAiFallback(req.user?.agencyId ?? null, "discovery", async ({ client, model }) =>
      client.messages.create({
        model,
        max_tokens: 400,
        system: `You are an expert marketing strategist specialising in digital growth for businesses in GCC and South Asia. Generate short, high-value follow-up discovery questions based on what the user just answered. Focus on clarifying ambiguity, uncovering niches, or identifying competitive differentiation relevant to their ${industryHint}. Return ONLY valid JSON: {"questions": string[]} with 0–2 questions. Never repeat info already captured: ${capturedKeys || "(none yet)"}.`,
        messages: [{
          role: "user",
          content: `The user answered "${lastKey}": "${String(lastValue)}".\nFull context: ${JSON.stringify(profile)}`,
        }],
      })
    );
    const text = response.content?.[0]?.type === "text" ? (response.content[0] as { text: string }).text : "";
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    const questions: string[] = jsonMatch ? (JSON.parse(jsonMatch[0]) as { questions?: string[] }).questions ?? [] : [];
    if (agencyId) recordUsage(agencyId, "discovery_followups");
    incrementClientSpent(req.params.clientId, creditCost);
    return res.json({ questions: Array.isArray(questions) ? questions.slice(0, 2) : [] });
  } catch (e) {
    if (agencyId) refundCredits(agencyId, creditCost).catch(() => {});
    svcLog.error("Follow-ups error:", e);
    if (e instanceof AiConfigError) {
      return res.status(503).json({
        error: "AI not configured. Set CLAUDE_API_KEY or configure AI in API Settings.",
        questions: [],
      });
    }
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
        languages: normalizeLanguageList(Array.isArray(languages) ? languages.map(String) : []),
        currency: discoveryData.currency ?? (client as { currency?: string }).currency ?? 'USD',
        timezone: discoveryData.timezone ?? (client as { timezone?: string }).timezone ?? 'UTC',
    };
    if (discoveryData.clientNotes !== undefined) {
      const notes = typeof discoveryData.clientNotes === "string" ? discoveryData.clientNotes.trim() : null;
      updateData.clientNotes = notes && notes.length > 0 ? notes.slice(0, 10000) : null;
    }
    const updated = await prisma.client.update({
      where: { id: req.params.clientId },
      data: updateData as any,
    });
    return res.json(updated);
  } catch (e) {
    svcLog.error("Discovery error:", e);
    return res.status(500).json({ error: "Failed to save discovery data" });
  }
});

export { router as discoveryRoutes };
