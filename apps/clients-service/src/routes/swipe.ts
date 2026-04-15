import { svcLog} from "@sabuji/shared";
import { Router } from "express";
import { prisma } from "../lib/db";
import { canAccessClient, canEditAsAgency, isAgencyUser } from "../lib/access";
import { runWithAiFallback, AiConfigError } from "../lib/ai";
import { internalFetch } from "../lib/internal-fetch";
import { getServiceUrl } from "../lib/env";
import { aiRateLimit } from "../middleware/ai-rate-limit";
import { checkContentLimit, recordUsage, incrementClientSpent } from "../lib/plan-limits-check";

const router = Router({ mergeParams: true });

function generateSessionId(): string {
  return `swipe_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

async function generateVariations(params: {
  agencyId: string | null;
  count: number;
  platform: string;
  contentType: string;
  contentTheme: string;
  businessDescription: string;
  targetAudience: string;
  tone: string;
  goal: string;
  keyMessages?: string[];
  language?: string;
  brandVoiceDna?: Record<string, unknown> | null;
}): Promise<Array<{ caption: string; hashtags: string[]; cta: string; language: string }>> {
  const langCode = params.language || "en";
  const count = Math.min(Math.max(params.count, 2), 20);

  let langPrefix = "";
  try {
    const { buildContentPromptPrefix } = await import("@sabuji/regional-data");
    langPrefix = buildContentPromptPrefix(langCode, params.brandVoiceDna as any);
  } catch { /* proceed without */ }

  let voiceContext = "";
  if (params.brandVoiceDna) {
    const dna = params.brandVoiceDna as Record<string, unknown>;
    if (dna.voiceArchetype) voiceContext += `Brand archetype: ${dna.voiceArchetype}. `;
    if (Array.isArray(dna.toneAttributes)) voiceContext += `Tone: ${(dna.toneAttributes as string[]).join(", ")}. `;
    if (Array.isArray(dna.contentDos)) voiceContext += `DO: ${(dna.contentDos as string[]).slice(0, 3).join("; ")}. `;
    if (Array.isArray(dna.contentDonts)) voiceContext += `DON'T: ${(dna.contentDonts as string[]).slice(0, 3).join("; ")}. `;
  }

  const prompt = `${langPrefix}Generate EXACTLY ${count} UNIQUE content variations for ${params.platform} (${params.contentType}).

Theme: ${params.contentTheme}
Business: ${params.businessDescription}
Audience: ${params.targetAudience}
Tone: ${params.tone}
Goal: ${params.goal}
${params.keyMessages?.length ? `Key messages: ${params.keyMessages.join("; ")}` : ""}
${voiceContext ? `\nBRAND VOICE:\n${voiceContext}` : ""}

Each variation should have a DISTINCTLY different angle, hook, or style while staying on-brand.
Vary the opening hook, CTA, emoji usage, length, and storytelling approach.

Return ONLY a JSON array:
[
  { "caption": "...", "hashtags": ["..."], "cta": "...", "language": "${langCode}" },
  ...
]`;

  return runWithAiFallback(params.agencyId, "content", async ({ client, model }) => {
    const response = await client.messages.create({
      model,
      max_tokens: count * 500,
      messages: [{ role: "user", content: prompt }],
    });

    const text = response.content?.[0]?.type === "text" ? (response.content[0].text ?? "") : "";
    const arrayMatch = text.match(/\[[\s\S]*\]/);
    if (!arrayMatch) throw new Error("No JSON array in AI response");

    const parsed = JSON.parse(arrayMatch[0]) as Array<{ caption: string; hashtags: string[]; cta: string; language?: string }>;
    return parsed.map((v) => ({ ...v, language: v.language || langCode }));
  });
}

/**
 * POST /clients/:clientId/swipe — generate swipe variations
 * Body: { count?, platform?, contentType?, contentTheme?, goal?, language?, contentItemId? }
 * Optional contentItemId seeds image/video (and theme if not overridden) from that calendar row; each variation gets its own draft ContentItem for metrics and publishing.
 */
router.post("/", aiRateLimit("content_batch"), async (req: any, res) => {
  if (!canEditAsAgency(req.user)) return res.status(403).json({ error: "Only agency editors can generate swipe content" });

  const { clientId } = req.params;
  const allowed = await canAccessClient(req.user, clientId);
  if (!allowed) return res.status(404).json({ error: "Client not found" });

  const client = await prisma.client.findFirst({
    where: { id: clientId },
    include: { marketingStrategy: true },
  });
  if (!client) return res.status(404).json({ error: "Client not found" });

  const body = req.body ?? {};
  const count = Math.min(Math.max(Number(body.count) || 10, 2), 20);
  const platform = body.platform ?? "instagram";
  const contentType = body.contentType ?? "post";
  const goal = body.goal ?? "engagement";
  const language = body.language ?? (Array.isArray(client.languages) && client.languages.length > 0 ? client.languages[0] : "en");
  const seedContentItemId = body.contentItemId ?? null;

  let theme = body.contentTheme ??
    (Array.isArray(client.marketingStrategy?.contentThemes) && client.marketingStrategy!.contentThemes.length > 0
      ? client.marketingStrategy!.contentThemes[0]
      : "Brand story");

  let seedItem: Awaited<ReturnType<typeof prisma.contentItem.findFirst>> = null;
  if (seedContentItemId) {
    const row = await prisma.contentItem.findFirst({ where: { id: seedContentItemId, clientId } });
    if (row) {
      seedItem = row;
      if (!body.contentTheme && row.contentTheme) theme = row.contentTheme;
    }
  }

  const brandKit = (typeof client.brandKit === "object" && client.brandKit) ? client.brandKit as Record<string, unknown> : {};
  const voiceDna = (brandKit.voiceDna as Record<string, unknown>) ?? null;

  const agencyId = req.user.agencyId;
  const platformUrl = getServiceUrl("PLATFORM_SERVICE_URL", "http://localhost:4002");

  if (agencyId) {
    const now = new Date();
    const startOfMonth = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
    const contentThisMonth = await prisma.contentItem.count({
      where: { client: { agencyId }, createdAt: { gte: startOfMonth } },
    });
    const limitCheck = await checkContentLimit(agencyId, contentThisMonth + count);
    if (!limitCheck.allowed) return res.status(403).json({ error: limitCheck.reason });

    const checkRes = await internalFetch(`${platformUrl}/internal/credits/check`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ agencyId, required: Math.ceil(count / 5) }),
    });
    const checkData = await checkRes.json();
    if (!checkData.allowed) return res.status(402).json({ error: checkData.reason ?? "Insufficient credits" });
    const deductRes = await internalFetch(`${platformUrl}/internal/credits/deduct`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ agencyId, amount: Math.ceil(count / 5) }),
    });
    if (!deductRes.ok) return res.status(402).json({ error: (await deductRes.json().catch(() => ({}))).error ?? "Insufficient credits" });
  }

  try {
    const variations = await generateVariations({
      agencyId: agencyId ?? null,
      count,
      platform,
      contentType,
      contentTheme: theme,
      businessDescription: client.businessDescription,
      targetAudience: client.targetAudience,
      tone: client.brandTone ?? "professional",
      goal,
      keyMessages: Array.isArray(client.marketingStrategy?.keyMessages) ? client.marketingStrategy!.keyMessages : undefined,
      language,
      brandVoiceDna: voiceDna,
    });

    const sessionId = generateSessionId();

    const saved = await prisma.$transaction(async (tx) => {
      const rows: Awaited<ReturnType<typeof tx.contentVariation.create>>[] = [];
      for (let i = 0; i < variations.length; i++) {
        const v = variations[i];
        const draft = await tx.contentItem.create({
          data: {
            clientId,
            contentType,
            platform,
            title: `${theme} · Swipe ${i + 1}`,
            caption: v.caption,
            contentTheme: theme,
            cta: v.cta ?? null,
            hashtags: v.hashtags ?? [],
            imageUrl: seedItem?.imageUrl ?? null,
            videoUrl: seedItem?.videoUrl ?? null,
            status: "draft",
          },
        });
        const varRow = await tx.contentVariation.create({
          data: {
            clientId,
            contentItemId: draft.id,
            swipeSessionId: sessionId,
            variantIndex: i,
            caption: v.caption,
            cta: v.cta ?? null,
            hashtags: v.hashtags ?? [],
            language: v.language,
            platform,
            contentTheme: theme,
          },
        });
        rows.push(varRow);
      }
      return rows;
    });

    if (agencyId) recordUsage(agencyId, "swipe", saved.length);
    incrementClientSpent(clientId, Math.ceil(saved.length / 5));
    return res.status(201).json({
      sessionId,
      count: saved.length,
      variations: saved,
      message:
        "Each variation has its own draft calendar item (optional seed media copied from contentItemId). Publish drafts to collect per-variant metrics.",
    });
  } catch (e) {
    svcLog.error("Swipe generation error:", e);
    if (agencyId) {
      await internalFetch(`${platformUrl}/internal/credits/refund`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ agencyId, amount: Math.ceil(count / 5) }),
      }).catch(() => {});
    }
    if (e instanceof AiConfigError) {
      return res.status(503).json({ error: "AI not configured. Set CLAUDE_API_KEY or configure AI in API Settings." });
    }
    return res.status(503).json({ error: "Failed to generate content variations" });
  }
});

/** GET /clients/:clientId/swipe — list swipe sessions or variations */
router.get("/", async (req: any, res) => {
  const { clientId } = req.params;
  const allowed = await canAccessClient(req.user, clientId);
  if (!allowed) return res.status(404).json({ error: "Client not found" });

  const sessionId = typeof req.query.sessionId === "string" ? req.query.sessionId : undefined;
  const decision = typeof req.query.decision === "string" ? req.query.decision : undefined;

  if (sessionId) {
    const variations = await prisma.contentVariation.findMany({
      where: { clientId, swipeSessionId: sessionId },
      orderBy: { variantIndex: "asc" },
    });
    return res.json({ sessionId, variations, count: variations.length });
  }

  const where: Record<string, unknown> = { clientId };
  if (decision) where.decision = decision;

  const variations = await prisma.contentVariation.findMany({
    where: where as any,
    orderBy: { createdAt: "desc" },
    take: Math.min(Number(req.query.limit) || 50, 100),
    skip: Math.max(Number(req.query.offset) || 0, 0),
  });

  const sessions = [...new Set(variations.map((v) => v.swipeSessionId))];

  return res.json({ variations, sessions, count: variations.length });
});

/** PATCH /clients/:clientId/swipe/:variationId — update decision (approve/reject/save) */
router.patch("/:variationId", async (req: any, res) => {
  const { clientId, variationId } = req.params;
  const allowed = await canAccessClient(req.user, clientId);
  if (!allowed) return res.status(404).json({ error: "Client not found" });

  const { decision, editedCaption } = req.body ?? {};
  const validDecisions = ["approved", "rejected", "saved", "pending"];
  if (decision && !validDecisions.includes(decision)) {
    return res.status(400).json({ error: `decision must be one of: ${validDecisions.join(", ")}` });
  }

  const data: Record<string, unknown> = {};
  if (decision) {
    data.decision = decision;
    data.decidedAt = new Date();
    data.decidedBy = req.user.sub;
  }
  if (editedCaption !== undefined) {
    data.editedCaption = editedCaption ? String(editedCaption).slice(0, 5000) : null;
  }

  try {
    const updated = await prisma.contentVariation.update({
      where: { id: variationId },
      data: data as any,
    });
    if (editedCaption !== undefined && updated.contentItemId) {
      const cap = (updated.editedCaption || updated.caption).slice(0, 5000);
      await prisma.contentItem.update({
        where: { id: updated.contentItemId },
        data: { caption: cap },
      });
    }
    return res.json(updated);
  } catch {
    return res.status(404).json({ error: "Variation not found" });
  }
});

/**
 * POST /clients/:clientId/swipe/:variationId/promote
 * If the variation already has a draft ContentItem (current swipe flow), update it; otherwise create one (legacy rows).
 */
router.post("/:variationId/promote", async (req: any, res) => {
  if (!canEditAsAgency(req.user)) return res.status(403).json({ error: "Only agency editors can promote content" });

  const { clientId, variationId } = req.params;
  const allowed = await canAccessClient(req.user, clientId);
  if (!allowed) return res.status(404).json({ error: "Client not found" });

  const variation = await prisma.contentVariation.findUnique({ where: { id: variationId } });
  if (!variation || variation.clientId !== clientId) {
    return res.status(404).json({ error: "Variation not found" });
  }

  if (variation.decision !== "approved" && variation.decision !== "saved") {
    return res.status(400).json({ error: "Only approved or saved variations can be promoted to content" });
  }

  const body = req.body ?? {};
  const caption = variation.editedCaption || variation.caption;
  const scheduledFor = body.scheduledFor ? new Date(body.scheduledFor) : null;

  if (variation.contentItemId) {
    const item = await prisma.contentItem.update({
      where: { id: variation.contentItemId },
      data: {
        title: variation.contentTheme,
        caption,
        contentTheme: variation.contentTheme,
        cta: variation.cta ?? undefined,
        hashtags: variation.hashtags ?? [],
        ...(scheduledFor !== null ? { scheduledFor } : {}),
      },
    });
    return res.status(200).json(item);
  }

  const item = await prisma.contentItem.create({
    data: {
      clientId,
      contentType: "post",
      platform: variation.platform,
      title: variation.contentTheme,
      caption,
      contentTheme: variation.contentTheme,
      cta: variation.cta,
      hashtags: variation.hashtags,
      scheduledFor,
    },
  });

  await prisma.contentVariation.update({
    where: { id: variationId },
    data: { contentItemId: item.id },
  });

  return res.status(201).json(item);
});

export { router as swipeRoutes };
