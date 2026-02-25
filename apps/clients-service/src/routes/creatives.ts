import { Router } from "express";
import { createHash } from "crypto";
import { prisma } from "../lib/db";
import { canAccessClient, canUploadCreatives, isAgencyUser, canEditAsAgency } from "../lib/access";
import { aiRateLimit } from "../middleware/ai-rate-limit";

const router = Router({ mergeParams: true });

export const CREATIVE_TEMPLATES = [
  { id: "instagram_post", name: "Instagram Post", width: 1080, height: 1080 },
  { id: "instagram_story", name: "Instagram Story", width: 1080, height: 1920 },
  { id: "facebook_post", name: "Facebook Post", width: 1200, height: 630 },
  { id: "linkedin_post", name: "LinkedIn Post", width: 1200, height: 627 },
  { id: "twitter_post", name: "Twitter Post", width: 1200, height: 675 },
  { id: "square", name: "Square (1:1)", width: 1024, height: 1024 },
];

/** GET /clients/:clientId/creatives/templates — list templates for AI creative studio */
router.get("/templates", async (req: any, res) => {
  const allowed = await canAccessClient(req.user, req.params.clientId);
  if (!allowed) return res.status(404).json({ error: "Client not found" });
  return res.json(CREATIVE_TEMPLATES);
});

/** POST /clients/:clientId/creatives/generate — agency only. Body: { prompt, templateId?, name? }. Generates image (OpenAI DALL-E or placeholder) and creates creative. */
router.post("/generate", aiRateLimit("creatives_generate"), async (req: any, res) => {
  if (!canEditAsAgency(req.user)) return res.status(403).json({ error: "Only agency editors can generate creatives" });
  if (!req.user.isPlatformAdmin && !canUploadCreatives(req.user.agencyRole)) return res.status(403).json({ error: "Forbidden" });
  const allowed = await canAccessClient(req.user, req.params.clientId);
  if (!allowed) return res.status(403).json({ error: "Forbidden" });
  const { clientId } = req.params;
  const body = req.body ?? {};
  const prompt = typeof body.prompt === "string" ? body.prompt.trim() : "";
  if (!prompt) return res.status(400).json({ error: "prompt is required" });
  const templateId = body.templateId ?? "square";
  const template = CREATIVE_TEMPLATES.find((t) => t.id === templateId) ?? CREATIVE_TEMPLATES[CREATIVE_TEMPLATES.length - 1];
  const name = typeof body.name === "string" ? body.name.trim() || null : null;

  let imageUrl: string;
  const openaiKey = process.env.OPENAI_API_KEY?.trim();
  if (openaiKey) {
    try {
      const size = template.width === template.height ? "1024x1024" : template.width > template.height ? "1024x1792" : "1792x1024";
      const r = await fetch("https://api.openai.com/v1/images/generations", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${openaiKey}` },
        body: JSON.stringify({
          model: "dall-e-3",
          prompt: `${prompt}. Professional quality, suitable for social media.`,
          n: 1,
          size,
        }),
      });
      if (!r.ok) {
        const err = await r.json().catch(() => ({}));
        return res.status(502).json({ error: (err as { error?: { message?: string } }).error?.message ?? "Image generation failed" });
      }
      const data = (await r.json()) as { data?: { url?: string }[] };
      imageUrl = data.data?.[0]?.url ?? "";
      if (!imageUrl) return res.status(502).json({ error: "No image URL in response" });
    } catch (e: any) {
      console.error("DALL-E error:", e?.message || e);
      return res.status(502).json({ error: "Image generation failed: " + (e?.message || "Unknown error") });
    }
  } else {
    const seed = createHash("md5").update(prompt).digest("hex").slice(0, 8);
    const w = Math.min(template.width, 1024);
    const h = Math.min(template.height, 1024);
    imageUrl = `https://picsum.photos/seed/${seed}/${w}/${h}`;
  }

  const creative = await prisma.creative.create({
    data: {
      clientId,
      name: name ?? `Generated: ${prompt.slice(0, 50)}${prompt.length > 50 ? "…" : ""}`,
      type: "image",
      url: imageUrl,
      fileKey: null,
      uploadedBy: req.user.sub,
    },
  });
  return res.status(201).json(creative);
});

/** GET /clients/:clientId/creatives — agency sees all; stakeholder sees only shared creatives */
router.get("/", async (req: any, res) => {
  const allowed = await canAccessClient(req.user, req.params.clientId);
  if (!allowed) return res.status(403).json({ error: "Forbidden" });
  const clientId = req.params.clientId;
  if (!isAgencyUser(req.user)) {
    const shared = await prisma.clientShare.findMany({
      where: { clientId, resourceType: "creative" },
      select: { resourceId: true },
    });
    const ids = shared.map((s) => s.resourceId);
    const list = ids.length === 0 ? [] : await prisma.creative.findMany({
      where: { clientId, id: { in: ids } },
      orderBy: { createdAt: "desc" },
    });
    return res.json(list);
  }
  const page = Math.max(1, parseInt(req.query.page as string) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(req.query.limit as string) || 50));
  const skip = (page - 1) * limit;
  const [list, total] = await Promise.all([
    prisma.creative.findMany({
      where: { clientId },
      orderBy: { createdAt: "desc" },
      take: limit,
      skip,
    }),
    prisma.creative.count({ where: { clientId } }),
  ]);
  return res.json({ items: list, total, page, limit });
});

/** POST /clients/:clientId/creatives — agency only. Body: { name?, type?, url?, fileKey?, uploadedBy? } (BFF handles file upload and sends url/fileKey) */
router.post("/", async (req: any, res) => {
  if (!canEditAsAgency(req.user)) return res.status(403).json({ error: "Only agency editors can upload creatives" });
  if (!req.user.isPlatformAdmin && !canUploadCreatives(req.user.agencyRole)) return res.status(403).json({ error: "Forbidden" });
  const allowed = await canAccessClient(req.user, req.params.clientId);
  if (!allowed) return res.status(403).json({ error: "Forbidden" });
  const { clientId } = req.params;
  const body = req.body ?? {};
  const name = body.name ?? null;
  const type = body.type ?? "image";
  const url = body.url ?? null;
  const fileKey = body.fileKey ?? null;
  const creative = await prisma.creative.create({
    data: {
      clientId,
      name,
      type,
      url,
      fileKey,
      uploadedBy: req.user.sub,
    },
  });
  return res.status(201).json(creative);
});

export { router as creativesRoutes };
