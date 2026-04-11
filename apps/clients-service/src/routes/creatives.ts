import { Router } from "express";
import { createHash } from "crypto";
import { prisma } from "../lib/db";
import { canAccessClient, canUploadCreatives, isAgencyUser, canEditAsAgency } from "../lib/access";
import { aiRateLimit } from "../middleware/ai-rate-limit";
import { runWithAiFallback } from "../lib/ai";
import { searchImages, trackDownload } from "../lib/media-service";
import { checkCreditsAndDeduct, refundCredits, recordUsage, incrementClientSpent } from "../lib/plan-limits-check";
import { getCreditWeight } from "../lib/credit-weights";

const router = Router({ mergeParams: true });

export const CREATIVE_TEMPLATES = [
  { id: "instagram_post", name: "Instagram Post", width: 1080, height: 1080 },
  { id: "instagram_story", name: "Instagram Story", width: 1080, height: 1920 },
  { id: "facebook_post", name: "Facebook Post", width: 1200, height: 630 },
  { id: "linkedin_post", name: "LinkedIn Post", width: 1200, height: 627 },
  { id: "twitter_post", name: "Twitter Post", width: 1200, height: 675 },
  { id: "square", name: "Square (1:1)", width: 1024, height: 1024 },
];

function templateOrientation(t: (typeof CREATIVE_TEMPLATES)[number]): "squarish" | "landscape" | "portrait" {
  const ratio = t.width / t.height;
  if (ratio > 1.1) return "landscape";
  if (ratio < 0.9) return "portrait";
  return "squarish";
}

async function extractSearchQuery(
  prompt: string,
  agencyId: string | null,
): Promise<string> {
  try {
    const result = await runWithAiFallback(agencyId, "content", async ({ client, model }) => {
      const resp = await client.messages.create({
        model,
        max_tokens: 60,
        temperature: 0.3,
        system: "Extract 2-4 concise English search keywords from the user's image description. Return ONLY the keywords separated by spaces, nothing else. Example input: 'Modern minimalist office with plants' → output: 'minimalist office plants'",
        messages: [{ role: "user", content: prompt }],
      });
      return resp.content[0]?.text?.trim() ?? "";
    });
    if (result && result.length > 0 && result.length < 100) return result;
  } catch {
    // AI unavailable — fall through to manual extraction
  }
  return prompt.replace(/[^\w\s]/g, " ").split(/\s+/).filter((w) => w.length > 3).slice(0, 3).join(" ");
}

async function generateImageDallE(
  prompt: string,
  template: (typeof CREATIVE_TEMPLATES)[number],
): Promise<string | null> {
  const openaiKey = process.env.OPENAI_API_KEY?.trim();
  if (!openaiKey) {
    console.warn("[creatives/generate] OPENAI_API_KEY not set — skipping DALL-E");
    return null;
  }
  const size =
    template.width === template.height
      ? "1024x1024"
      : template.width > template.height
        ? "1792x1024"
        : "1024x1792";
  const r = await fetch("https://api.openai.com/v1/images/generations", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${openaiKey}` },
    signal: AbortSignal.timeout(60_000),
    body: JSON.stringify({
      model: "dall-e-3",
      prompt: `${prompt}. Professional quality, suitable for social media.`,
      n: 1,
      size,
      response_format: "url",
    }),
  });
  if (!r.ok) {
    const errBody = await r.text().catch(() => "");
    console.error(`[creatives/generate] DALL-E API error ${r.status}: ${errBody.slice(0, 500)}`);
    return null;
  }
  const data = (await r.json()) as { data?: { url?: string }[] };
  const imageUrl = data.data?.[0]?.url ?? null;
  if (!imageUrl) {
    console.warn("[creatives/generate] DALL-E returned no image URL");
    return null;
  }

  // DALL-E URLs expire after ~1 hour; download to a data URI for persistence
  try {
    const imgRes = await fetch(imageUrl, { signal: AbortSignal.timeout(30_000) });
    if (!imgRes.ok) return imageUrl;
    const contentType = imgRes.headers.get("content-type") ?? "image/png";
    const buf = Buffer.from(await imgRes.arrayBuffer());
    return `data:${contentType};base64,${buf.toString("base64")}`;
  } catch (err) {
    console.warn("[creatives/generate] Failed to download DALL-E image for persistence:", err instanceof Error ? err.message : err);
    return imageUrl;
  }
}

async function findUnsplashImage(
  query: string,
  template: (typeof CREATIVE_TEMPLATES)[number],
): Promise<{ url: string; downloadUrl?: string } | null> {
  if (!process.env.UNSPLASH_ACCESS_KEY) return null;
  const orientation = templateOrientation(template);
  const { results } = await searchImages(query, { perPage: 1, orientation });
  if (results.length === 0) return null;
  return { url: results[0].url, downloadUrl: results[0].downloadUrl };
}

/** GET /clients/:clientId/creatives/templates — list templates for AI creative studio */
router.get("/templates", async (req: any, res) => {
  const allowed = await canAccessClient(req.user, req.params.clientId);
  if (!allowed) return res.status(404).json({ error: "Client not found" });
  return res.json(CREATIVE_TEMPLATES);
});

/** POST /clients/:clientId/creatives/generate */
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
  const agencyId = req.user.agencyId ?? null;

  const creditCost = getCreditWeight("creatives_generate");
  if (agencyId) {
    const creditCheck = await checkCreditsAndDeduct(agencyId, creditCost);
    if (!creditCheck.allowed) return res.status(402).json({ error: creditCheck.reason ?? "Insufficient credits" });
  }

  let imageUrl: string | null = null;
  let source: "dall-e" | "unsplash" | "placeholder" = "placeholder";

  try {
    imageUrl = await generateImageDallE(prompt, template);
    if (imageUrl) source = "dall-e";
  } catch (e: any) {
    console.warn("[creatives/generate] DALL-E failed:", e?.message);
  }

  if (!imageUrl) {
    try {
      const query = await extractSearchQuery(prompt, agencyId);
      const result = await findUnsplashImage(query, template);
      if (result) {
        imageUrl = result.url;
        source = "unsplash";
        if (result.downloadUrl) trackDownload(result.downloadUrl).catch(() => {});
      }
    } catch (e: any) {
      console.warn("[creatives/generate] Unsplash search failed:", e?.message);
    }
  }

  if (!imageUrl) {
    const w = Math.min(template.width, 1024);
    const h = Math.min(template.height, 1024);
    imageUrl = `https://placehold.co/${w}x${h}/e2e8f0/475569?text=${encodeURIComponent(prompt.slice(0, 30))}`;
    source = "placeholder";

    if (agencyId) {
      refundCredits(agencyId, creditCost).catch(() => {});
    }

    return res.status(200).json({
      source,
      warning: "AI image generation is not available. Please ask your administrator to configure the OPENAI_API_KEY.",
    });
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
  if (agencyId) recordUsage(agencyId, "creatives_generate");
  incrementClientSpent(clientId, creditCost);
  return res.status(201).json({ ...creative, source });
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

/** DELETE /clients/:clientId/creatives/:creativeId — agency only */
router.delete("/:creativeId", async (req: any, res) => {
  if (!canEditAsAgency(req.user)) return res.status(403).json({ error: "Only agency editors can delete creatives" });
  if (!req.user.isPlatformAdmin && !canUploadCreatives(req.user.agencyRole)) return res.status(403).json({ error: "Forbidden" });
  const allowed = await canAccessClient(req.user, req.params.clientId);
  if (!allowed) return res.status(403).json({ error: "Forbidden" });

  const creative = await prisma.creative.findFirst({
    where: { id: req.params.creativeId, clientId: req.params.clientId },
    select: { id: true },
  });
  if (!creative) return res.status(404).json({ error: "Creative not found" });

  await prisma.$transaction([
    prisma.clientShare.deleteMany({
      where: { clientId: req.params.clientId, resourceType: "creative", resourceId: creative.id },
    }),
    prisma.creative.delete({ where: { id: creative.id } }),
  ]);
  return res.json({ success: true });
});

export { router as creativesRoutes };
