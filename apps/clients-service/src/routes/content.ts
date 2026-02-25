import { Router } from "express";
import Anthropic from "@anthropic-ai/sdk";
import { prisma } from "../lib/db";
import { canAccessClient, isAgencyUser, canEditAsAgency } from "../lib/access";
import { getAiConfig } from "../lib/ai";
import { internalFetch } from "../lib/internal-fetch";
import { getServiceUrl } from "../lib/env";
import { aiRateLimit } from "../middleware/ai-rate-limit";
import { checkContentLimit } from "../lib/plan-limits-check";

const router = Router({ mergeParams: true });

async function generateContent(params: {
  agencyId: string | null;
  platform: string;
  contentType: string;
  contentTheme: string;
  businessDescription: string;
  targetAudience: string;
  tone: string;
  goal: string;
  keyMessages?: string[];
}): Promise<{ caption: string; hashtags: string[]; cta: string }> {
  const { apiKey, model } = await getAiConfig(params.agencyId, "content");
  const anthropic = new Anthropic({ apiKey });
  const prompt = `Create ${params.contentType} for ${params.platform}. Theme: ${params.contentTheme}. Business: ${params.businessDescription}. Audience: ${params.targetAudience}. Tone: ${params.tone}. Goal: ${params.goal}. Return ONLY JSON: { "caption": "...", "hashtags": ["a","b"], "cta": "..." }`;
  const response = await anthropic.messages.create({
    model,
    max_tokens: 1500,
    messages: [{ role: "user", content: prompt }],
  });
  const text = response.content?.[0]?.type === "text" ? response.content[0].text : "";
  const m = text.match(/\{[\s\S]*\}/);
  if (!m) throw new Error("No JSON in response");
  return JSON.parse(m[0]);
}

/** GET /clients/:clientId/content — agency sees all; stakeholder sees only shared items */
router.get("/", async (req: any, res) => {
  const allowed = await canAccessClient(req.user, req.params.clientId);
  if (!allowed) return res.status(404).json({ error: "Client not found" });
  const clientId = req.params.clientId;
  if (!isAgencyUser(req.user)) {
    const shared = await prisma.clientShare.findMany({
      where: { clientId, resourceType: "content" },
      select: { resourceId: true },
    });
    const ids = shared.map((s) => s.resourceId);
    const items = ids.length === 0 ? [] : await prisma.contentItem.findMany({
      where: { clientId, id: { in: ids } },
      orderBy: { createdAt: "desc" },
    });
    return res.json(items);
  }
  const page = Math.max(1, parseInt(req.query.page as string) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(req.query.limit as string) || 50));
  const skip = (page - 1) * limit;
  const [items, total] = await Promise.all([
    prisma.contentItem.findMany({
      where: { clientId },
      orderBy: { createdAt: "desc" },
      take: limit,
      skip,
    }),
    prisma.contentItem.count({ where: { clientId } }),
  ]);
  return res.json({ items, total, page, limit });
});

/** POST /clients/:clientId/content — agency only */
router.post("/", aiRateLimit("content"), async (req: any, res) => {
  if (!canEditAsAgency(req.user)) return res.status(403).json({ error: "Only agency editors can create content" });
  try {
    const { clientId } = req.params;
    const allowed = await canAccessClient(req.user, clientId);
    if (!allowed) return res.status(404).json({ error: "Client not found" });
    const client = await prisma.client.findFirst({
      where: { id: clientId },
      include: { marketingStrategy: true },
    });
    if (!client) return res.status(404).json({ error: "Client not found" });

    const agencyId = req.user.agencyId;
    const url = getServiceUrl("PLATFORM_SERVICE_URL", "http://localhost:4002");
    if (agencyId) {
      const now = new Date();
      const startOfMonth = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
      const contentThisMonth = await prisma.contentItem.count({
        where: { client: { agencyId }, createdAt: { gte: startOfMonth } },
      });
      const limitCheck = await checkContentLimit(agencyId, contentThisMonth);
      if (!limitCheck.allowed) return res.status(403).json({ error: limitCheck.reason });
      const checkRes = await internalFetch(`${url}/internal/credits/check`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ agencyId, required: 1 }),
      });
      const checkData = await checkRes.json();
      if (!checkData.allowed) return res.status(402).json({ error: checkData.reason ?? "Insufficient credits" });
      const deductRes = await internalFetch(`${url}/internal/credits/deduct`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ agencyId, amount: 1 }),
      });
      if (!deductRes.ok) return res.status(402).json({ error: (await deductRes.json().catch(() => ({}))).error ?? "Insufficient credits" });
    }

    const body = req.body ?? {};
    const platform = body.platform ?? "instagram";
    const contentType = body.contentType ?? "post";
    const goal = body.goal ?? "engagement";
    const theme =
      body.contentTheme ??
      (Array.isArray(client.marketingStrategy?.contentThemes) ? client.marketingStrategy!.contentThemes[0] : "Brand story");

    try {
      const generated = await generateContent({
        agencyId: req.user.agencyId ?? null,
        platform,
        contentType,
        contentTheme: theme,
        businessDescription: client.businessDescription,
        targetAudience: client.targetAudience,
        tone: "professional",
        goal,
        keyMessages: Array.isArray(client.marketingStrategy?.keyMessages) ? client.marketingStrategy!.keyMessages : undefined,
      });

      const item = await prisma.contentItem.create({
        data: {
          clientId,
          contentType,
          platform,
          title: body.contentTheme || theme,
          caption: generated.caption,
          contentTheme: theme,
          cta: generated.cta,
          hashtags: generated.hashtags ?? [],
        },
      });
      return res.status(201).json(item);
    } catch (createErr) {
      if (agencyId) {
        await internalFetch(`${url}/internal/credits/refund`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ agencyId, amount: 1 }),
        }).catch(() => {});
      }
      throw createErr;
    }
  } catch (e) {
    console.error("Content error:", e);
    return res.status(500).json({ error: "Failed to generate content" });
  }
});

/** POST /clients/:clientId/content/batch — agency only */
router.post("/batch", aiRateLimit("content_batch"), async (req: any, res) => {
  if (!canEditAsAgency(req.user)) return res.status(403).json({ error: "Only agency editors can generate batch content" });
  try {
    const { clientId } = req.params;
    const allowed = await canAccessClient(req.user, clientId);
    if (!allowed) return res.status(404).json({ error: "Client not found" });
    const client = await prisma.client.findFirst({
      where: { id: clientId },
      include: { marketingStrategy: true },
    });
    if (!client) return res.status(404).json({ error: "Client not found" });

    const body = req.body ?? {};
    const count = Math.min(Math.max(Number(body.count) || 5, 1), 14);
    const platform = body.platform ?? "instagram";
    const spreadDays = body.spreadDays ?? 7;

    const agencyId = req.user.agencyId;
    const url = getServiceUrl("PLATFORM_SERVICE_URL", "http://localhost:4002");
    if (agencyId) {
      const now = new Date();
      const startOfMonth = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
      const contentThisMonth = await prisma.contentItem.count({
        where: { client: { agencyId }, createdAt: { gte: startOfMonth } },
      });
      const limitCheck = await checkContentLimit(agencyId, contentThisMonth + count);
      if (!limitCheck.allowed) return res.status(403).json({ error: limitCheck.reason });
      const checkRes = await internalFetch(`${url}/internal/credits/check`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ agencyId, required: count }),
      });
      const checkData = await checkRes.json();
      if (!checkData.allowed) return res.status(402).json({ error: checkData.reason ?? "Insufficient credits" });
      const deductRes = await internalFetch(`${url}/internal/credits/deduct`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ agencyId, amount: count }),
      });
      if (!deductRes.ok) return res.status(402).json({ error: (await deductRes.json().catch(() => ({}))).error ?? "Insufficient credits" });
    }

    const themes = Array.isArray(client.marketingStrategy?.contentThemes) && client.marketingStrategy!.contentThemes.length > 0
      ? client.marketingStrategy!.contentThemes
      : ["Brand story", "Engagement", "Education", "Promotion", "Community"];
    const keyMessages = Array.isArray(client.marketingStrategy?.keyMessages) ? client.marketingStrategy!.keyMessages : [];
    const tone = client.brandTone ?? "professional";

    const created: Awaited<ReturnType<typeof prisma.contentItem.create>>[] = [];
    const startDate = new Date();
    startDate.setHours(10, 0, 0, 0);

    for (let i = 0; i < count; i++) {
      try {
        const theme = themes[i % themes.length];
        const scheduledFor = new Date(startDate);
        scheduledFor.setDate(startDate.getDate() + Math.floor((i / Math.max(1, count - 1)) * Math.min(spreadDays, count)));
        const generated = await generateContent({
          agencyId: req.user.agencyId ?? null,
          platform,
          contentType: "post",
          contentTheme: theme,
          businessDescription: client.businessDescription,
          targetAudience: client.targetAudience,
          tone,
          goal: "engagement",
          keyMessages: keyMessages.length > 0 ? keyMessages : undefined,
        });
        const item = await prisma.contentItem.create({
          data: {
            clientId,
            contentType: "post",
            platform,
            title: theme,
            caption: generated.caption,
            contentTheme: theme,
            cta: generated.cta,
            hashtags: generated.hashtags ?? [],
            scheduledFor: spreadDays > 0 ? scheduledFor : null,
          },
        });
        created.push(item);
      } catch (itemErr) {
        console.error(`Batch item ${i + 1}/${count} failed:`, itemErr);
        break;
      }
    }

    if (created.length === 0) {
      if (agencyId) {
        await internalFetch(`${url}/internal/credits/refund`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ agencyId, amount: count }),
        }).catch(() => {});
      }
      return res.status(500).json({ error: "Failed to generate any content" });
    }

    if (agencyId && created.length < count) {
      const refundAmount = count - created.length;
      await internalFetch(`${url}/internal/credits/refund`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ agencyId, amount: refundAmount }),
      }).catch(() => {});
    }

    return res.status(201).json(created);
  } catch (e) {
    console.error("Batch content error:", e);
    return res.status(500).json({ error: "Failed to generate batch content" });
  }
});

/** PATCH /clients/:clientId/content/:contentId — agency only */
router.patch("/:contentId", async (req: any, res) => {
  if (!canEditAsAgency(req.user)) return res.status(403).json({ error: "Only agency editors can edit content" });
  const { clientId, contentId } = req.params;
  const allowed = await canAccessClient(req.user, clientId);
  if (!allowed) return res.status(404).json({ error: "Client not found" });
  const body = req.body ?? {};
  const data: Record<string, unknown> = {};
  if (body.scheduledFor !== undefined) data.scheduledFor = body.scheduledFor ? new Date(body.scheduledFor) : null;
  if (body.posted === true) {
    data.posted = true;
    data.postedAt = new Date();
  }
  if (body.caption !== undefined) data.caption = body.caption;
  if (body.title !== undefined) data.title = body.title;
  if (body.imageUrl !== undefined) data.imageUrl = body.imageUrl ?? null;
  if (body.videoUrl !== undefined) data.videoUrl = body.videoUrl ?? null;
  const updated = await prisma.contentItem.updateMany({
    where: { id: contentId, clientId },
    data: data as any,
  });
  if (updated.count === 0) return res.status(404).json({ error: "Content not found" });
  const item = await prisma.contentItem.findUnique({ where: { id: contentId } });
  return res.json(item);
});

export { router as contentRoutes };
