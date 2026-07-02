import { svcLog} from "@sabuji/shared";
import { Router } from "express";
import { prisma } from "../lib/db";
import { canAccessClient, canUploadCreatives, isAgencyUser, canEditAsAgency } from "../lib/access";
import { aiRateLimit } from "../middleware/ai-rate-limit";
import { runWithAiFallback } from "../lib/ai";
import { generateImage } from "../lib/image-generation";
import {
  buildEnrichedImagePrompt,
  resolveBrandLogoUrl,
  type ClientImageContext,
} from "../lib/brand-image-context";
import { overlayLogoOnImage } from "../lib/logo-overlay";
import { ensurePublicMediaUrl, isPublicMediaUrl } from "../lib/storage-public";
import { searchImages, trackDownload } from "../lib/media-service";
import { checkCreditsAndDeduct, refundCredits, recordUsage, incrementClientSpent } from "../lib/plan-limits-check";
import { getCreditWeight } from "../lib/credit-weights";
import { notifyPlatformAdmins } from "../lib/notify-in-app";
import { videoCreativeRoutes } from "./video-creatives";
import {
  getOrCompileStyleLockPreset,
  validateVisualCompliance,
  extractVisualStylePrompt,
} from "../lib/style-lock-compiler";
import { asBrandKit } from "../types/brand-kit";

const router = Router({ mergeParams: true });

async function applyBrandLogoOverlay(
  imageUrl: string,
  includeBrandLogo: boolean,
  logoUrl: string | null,
  logPrefix: string,
): Promise<string> {
  if (!includeBrandLogo || !logoUrl) return imageUrl;
  const tLogo = Date.now();
  try {
    const withLogo = await overlayLogoOnImage(imageUrl, logoUrl);
    svcLog.info(`[creatives/generate] ${logPrefix} logo overlay ${Date.now() - tLogo}ms`);
    return withLogo;
  } catch (err) {
    svcLog.warn(`[creatives/generate] ${logPrefix} logo overlay failed, using image without logo:`, err instanceof Error ? err.message : err);
    return imageUrl;
  }
}

router.use("/video", videoCreativeRoutes);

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

// Image generation is handled by ../lib/image-generation.ts with multi-provider fallback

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

  const MAX_REF_BYTES = 4 * 1024 * 1024;
  let referenceImage: string | undefined;
  let referenceImageMime: string | undefined;
  if (typeof body.referenceImage === "string" && body.referenceImage.length > 0) {
    const b64Bytes = Math.ceil(body.referenceImage.length * 0.75);
    if (b64Bytes > MAX_REF_BYTES) {
      return res.status(400).json({ error: "Reference image must be under 4 MB" });
    }
    referenceImage = body.referenceImage;
    referenceImageMime = typeof body.referenceImageMime === "string" ? body.referenceImageMime : "image/png";
  }

  const includeBrandLogo = body.includeBrandLogo !== false;
  const includeMarketContext = body.includeMarketContext !== false;

  const tStart = Date.now();
  const [clientRow, logoUrl, styleLockPreset] = await Promise.all([
    prisma.client.findUnique({
      where: { id: clientId },
      select: {
        businessName: true,
        industry: true,
        businessDescription: true,
        brandKit: true,
        businessLocation: true,
        serviceArea: true,
        targetGeographies: true,
      },
    }),
    includeBrandLogo ? resolveBrandLogoUrl(clientId) : Promise.resolve(null),
    getOrCompileStyleLockPreset(clientId).catch(() => ""),
  ]);
  const imageCtx: ClientImageContext = {
    name: clientRow?.businessName ?? null,
    industry: clientRow?.industry ?? null,
    businessDescription: clientRow?.businessDescription ?? null,
    brandKit: clientRow?.brandKit ?? null,
    businessLocation: clientRow?.businessLocation ?? null,
    serviceArea: clientRow?.serviceArea ?? null,
    targetGeographies: clientRow?.targetGeographies ?? [],
    logoUrl,
  };

  let enrichedPrompt = buildEnrichedImagePrompt(
    prompt,
    {
      name: imageCtx.name,
      industry: imageCtx.industry,
      businessDescription: imageCtx.businessDescription,
      brandKit: imageCtx.brandKit,
      businessLocation: imageCtx.businessLocation,
      serviceArea: imageCtx.serviceArea,
      targetGeographies: imageCtx.targetGeographies,
    },
    includeMarketContext,
  );

  const kit = asBrandKit(clientRow?.brandKit ?? null);
  const styleLock = styleLockPreset || kit.stylePresetCompiled?.trim() || "";
  const visualExtra = extractVisualStylePrompt(kit);
  if (styleLock) {
    enrichedPrompt = `Brand style-lock (follow closely):\n${styleLock.slice(0, 2000)}\n\n${enrichedPrompt}`;
  } else if (visualExtra) {
    enrichedPrompt = `${visualExtra}\n\n${enrichedPrompt}`;
  }

  const refForGen = referenceImage
    ? { base64: referenceImage, mimeType: referenceImageMime ?? "image/png" }
    : undefined;

  const creditCost = getCreditWeight("creatives_generate");
  if (agencyId) {
    const creditCheck = await checkCreditsAndDeduct(agencyId, creditCost);
    if (!creditCheck.allowed) return res.status(402).json({ error: creditCheck.reason ?? "Insufficient credits" });
  }

  let imageUrl: string | null = null;
  let source = "placeholder";

  // 1. Single AI image generation attempt with multi-provider fallback chain.
  //    Compliance scoring runs asynchronously AFTER response (no longer blocks user).
  try {
    const tGen = Date.now();
    const result = await generateImage(agencyId, enrichedPrompt, { width: template.width, height: template.height }, refForGen);
    svcLog.info(`[creatives/generate] image gen ${Date.now() - tGen}ms client=${clientId}`);
    if (result) {
      let u = result.url;
      u = await applyBrandLogoOverlay(u, includeBrandLogo, logoUrl, "image gen");
      // Convert data: URI to a public URL so external publishers (Facebook,
      // Instagram) can fetch the image. Without this, /photos calls fail
      // because Graph API cannot dereference data URIs.
      try {
        const publicized = await ensurePublicMediaUrl(u, { folder: "creatives" });
        if (publicized && isPublicMediaUrl(publicized)) u = publicized;
      } catch (persistErr) {
        svcLog.warn("[creatives/generate] data-URI persist failed, keeping inline:", persistErr instanceof Error ? persistErr.message : persistErr);
      }
      imageUrl = u;
      source = result.source;
    }
  } catch (e: unknown) {
    svcLog.warn("[creatives/generate] AI image generation failed:", e instanceof Error ? e.message : e);
  }

  // 2. Fallback: Unsplash stock photo
  if (!imageUrl) {
    try {
      const query = await extractSearchQuery(enrichedPrompt, agencyId);
      const result = await findUnsplashImage(query, template);
      if (result) {
        let u = result.url;
        u = await applyBrandLogoOverlay(u, includeBrandLogo, logoUrl, "unsplash");
        imageUrl = u;
        source = "unsplash";
        if (result.downloadUrl) trackDownload(result.downloadUrl).catch(() => {});
      }
    } catch (e: unknown) {
      svcLog.warn("[creatives/generate] Unsplash search failed:", e instanceof Error ? (e as Error).message : e);
    }
  }

  // 3. Nothing worked — refund credits, notify admin, return user-friendly message
  if (!imageUrl) {
    if (agencyId) {
      refundCredits(agencyId, creditCost).catch(() => {});
    }
    void notifyPlatformAdmins({
      type: "image_generation_failed",
      title: "AI image generation unavailable",
      body: `Image generation failed for client ${clientId}. All AI providers returned errors or no API keys are configured. Please check Admin → API Settings.`,
      link: "/admin/api-settings",
      metadata: { clientId, agencyId },
    });
    return res.status(200).json({
      source: "placeholder",
      warning: "Image generation is temporarily unavailable. Our team has been notified and is looking into it. Please try again shortly.",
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
      complianceScore: null,
    },
  });
  if (agencyId) recordUsage(agencyId, "creatives_generate");
  incrementClientSpent(clientId, creditCost);
  svcLog.info(`[creatives/generate] total ${Date.now() - tStart}ms client=${clientId} source=${source}`);

  // Fire-and-forget: score the generated image against the brand kit AFTER returning to the user.
  // This used to block the response (3-15s of Gemini vision call), now it runs in the background
  // and updates the creative record when finished. UI can refetch to display the score.
  if (kit.imageStyle && imageUrl) {
    void (async () => {
      try {
        const vis = await validateVisualCompliance({ imageUrl, brandKit: kit, agencyId });
        await prisma.creative.update({
          where: { id: creative.id },
          data: { complianceScore: vis.overallScore },
        });
      } catch (visErr) {
        svcLog.warn("[creatives/generate] async compliance score failed:", visErr instanceof Error ? visErr.message : visErr);
      }
    })();
  }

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
