import { normalizeLanguageCode } from "@sabuji/regional-data";
import { svcLog, extendRequestTimeout } from "@sabuji/shared";
import { Router } from "express";
import { prisma } from "../lib/db";
import { canAccessClient, isAgencyUser, canEditAsAgency } from "../lib/access";
import { runWithAiFallback, AiConfigError } from "../lib/ai";
import { internalFetch } from "../lib/internal-fetch";
import { getServiceUrl } from "../lib/env";
import { aiRateLimit } from "../middleware/ai-rate-limit";
import {
  checkContentLimit,
  checkCreditsAndDeduct,
  incrementClientSpent,
  recordUsage,
  refundCredits,
} from "../lib/plan-limits-check";
import { dispatchWebhook } from "../lib/webhook-dispatcher";
import { generateImage } from "../lib/image-generation";
import { overlayLogoOnImage } from "../lib/logo-overlay";
import { ensurePublicMediaUrl, isPublicMediaUrl } from "../lib/storage-public";
import { buildEnrichedImagePrompt, resolveBrandLogoUrl, type ClientImageContext } from "../lib/brand-image-context";
import { getCreditWeight } from "../lib/credit-weights";
import {
  assignContentFormat,
  estimateBatchMediaCredits,
  formatForStorage,
  normalizeContentFormat,
} from "../lib/content-format";
import { executeVideoGeneration } from "./video-creatives";
import { CREATIVE_TEMPLATES } from "./creatives";
import {
  getOrCompileStyleLockPreset,
  validateVisualCompliance,
  stricterImagePromptForRetry,
} from "../lib/style-lock-compiler";
import { asBrandKit } from "../types/brand-kit";
import { fetchTrendTagsForClient, resolveTrendContext } from "../lib/trend-tags-service";
import { stripInternalMediaPromptsFromCaption, buildOptimizedImagePromptFromPost } from "../lib/sanitize-calendar-caption";
import {
  scanContentCompliance,
  hasBlockingComplianceFlags,
  type ComplianceFlag,
} from "../lib/regulatory-content-scan";
import { enqueueContentBatchJob } from "../lib/job-queue";
import { getClientMarket } from "../lib/pulse-engine";

const router = Router({ mergeParams: true });

/** Soft limits before scheduling / publishing workflow (adapters may still truncate differently). */
const PLATFORM_PUBLISH_CAPTION_MAX: Record<string, number> = {
  twitter: 280,
  threads: 500,
  instagram: 2200,
  tiktok: 2200,
  facebook: 63206,
  linkedin: 3000,
  youtube: 5000,
};

function captionExceedsPlatformLimit(platformRaw: string, caption: string): string | null {
  const platform = platformRaw?.toLowerCase() ?? "";
  const max = PLATFORM_PUBLISH_CAPTION_MAX[platform];
  if (!max || caption.length <= max) return null;
  return `Caption exceeds ${max} characters for ${platform} (${caption.length} provided).`;
}

/** Parse scheduling input: ISO strings or `YYYY-MM-DD` = local noon (avoids UTC date-only drift). */
function parseScheduledForInput(raw: unknown): Date | null {
  if (raw === undefined || raw === null || raw === "") return null;
  if (typeof raw !== "string") return null;
  const v = raw.trim();
  if (!v) return null;
  const ymd = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v);
  if (ymd) {
    const y = parseInt(ymd[1]!, 10);
    const mo = parseInt(ymd[2]!, 10);
    const d = parseInt(ymd[3]!, 10);
    if (!y || mo < 1 || mo > 12 || d < 1 || d > 31) return null;
    return new Date(y, mo - 1, d, 12, 0, 0, 0);
  }
  const dt = new Date(v);
  return Number.isNaN(dt.getTime()) ? null : dt;
}

type ComplianceClientCtx = {
  businessLocation?: string | null;
  targetGeographies?: string[] | null;
  industry?: string | null;
  languages?: string[];
};

/** Pre-publish regulatory scan for scheduled or approved content. */
function checkPublishCompliance(
  client: ComplianceClientCtx,
  caption: string,
  hashtags: unknown,
  opts: { scheduledFor?: Date | null; status?: string; language?: string },
): { blocked: boolean; error?: string; flags: ComplianceFlag[] } {
  const publishing =
    !!opts.scheduledFor || opts.status === "scheduled" || opts.status === "approved";
  if (!publishing) return { blocked: false, flags: [] };

  const market = getClientMarket({
    businessLocation: client.businessLocation ?? undefined,
    targetGeographies: client.targetGeographies ?? undefined,
  });
  if (market === "GLOBAL") return { blocked: false, flags: [] };

  const tagList = Array.isArray(hashtags)
    ? (hashtags as string[]).filter((h) => typeof h === "string")
    : [];
  const text = [caption, ...tagList.map((h) => (h.startsWith("#") ? h : `#${h}`))].filter(Boolean).join("\n");
  const lang = normalizeLanguageCode(opts.language ?? client.languages?.[0] ?? "en");
  const flags = scanContentCompliance(market, text, {
    language: lang,
    industry: client.industry ?? undefined,
  });

  if (hasBlockingComplianceFlags(flags)) {
    const err = flags.find((f) => f.severity === "error");
    return {
      blocked: true,
      error: err?.message ?? "Content failed regulatory compliance checks",
      flags,
    };
  }
  return { blocked: false, flags };
}

function contentAiErrorPayload(e: unknown): { status: number; body: Record<string, string> } {
  if (e instanceof AiConfigError) {
    return { status: 503, body: { error: "AI not configured. Set CLAUDE_API_KEY or configure AI in API Settings.", code: "AI_NOT_CONFIGURED" } };
  }
  const msg = e instanceof Error ? e.message : String(e);
  const lower = msg.toLowerCase();
  if (lower.includes("credit balance") || lower.includes("billing") || lower.includes("insufficient") || msg.includes("402")) {
    return { status: 503, body: { error: "AI provider billing issue — credit balance may be depleted. Add credits or switch provider.", code: "AI_BILLING" } };
  }
  if (msg.includes("429") || lower.includes("rate limit") || lower.includes("too many requests")) {
    return { status: 503, body: { error: "AI provider rate limit reached. Try again in a few minutes.", code: "AI_RATE_LIMIT" } };
  }
  if (lower.includes("401") || lower.includes("403") || lower.includes("invalid api key") || lower.includes("incorrect api key") || lower.includes("authentication")) {
    return { status: 503, body: { error: "AI provider authentication failed. Check your API key in API Settings.", code: "AI_AUTH_FAILED" } };
  }
  return { status: 500, body: { error: "Failed to generate content", code: "CONTENT_FAILED" } };
}

function formatInstructionsForPrompt(contentFormat: string, platform: string): string {
  const f = normalizeContentFormat(contentFormat);
  const pl = platform.toLowerCase();
  switch (f) {
    case "reel":
      return `Content format: short-form VERTICAL REEL for ${pl}. Structure the caption as a shootable outline: Hook (0–2s) — Main beats — On-screen text ideas — Strong CTA. Mention pacing and music/mood if relevant.`;
    case "video":
      return `Content format: VIDEO for ${pl}. Structure the caption as a simple production script: Intro — 2–4 key sections — Outro/CTA. If ${pl} is YouTube, suggest title-friendly chapters.`;
    case "carousel":
      return `Content format: CAROUSEL / multi-slide post for ${pl}. The "caption" should include numbered Slide 1, Slide 2, … each with short copy. Also fill "slides" array with one string per slide (same language).`;
    case "story":
      return `Content format: ephemeral STORY for ${pl}. Keep caption short; suggest stickers/polls/questions where natural.`;
    case "text_post":
      return `Content format: text-first post for ${pl} (minimal reliance on media). Prioritize clarity and a strong hook in the first line.`;
    case "image_post":
      return `Content format: single image post for ${pl}. Write the caption as final, publish-ready social copy only (hook, value, CTA, hashtags). Do not include image-generation instructions, shot lists, or "**[...]**" production notes in the caption—the app generates visuals separately.`;
    default:
      return `Content format: social post for ${pl}.`;
  }
}

function mergeCaptionWithSlides(caption: string, slides?: string[]): string {
  if (!slides?.length) return caption;
  const slideBlock = slides.map((s, i) => `Slide ${i + 1}: ${s}`).join("\n");
  return `${caption.trim()}\n\n---\n${slideBlock}`.trim();
}

/** Extract opening hook phrase from caption (first few words) for variation tracking */
function extractHookPhrase(caption: string): string | null {
  const firstLine = caption.split(/[.!?\n]/)[0]?.trim() || "";
  const words = firstLine.split(/\s+/).slice(0, 4).join(" ").toLowerCase();
  return words.length > 5 ? words : null;
}

/** Common overused hook phrases to discourage */
const OVERUSED_HOOKS = [
  "step into", "dive into", "discover the", "unlock the", "experience the",
  "transform your", "elevate your", "unleash your", "embrace the", "explore the",
  "introducing", "welcome to", "get ready to", "it's time to", "are you ready",
];

async function generateContent(params: {
  agencyId: string | null;
  platform: string;
  contentFormat: string;
  contentTheme: string;
  businessDescription: string;
  targetAudience: string;
  tone: string;
  goal: string;
  keyMessages?: string[];
  language?: string;
  brandVoiceDna?: { toneAttributes?: string[]; vocabulary?: { preferred?: string[]; avoid?: string[] } } | null;
  stylePreset?: string;
  trendContext?: string;
  /** Previously used hooks in this batch — avoid repeating */
  avoidHooks?: string[];
  /** Position in batch (0-indexed) — helps AI vary approach */
  batchPosition?: number;
}): Promise<{
  caption: string;
  hashtags: string[];
  cta: string;
  language: string;
  title?: string;
  slides?: string[];
  mediaType?: "image" | "video" | "none";
}> {
  const langCode = params.language || "en";
  const fmt = formatForStorage(params.contentFormat);
  const fmtLabel = fmt.replace(/_/g, " ");

  let langPrefix = "";
  try {
    const { buildContentPromptPrefix } = await import("@sabuji/regional-data");
    langPrefix = buildContentPromptPrefix(langCode, params.brandVoiceDna);
  } catch { /* regional-data not available — proceed without lang prefix */ }

  const formatBlock = formatInstructionsForPrompt(fmt, params.platform);
  const mediaHint =
    fmt === "image_post" || fmt === "carousel"
      ? 'Set "mediaType" to "image".'
      : fmt === "reel" || fmt === "video"
        ? 'Set "mediaType" to "video".'
        : 'Set "mediaType" to "none".';

  const jsonShape = `{ "title": "...", "caption": "...", "hashtags": ["a","b"], "cta": "...", "language": "${langCode}", "slides": ["optional — only for carousel"], "mediaType": "image" | "video" | "none" }`;

  const captionPurityRule =
    fmt === "image_post" || fmt === "carousel" || fmt === "story"
      ? ` CRITICAL: "caption" must be ONLY text you would actually post on ${params.platform}. Never put image/AI/video production prompts, "**[Hero Image…]**" blocks, "Picture a…" scene directions, or storyboard notes inside "caption"—those belong nowhere in the JSON for this task.`
      : "";

  const trendLine = params.trendContext?.trim()
    ? ` Current market trends to incorporate: ${params.trendContext.trim()}.`
    : "";
  const presetBlock = params.stylePreset?.trim() ? `${params.stylePreset.trim()}\n\n` : "";

  // Build variation instructions for batch content
  let variationRule = "";
  const hooksToAvoid = [...OVERUSED_HOOKS];
  if (params.avoidHooks?.length) {
    hooksToAvoid.push(...params.avoidHooks);
  }
  if (params.batchPosition !== undefined || params.avoidHooks?.length) {
    const avoidList = hooksToAvoid.slice(0, 20).map((h) => `"${h}"`).join(", ");
    variationRule = ` VARIATION REQUIRED: This is part of a content series. Do NOT start with these overused/already-used phrases: ${avoidList}. Use a fresh, unique opening hook — try questions, bold statements, specific facts, or direct value propositions instead of generic invitations.`;
  }

  const prompt = `${presetBlock}${langPrefix}Create ${fmtLabel} content for ${params.platform}. ${formatBlock}
Theme: ${params.contentTheme}.${trendLine} Business: ${params.businessDescription}. Audience: ${params.targetAudience}. Tone: ${params.tone}. Goal: ${params.goal}.${params.keyMessages?.length ? ` Key messages: ${params.keyMessages.join("; ")}.` : ""}
The "title" must be a short headline (max ~80 chars). "caption" is the main post text (or script outline for video/reel). Both MUST be in language "${langCode}". ${mediaHint}${captionPurityRule}${variationRule}
Return ONLY JSON: ${jsonShape}`;

  return runWithAiFallback(params.agencyId, "content", async ({ client, model }) => {
    const response = await client.messages.create({
      model,
      max_tokens: 2000,
      messages: [{ role: "user", content: prompt }],
    });
    const text = response.content?.[0]?.type === "text" ? (response.content[0].text ?? "") : "";
    const m = text.match(/\{[\s\S]*\}/);
    if (!m) throw new Error("No JSON in response");
    const parsed = JSON.parse(m[0]) as Record<string, unknown>;
    const titleRaw = parsed.title;
    const title =
      typeof titleRaw === "string" && titleRaw.trim()
        ? titleRaw.trim().slice(0, 200)
        : undefined;
    const slides = Array.isArray(parsed.slides)
      ? (parsed.slides as unknown[]).filter((x): x is string => typeof x === "string" && x.trim().length > 0)
      : undefined;
    let caption = typeof parsed.caption === "string" ? parsed.caption : "";
    caption = stripInternalMediaPromptsFromCaption(caption);
    if (fmt === "carousel" && slides?.length) {
      caption = mergeCaptionWithSlides(caption, slides);
    }
    const mediaRaw = parsed.mediaType;
    const mediaType =
      mediaRaw === "image" || mediaRaw === "video" || mediaRaw === "none" ? mediaRaw : undefined;

    return {
      caption,
      hashtags: Array.isArray(parsed.hashtags) ? (parsed.hashtags as string[]) : [],
      cta: typeof parsed.cta === "string" ? parsed.cta : "",
      language: (typeof parsed.language === "string" ? parsed.language : langCode) || langCode,
      ...(title ? { title } : {}),
      ...(slides?.length ? { slides } : {}),
      ...(mediaType ? { mediaType } : {}),
    };
  });
}

function templateForCalendar(platform: string, contentFormat: string): (typeof CREATIVE_TEMPLATES)[number] {
  const f = normalizeContentFormat(contentFormat);
  if (f === "story") {
    return CREATIVE_TEMPLATES.find((t) => t.id === "instagram_story") ?? CREATIVE_TEMPLATES[0];
  }
  const p = platform.toLowerCase();
  if (p === "instagram") return CREATIVE_TEMPLATES.find((t) => t.id === "instagram_post") ?? CREATIVE_TEMPLATES[0];
  if (p === "facebook") return CREATIVE_TEMPLATES.find((t) => t.id === "facebook_post") ?? CREATIVE_TEMPLATES[0];
  if (p === "linkedin") return CREATIVE_TEMPLATES.find((t) => t.id === "linkedin_post") ?? CREATIVE_TEMPLATES[0];
  if (p === "twitter") return CREATIVE_TEMPLATES.find((t) => t.id === "twitter_post") ?? CREATIVE_TEMPLATES[0];
  return CREATIVE_TEMPLATES.find((t) => t.id === "square") ?? CREATIVE_TEMPLATES[0];
}

function videoAspectForPlatform(platform: string, contentFormat: string): "16:9" | "9:16" {
  const f = normalizeContentFormat(contentFormat);
  const p = platform.toLowerCase();
  if (f === "reel" || p === "tiktok" || p === "instagram") return "9:16";
  return "16:9";
}

/** Generate image creative and return public URL. Credits handled by caller when `creditsPreDeducted`. */
async function generateCalendarAutoImage(params: {
  clientId: string;
  agencyId: string | null;
  userId: string;
  platform: string;
  contentFormat: string;
  title: string;
  caption: string;
  theme: string;
  creditsPreDeducted?: boolean;
}): Promise<string | null> {
  const creditCost = getCreditWeight("creatives_generate");
  if (params.agencyId && !params.creditsPreDeducted) {
    const check = await checkCreditsAndDeduct(params.agencyId, creditCost);
    if (!check.allowed) {
      svcLog.warn("[content/batch] auto image skipped — credits:", check.reason);
      return null;
    }
  }

  const [clientRow, logoUrl] = await Promise.all([
    prisma.client.findUnique({
      where: { id: params.clientId },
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
    resolveBrandLogoUrl(params.clientId),
  ]);
  const promptSeed = [params.title, params.theme, params.caption.slice(0, 1200)].filter(Boolean).join("\n\n");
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
  const enrichedPrompt = buildEnrichedImagePrompt(
    `Social content for ${params.platform} (${params.contentFormat.replace(/_/g, " ")}): ${promptSeed}`,
    {
      name: imageCtx.name,
      industry: imageCtx.industry,
      businessDescription: imageCtx.businessDescription,
      brandKit: imageCtx.brandKit,
      businessLocation: imageCtx.businessLocation,
      serviceArea: imageCtx.serviceArea,
      targetGeographies: imageCtx.targetGeographies,
    },
    true,
  );

  const template = templateForCalendar(params.platform, params.contentFormat);
  const brandKitObj = asBrandKit(clientRow?.brandKit ?? null);
  let imageUrl: string | null = null;
  let complianceScore: number | undefined;
  let attemptPrompt = enrichedPrompt;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const result = await generateImage(params.agencyId, attemptPrompt, { width: template.width, height: template.height }, undefined);
      if (result?.url) {
        let u = result.url;
        if (logoUrl && u.startsWith("data:")) {
          try {
            u = await overlayLogoOnImage(u, logoUrl);
          } catch (e) {
            svcLog.warn("[content/batch] logo overlay failed:", e instanceof Error ? e.message : e);
          }
        }
        if (brandKitObj.imageStyle && u) {
          try {
            const vis = await validateVisualCompliance({ imageUrl: u, brandKit: brandKitObj, agencyId: params.agencyId });
            complianceScore = vis.overallScore;
            if (vis.overallScore < 50 && attempt === 0) {
              attemptPrompt = stricterImagePromptForRetry(enrichedPrompt, brandKitObj);
              continue;
            }
          } catch (visErr) {
            svcLog.warn("[content/batch] visual compliance check failed, using image as-is:", visErr instanceof Error ? visErr.message : visErr);
          }
        }
        // Convert data: URI to a public URL so external publishers (Facebook,
        // Instagram) can fetch the image. Without this, publishing fails because
        // Graph API cannot dereference data URIs.
        try {
          const publicized = await ensurePublicMediaUrl(u, { folder: "creatives" });
          if (publicized && isPublicMediaUrl(publicized)) u = publicized;
        } catch (persistErr) {
          svcLog.warn("[content/batch] data-URI persist failed, keeping inline:", persistErr instanceof Error ? persistErr.message : persistErr);
        }
        imageUrl = u;
        break;
      }
    } catch (e) {
      svcLog.warn("[content/batch] generateImage failed:", e instanceof Error ? e.message : e);
      break;
    }
  }

  if (!imageUrl) {
    if (params.agencyId && !params.creditsPreDeducted) refundCredits(params.agencyId, creditCost).catch(() => {});
    return null;
  }

  const creative = await prisma.creative.create({
    data: {
      clientId: params.clientId,
      name: `Calendar: ${params.title.slice(0, 45)}${params.title.length > 45 ? "…" : ""}`,
      type: "image",
      url: imageUrl,
      fileKey: null,
      uploadedBy: params.userId,
      complianceScore: complianceScore ?? null,
    },
  });

  if (params.agencyId) {
    recordUsage(params.agencyId, "creatives_generate");
    incrementClientSpent(params.clientId, creditCost);
  }
  return creative.url;
}

async function generateCalendarAutoVideo(params: {
  clientId: string;
  agencyId: string | null;
  userId: string;
  platform: string;
  contentFormat: string;
  title: string;
  caption: string;
  creditsPreDeducted?: boolean;
}): Promise<string | null> {
  if (!params.agencyId) {
    svcLog.warn("[content/batch] auto video skipped — agency required");
    return null;
  }
  const prompt = [params.title, params.caption].filter(Boolean).join("\n\n").slice(0, 4000);
  try {
    const out = await executeVideoGeneration({
      clientId: params.clientId,
      agencyId: params.agencyId,
      userId: params.userId,
      prompt,
      aspectRatio: videoAspectForPlatform(params.platform, params.contentFormat),
      durationSeconds: 5,
      name: `Calendar: ${params.title.slice(0, 40)}`,
      skipCredits: params.creditsPreDeducted,
    });
    return out.creative.url ?? null;
  } catch (e) {
    svcLog.warn("[content/batch] auto video failed:", e instanceof Error ? e.message : e);
    return null;
  }
}

async function checkVoiceAlignment(params: {
  caption: string;
  brandVoiceDna: { toneAttributes?: string[]; vocabulary?: { preferred?: string[]; avoid?: string[] } };
  agencyId: string | null;
}): Promise<{ score: number; notes: string }> {
  const prompt = `Score this content's alignment with the brand voice. Brand tone: ${params.brandVoiceDna.toneAttributes?.join(", ") ?? "professional"}. Preferred words: ${params.brandVoiceDna.vocabulary?.preferred?.join(", ") ?? "none"}. Words to avoid: ${params.brandVoiceDna.vocabulary?.avoid?.join(", ") ?? "none"}. Content: "${params.caption}". Return ONLY JSON: { "score": 0-100, "notes": "brief explanation" }`;
  return runWithAiFallback(params.agencyId, "content", async ({ client, model }) => {
    const response = await client.messages.create({
      model,
      max_tokens: 300,
      messages: [{ role: "user", content: prompt }],
    });
    const text = response.content?.[0]?.type === "text" ? (response.content[0].text ?? "") : "";
    const m = text.match(/\{[\s\S]*\}/);
    if (!m) return { score: 75, notes: "Voice check unavailable" };
    return JSON.parse(m[0]);
  });
}

/** GET /clients/:clientId/content — agency sees all; stakeholder sees only shared items */
router.get("/", async (req: any, res) => {
  const allowed = await canAccessClient(req.user, req.params.clientId);
  if (!allowed) return res.status(404).json({ error: "Client not found" });
  const clientId = req.params.clientId;
  const trash = req.query.trash === "1" || req.query.trash === "true";
  if (!isAgencyUser(req.user)) {
    const shared = await prisma.clientShare.findMany({
      where: { clientId, resourceType: "content" },
      select: { resourceId: true },
    });
    const ids = shared.map((s) => s.resourceId);
    const deletedAtFilter = trash ? { not: null as unknown as null } : null;
    const items =
      ids.length === 0
        ? []
        : await prisma.contentItem.findMany({
            where: { clientId, id: { in: ids }, deletedAt: deletedAtFilter },
            orderBy: { createdAt: "desc" },
          });
    return res.json(items);
  }
  const page = Math.max(1, parseInt(req.query.page as string) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(req.query.limit as string) || 50));
  const skip = (page - 1) * limit;
  const campaignRequirementId =
    typeof req.query.campaignRequirementId === "string" && req.query.campaignRequirementId.trim()
      ? req.query.campaignRequirementId.trim()
      : undefined;
  const baseWhere = trash
    ? { clientId, deletedAt: { not: null as any }, ...(campaignRequirementId ? { campaignRequirementId } : {}) }
    : { clientId, deletedAt: null, ...(campaignRequirementId ? { campaignRequirementId } : {}) };
  const [items, total] = await Promise.all([
    prisma.contentItem.findMany({
      where: baseWhere,
      orderBy: { updatedAt: "desc" },
      take: limit,
      skip,
    }),
    prisma.contentItem.count({ where: baseWhere }),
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

    const bodyPre = req.body ?? {};
    /** Manual draft without AI — no credit deduction */
    if (bodyPre.blankDraft === true) {
      const platform = typeof bodyPre.platform === "string" ? bodyPre.platform : "instagram";
      const scheduledRaw = bodyPre.scheduledFor;
      const scheduledFor =
        typeof scheduledRaw === "string" && scheduledRaw.trim() ? parseScheduledForInput(scheduledRaw.trim()) ?? null : null;
      const ps =
        client.marketingStrategy?.platformStrategies && typeof client.marketingStrategy.platformStrategies === "object"
          ? (client.marketingStrategy.platformStrategies as Record<string, { contentTypes?: string[] }>)
          : null;
      const strategyTypes = ps?.[platform]?.contentTypes;
      let effectiveFormat: string;
      if (typeof bodyPre.contentFormat === "string" && bodyPre.contentFormat.trim()) {
        effectiveFormat = formatForStorage(bodyPre.contentFormat);
      } else if (typeof bodyPre.contentType === "string" && bodyPre.contentType !== "post" && bodyPre.contentType.trim()) {
        effectiveFormat = formatForStorage(bodyPre.contentType);
      } else {
        effectiveFormat = assignContentFormat(platform, strategyTypes);
      }
      const title = typeof bodyPre.title === "string" && bodyPre.title.trim() ? bodyPre.title.trim() : "Draft";
      const caption = typeof bodyPre.caption === "string" ? bodyPre.caption : "";
      const contentStatus = scheduledFor ? "scheduled" : "draft";
      const compliance = checkPublishCompliance(client, caption, bodyPre.hashtags ?? [], {
        scheduledFor,
        status: contentStatus,
      });
      if (compliance.blocked) {
        return res.status(400).json({
          error: compliance.error,
          code: "COMPLIANCE_BLOCKED",
          complianceFlags: compliance.flags,
        });
      }
      const item = await prisma.contentItem.create({
        data: {
          clientId,
          contentType: effectiveFormat,
          platform,
          title,
          caption,
          contentTheme: "Brand story",
          hashtags: [],
          scheduledFor,
          status: contentStatus,
        },
      });
      await prisma.contentVersion.create({
        data: {
          contentItemId: item.id,
          version: 1,
          caption,
          title: item.title,
          cta: null,
          hashtags: [],
          editedBy: req.user.sub ?? req.user.id ?? "system",
          changeNote: "Blank draft",
        },
      });
      return res.status(201).json(item);
    }

    const agencyId = req.user.agencyId;
    const url = getServiceUrl("PLATFORM_SERVICE_URL", "http://localhost:4002");
    if (agencyId) {
      const now = new Date();
      const startOfMonth = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
      const contentThisMonth = await prisma.contentItem.count({
        where: { client: { agencyId }, createdAt: { gte: startOfMonth } },
      });
      const limitCheck = await checkContentLimit(agencyId, contentThisMonth + 1);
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
    const goal = body.goal ?? "engagement";
    const theme =
      body.contentTheme ??
      (Array.isArray(client.marketingStrategy?.contentThemes) ? client.marketingStrategy!.contentThemes[0] : "Brand story");
    const language = normalizeLanguageCode(
      body.language ?? (Array.isArray(client.languages) && client.languages.length > 0 ? client.languages[0] : "en"),
    );
    const brandKit = (typeof client.brandKit === "object" && client.brandKit) ? client.brandKit as Record<string, unknown> : {};
    const brandVoiceDna = (brandKit.voiceDna as { toneAttributes?: string[]; vocabulary?: { preferred?: string[]; avoid?: string[] } }) ?? null;

    const ps =
      client.marketingStrategy?.platformStrategies && typeof client.marketingStrategy.platformStrategies === "object"
        ? (client.marketingStrategy.platformStrategies as Record<string, { contentTypes?: string[] }>)
        : null;
    const strategyTypes = ps?.[platform]?.contentTypes;

    let effectiveFormat: string;
    if (typeof body.contentFormat === "string" && body.contentFormat.trim()) {
      effectiveFormat = formatForStorage(body.contentFormat);
    } else if (typeof body.contentType === "string" && body.contentType !== "post" && body.contentType.trim()) {
      effectiveFormat = formatForStorage(body.contentType);
    } else {
      effectiveFormat = assignContentFormat(platform, strategyTypes);
    }

    try {
      const stylePreset = await getOrCompileStyleLockPreset(clientId).catch(() => "");
      let generated = await generateContent({
        agencyId: req.user.agencyId ?? null,
        platform,
        contentFormat: effectiveFormat,
        contentTheme: theme,
        businessDescription: client.businessDescription,
        targetAudience: client.targetAudience,
        tone: client.brandTone ?? "professional",
        goal,
        keyMessages: Array.isArray(client.marketingStrategy?.keyMessages) ? client.marketingStrategy!.keyMessages : undefined,
        language,
        brandVoiceDna,
        stylePreset: stylePreset || undefined,
      });

      let voiceScore: number | undefined;
      let voiceNotes: string | undefined;

      if (brandVoiceDna) {
        try {
          const voiceResult = await checkVoiceAlignment({
            caption: generated.caption,
            brandVoiceDna,
            agencyId: req.user.agencyId ?? null,
          });
          voiceScore = voiceResult.score;
          voiceNotes = voiceResult.notes;

          if (voiceResult.score < 60) {
            const toneAttrs = brandVoiceDna.toneAttributes?.join(", ") ?? "professional";
            const preferred = brandVoiceDna.vocabulary?.preferred?.join(", ") ?? "";
            const avoid = brandVoiceDna.vocabulary?.avoid?.join(", ") ?? "";
            generated = await generateContent({
              agencyId: req.user.agencyId ?? null,
              platform,
              contentFormat: effectiveFormat,
              contentTheme: `CRITICAL: The content MUST use these tone attributes: ${toneAttrs}. ${preferred ? `Use these preferred words where natural: ${preferred}.` : ""} ${avoid ? `NEVER use: ${avoid}.` : ""} Theme: ${theme}`,
              businessDescription: client.businessDescription,
              targetAudience: client.targetAudience,
              tone: client.brandTone ?? "professional",
              goal,
              keyMessages: Array.isArray(client.marketingStrategy?.keyMessages) ? client.marketingStrategy!.keyMessages : undefined,
              language,
              brandVoiceDna,
              stylePreset: stylePreset || undefined,
            });

            const recheck = await checkVoiceAlignment({
              caption: generated.caption,
              brandVoiceDna,
              agencyId: req.user.agencyId ?? null,
            });
            voiceScore = recheck.score;
            voiceNotes = recheck.notes;
          }
        } catch (voiceErr) {
          svcLog.error("Voice check failed (non-fatal):", voiceErr);
        }
      }

      const commerceLinks: Array<{ productId: string; url: string; utmSource: string; utmMedium: string; utmCampaign: string }> | null = null;

      const scheduledFor = body.scheduledFor ? parseScheduledForInput(body.scheduledFor) ?? null : null;
      const contentStatus = scheduledFor ? "scheduled" : "draft";
      const compliance = checkPublishCompliance(client, generated.caption, generated.hashtags ?? [], {
        scheduledFor,
        status: contentStatus,
        language,
      });
      if (compliance.blocked) {
        if (agencyId) {
          await internalFetch(`${url}/internal/credits/refund`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ agencyId, amount: 1 }),
          }).catch(() => {});
        }
        return res.status(400).json({
          error: compliance.error,
          code: "COMPLIANCE_BLOCKED",
          complianceFlags: compliance.flags,
        });
      }
      const item = await prisma.contentItem.create({
        data: {
          clientId,
          contentType: effectiveFormat,
          platform,
          title: body.title ?? generated.title ?? theme,
          caption: generated.caption,
          contentTheme: theme,
          cta: generated.cta,
          hashtags: generated.hashtags ?? [],
          scheduledFor,
          status: contentStatus,
          commerceLinks: commerceLinks ? commerceLinks as any : undefined,
        },
      });

      await prisma.contentVersion.create({
        data: {
          contentItemId: item.id,
          version: 1,
          caption: generated.caption,
          title: item.title,
          cta: generated.cta,
          hashtags: generated.hashtags ?? [],
          editedBy: req.user.sub ?? req.user.id ?? "system",
          changeNote: "Initial AI generation",
        },
      });

      const webhookEvent = contentStatus === "scheduled" ? "content.scheduled" as const : "content.created" as const;
      dispatchWebhook(clientId, webhookEvent, { contentId: item.id, platform, status: contentStatus }).catch(() => {});

      if (agencyId) recordUsage(agencyId, "content");
      incrementClientSpent(clientId, 1);
      void (async () => {
        const { sendActionEmail, fetchUserById, getAppBase, buildAppLink, shouldSendContentGeneratedEmail } =
          await import("../lib/send-action-email");
        if (!shouldSendContentGeneratedEmail(req.user.sub, clientId, 1)) return;
        const creator = await fetchUserById(req.user.sub);
        if (!creator?.email) return;
        const appBase = await getAppBase();
        await sendActionEmail({
          slug: "content_generated",
          to: creator.email,
          variables: {
            name: creator.name || "there",
            brandName: client.businessName ?? "Brand",
            platform: platform,
            postCount: "1",
            studioUrl: buildAppLink(appBase, `/dashboard/${clientId}/studio`),
          },
        });
      })().catch(() => {});
      return res.status(201).json({
        ...item,
        ...(voiceScore !== undefined ? { voiceScore, voiceNotes } : {}),
        ...(compliance.flags.length ? { complianceFlags: compliance.flags } : {}),
      });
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
    svcLog.error("Content error:", e);
    const { status, body } = contentAiErrorPayload(e);
    return res.status(status).json(body);
  }
});

/**
 * Build a flat slot list from the strategy-driven multi-platform plan.
 *
 * Accepts EITHER:
 *   Legacy:  { platform, count, spreadDays }          → single-platform batch
 *   New:     { slots: [{ platform, postsPerWeek },...], spreadDays, useStrategy } → multi-platform
 *
 * Returns an ordered array of { platform, dayOffset, theme, contentFormat } ready for generation.
 */
function buildSlots(
  body: Record<string, unknown>,
  platformStrategies: Record<string, { postsPerWeek?: number; contentTypes?: string[] }> | null,
  themes: string[],
  spreadDays: number,
): { platform: string; dayOffset: number; theme: string; contentFormat: string }[] {
  type SlotDef = { platform: string; postsPerWeek: number };

  let slotDefs: SlotDef[];

  if (Array.isArray(body.slots) && body.slots.length > 0) {
    slotDefs = (body.slots as { platform?: string; postsPerWeek?: number }[])
      .filter((s) => typeof s.platform === "string" && s.platform)
      .map((s) => ({
        platform: s.platform as string,
        postsPerWeek: Math.max(1, Math.min(14, Number(s.postsPerWeek) || 3)),
      }));
  } else if (body.useStrategy && platformStrategies) {
    slotDefs = Object.entries(platformStrategies)
      .filter(([, v]) => typeof v.postsPerWeek === "number" && v.postsPerWeek > 0)
      .map(([p, v]) => ({ platform: p, postsPerWeek: v.postsPerWeek! }));
  } else {
    const platform = typeof body.platform === "string" ? body.platform : "instagram";
    const count = Math.min(Math.max(Number(body.count) || 5, 1), 30);
    slotDefs = [{ platform, postsPerWeek: count }];
  }

  if (slotDefs.length === 0) slotDefs = [{ platform: "instagram", postsPerWeek: 3 }];

  const weeks = Math.max(1, Math.ceil(spreadDays / 7));
  const raw: { platform: string; dayOffset: number; theme: string }[] = [];

  let themeIdx = 0;
  for (const { platform, postsPerWeek } of slotDefs) {
    for (let w = 0; w < weeks; w++) {
      for (let p = 0; p < postsPerWeek; p++) {
        const dayInWeek = postsPerWeek >= 7
          ? p % 7
          : Math.round((p / Math.max(postsPerWeek - 1, 1)) * 6);
        const dayOffset = w * 7 + dayInWeek;
        if (dayOffset >= spreadDays) continue;
        raw.push({ platform, dayOffset, theme: themes[themeIdx % themes.length] });
        themeIdx++;
      }
    }
  }

  raw.sort((a, b) => a.dayOffset - b.dayOffset || a.platform.localeCompare(b.platform));

  return raw.map((slot) => {
    const strategyTypes = platformStrategies?.[slot.platform]?.contentTypes;
    const contentFormat = assignContentFormat(slot.platform, strategyTypes);
    return { ...slot, contentFormat };
  });
}

export class ContentBatchError extends Error {
  status: number;
  code?: string;
  hint?: string;
  constructor(message: string, status = 500, code?: string, hint?: string) {
    super(message);
    this.status = status;
    this.code = code;
    this.hint = hint;
  }
}

/** Core batch generation logic (sync route + async worker). */
async function executeContentBatch(params: {
  clientId: string;
  agencyId: string | null;
  userId: string;
  body: Record<string, unknown>;
  creditsPreDeducted?: boolean;
  reservedCredits?: number;
}) {
  const { clientId, agencyId, userId, body, creditsPreDeducted, reservedCredits } = params;
  const client = await prisma.client.findFirst({
    where: { id: clientId },
    include: { marketingStrategy: true },
  });
  if (!client) throw new ContentBatchError("Client not found", 404);

  const spreadDays = Math.max(1, Math.min(90, Number(body.spreadDays) || 7));
  const themes =
    Array.isArray(client.marketingStrategy?.contentThemes) && client.marketingStrategy!.contentThemes.length > 0
      ? client.marketingStrategy!.contentThemes
      : ["Brand story", "Engagement", "Education", "Promotion", "Community"];
  const keyMessages = Array.isArray(client.marketingStrategy?.keyMessages) ? client.marketingStrategy!.keyMessages : [];
  const tone = client.brandTone ?? "professional";
  const batchLanguage = normalizeLanguageCode(
    (typeof body.language === "string" ? body.language : undefined) ??
      (Array.isArray(client.languages) && client.languages.length > 0 ? client.languages[0] : "en"),
  );
  const batchBrandKit = typeof client.brandKit === "object" && client.brandKit ? (client.brandKit as Record<string, unknown>) : {};
  const batchVoiceDna =
    (batchBrandKit.voiceDna as { toneAttributes?: string[]; vocabulary?: { preferred?: string[]; avoid?: string[] } }) ?? null;

  const platformStrategies =
    client.marketingStrategy?.platformStrategies && typeof client.marketingStrategy.platformStrategies === "object"
      ? (client.marketingStrategy.platformStrategies as Record<string, { postsPerWeek?: number; contentTypes?: string[] }>)
      : null;

  const autoGenerateMedia = body.autoGenerateMedia === true;
  const slots = buildSlots(body, platformStrategies, themes, spreadDays);
  const totalCount = Math.min(slots.length, 60);
  const slotsForBatch = slots.slice(0, totalCount);
  const estimatedMediaCredits = autoGenerateMedia ? estimateBatchMediaCredits(slotsForBatch).totalCredits : 0;
  const requiredPoolCredits = reservedCredits ?? totalCount + estimatedMediaCredits;

  const url = getServiceUrl("PLATFORM_SERVICE_URL", "http://localhost:4002");
  if (agencyId && !creditsPreDeducted) {
    const now = new Date();
    const startOfMonth = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
    const contentThisMonth = await prisma.contentItem.count({
      where: { client: { agencyId }, createdAt: { gte: startOfMonth } },
    });
    const limitCheck = await checkContentLimit(agencyId, contentThisMonth + totalCount);
    if (!limitCheck.allowed) throw new ContentBatchError(limitCheck.reason ?? "Content limit reached", 403);
    const checkRes = await internalFetch(`${url}/internal/credits/check`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ agencyId, required: requiredPoolCredits }),
    });
    const checkData = await checkRes.json();
    if (!checkData.allowed) {
      throw new ContentBatchError(
        checkData.reason ?? "Insufficient credits",
        402,
        "INSUFFICIENT_CREDITS",
        autoGenerateMedia
          ? `Batch needs ~${totalCount} content credit(s) plus ~${estimatedMediaCredits} for optional AI media (images/videos).`
          : undefined,
      );
    }
    const deductRes = await internalFetch(`${url}/internal/credits/deduct`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ agencyId, amount: requiredPoolCredits }),
    });
    if (!deductRes.ok) {
      throw new ContentBatchError(
        (await deductRes.json().catch(() => ({}))).error ?? "Insufficient credits",
        402,
        "INSUFFICIENT_CREDITS",
      );
    }
  }

  const created: Awaited<ReturnType<typeof prisma.contentItem.create>>[] = [];
  const startDate = new Date();
  startDate.setHours(10, 0, 0, 0);
  let mediaCreditsUsed = 0;
  const batchStylePreset = await getOrCompileStyleLockPreset(clientId).catch(() => "");
  const usedHooks: string[] = [];

  for (let i = 0; i < totalCount; i++) {
    const { platform, dayOffset, theme, contentFormat } = slotsForBatch[i];
    const storedFormat = formatForStorage(contentFormat);
    try {
      const scheduledFor = new Date(startDate);
      scheduledFor.setDate(startDate.getDate() + dayOffset);
      const generated = await generateContent({
        agencyId,
        platform,
        contentFormat: storedFormat,
        contentTheme: theme,
        businessDescription: client.businessDescription,
        targetAudience: client.targetAudience,
        tone,
        goal: "engagement",
        keyMessages: keyMessages.length > 0 ? keyMessages : undefined,
        language: batchLanguage,
        brandVoiceDna: batchVoiceDna,
        stylePreset: batchStylePreset || undefined,
        avoidHooks: usedHooks.length > 0 ? usedHooks : undefined,
        batchPosition: i,
      });

      const hookPhrase = extractHookPhrase(generated.caption);
      if (hookPhrase && !usedHooks.includes(hookPhrase)) usedHooks.push(hookPhrase);

      const batchScheduledFor = spreadDays > 0 ? scheduledFor : null;
      let item = await prisma.contentItem.create({
        data: {
          clientId,
          contentType: storedFormat,
          platform,
          title: generated.title ?? theme,
          caption: generated.caption,
          contentTheme: theme,
          cta: generated.cta,
          hashtags: generated.hashtags ?? [],
          scheduledFor: batchScheduledFor,
          status: batchScheduledFor ? "scheduled" : "draft",
        },
      });

      if (autoGenerateMedia) {
        const fmt = normalizeContentFormat(storedFormat);
        let imageUrl: string | null = null;
        let videoUrl: string | null = null;
        if (fmt === "image_post" || fmt === "carousel") {
          imageUrl = await generateCalendarAutoImage({
            clientId,
            agencyId,
            userId,
            platform,
            contentFormat: storedFormat,
            title: item.title,
            caption: generated.caption,
            theme,
            creditsPreDeducted: true,
          });
          if (imageUrl) mediaCreditsUsed += getCreditWeight("creatives_generate");
        } else if (fmt === "video" || fmt === "reel") {
          videoUrl = await generateCalendarAutoVideo({
            clientId,
            agencyId,
            userId,
            platform,
            contentFormat: storedFormat,
            title: item.title,
            caption: generated.caption,
            creditsPreDeducted: true,
          });
          if (videoUrl) mediaCreditsUsed += getCreditWeight("video_generate");
        }
        if (imageUrl || videoUrl) {
          item = await prisma.contentItem.update({
            where: { id: item.id },
            data: {
              ...(imageUrl ? { imageUrl } : {}),
              ...(videoUrl ? { videoUrl } : {}),
            },
          });
        }
      }

      created.push(item);
    } catch (itemErr) {
      svcLog.error(`Batch item ${i + 1}/${totalCount} failed:`, itemErr);
      break;
    }
  }

  const contentCreditsUsed = created.length;
  const totalCreditsUsed = contentCreditsUsed + mediaCreditsUsed;
  const refundAmount = requiredPoolCredits - totalCreditsUsed;

  if (created.length === 0) {
    if (agencyId) {
      await internalFetch(`${url}/internal/credits/refund`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ agencyId, amount: requiredPoolCredits }),
      }).catch(() => {});
    }
    throw new ContentBatchError("Failed to generate any content", 500, "BATCH_EMPTY");
  }

  if (agencyId && refundAmount > 0) {
    await internalFetch(`${url}/internal/credits/refund`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ agencyId, amount: refundAmount }),
    }).catch(() => {});
  }

  if (agencyId) recordUsage(agencyId, "content_batch", created.length);
  incrementClientSpent(clientId, created.length);
  void (async () => {
    const { sendActionEmail, fetchUserById, getAppBase, buildAppLink, shouldSendContentGeneratedEmail } =
      await import("../lib/send-action-email");
    if (!shouldSendContentGeneratedEmail(userId, clientId, created.length)) return;
    const creator = await fetchUserById(userId);
    if (!creator?.email) return;
    const appBase = await getAppBase();
    const platforms = [...new Set(created.map((c) => c.platform))].join(", ");
    await sendActionEmail({
      slug: "content_generated",
      to: creator.email,
      variables: {
        name: creator.name || "there",
        brandName: client.businessName ?? "Brand",
        platform: platforms || "social",
        postCount: String(created.length),
        studioUrl: buildAppLink(appBase, `/dashboard/${clientId}/studio`),
      },
    });
  })().catch(() => {});

  return created;
}

/** POST /clients/:clientId/content/batch — agency only; supports multi-platform strategy-driven generation */
router.post("/batch", aiRateLimit("content_batch"), async (req: any, res) => {
  extendRequestTimeout(req, 600_000);
  if (!canEditAsAgency(req.user)) return res.status(403).json({ error: "Only agency editors can generate batch content" });
  try {
    const { clientId } = req.params;
    const allowed = await canAccessClient(req.user, clientId);
    if (!allowed) return res.status(404).json({ error: "Client not found" });

    const created = await executeContentBatch({
      clientId,
      agencyId: req.user.agencyId ?? null,
      userId: req.user.sub ?? req.user.id ?? "system",
      body: req.body ?? {},
    });
    return res.status(201).json(created);
  } catch (e) {
    if (e instanceof ContentBatchError) {
      return res.status(e.status).json({ error: e.message, code: e.code, hint: e.hint });
    }
    svcLog.error("Batch content error:", e);
    const { status, body } = contentAiErrorPayload(e);
    return res.status(status).json(body);
  }
});

/** POST /clients/:clientId/content/batch-async — queue job; poll GET /jobs/:jobId */
router.post("/batch-async", aiRateLimit("content_batch"), async (req: any, res) => {
  if (!canEditAsAgency(req.user)) return res.status(403).json({ error: "Only agency editors can generate batch content" });
  const { clientId } = req.params;
  const allowed = await canAccessClient(req.user, clientId);
  if (!allowed) return res.status(404).json({ error: "Client not found" });

  const body = req.body ?? {};
  const agencyId = req.user.agencyId ?? null;
  let creditCost = 0;

  try {
    const client = await prisma.client.findFirst({
      where: { id: clientId },
      include: { marketingStrategy: true },
    });
    if (!client) return res.status(404).json({ error: "Client not found" });

    const spreadDays = Math.max(1, Math.min(90, Number(body.spreadDays) || 7));
    const themes =
      Array.isArray(client.marketingStrategy?.contentThemes) && client.marketingStrategy!.contentThemes.length > 0
        ? client.marketingStrategy!.contentThemes
        : ["Brand story", "Engagement", "Education", "Promotion", "Community"];
    const platformStrategies =
      client.marketingStrategy?.platformStrategies && typeof client.marketingStrategy.platformStrategies === "object"
        ? (client.marketingStrategy.platformStrategies as Record<string, { postsPerWeek?: number; contentTypes?: string[] }>)
        : null;
    const autoGenerateMedia = body.autoGenerateMedia === true;
    const slots = buildSlots(body, platformStrategies, themes, spreadDays);
    const totalCount = Math.min(slots.length, 60);
    const estimatedMediaCredits = autoGenerateMedia ? estimateBatchMediaCredits(slots.slice(0, totalCount)).totalCredits : 0;
    creditCost = totalCount + estimatedMediaCredits;

    if (agencyId) {
      const now = new Date();
      const startOfMonth = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
      const contentThisMonth = await prisma.contentItem.count({
        where: { client: { agencyId }, createdAt: { gte: startOfMonth } },
      });
      const limitCheck = await checkContentLimit(agencyId, contentThisMonth + totalCount);
      if (!limitCheck.allowed) return res.status(403).json({ error: limitCheck.reason });

      const url = getServiceUrl("PLATFORM_SERVICE_URL", "http://localhost:4002");
      const checkRes = await internalFetch(`${url}/internal/credits/check`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ agencyId, required: creditCost }),
      });
      const checkData = await checkRes.json();
      if (!checkData.allowed) {
        return res.status(402).json({
          error: checkData.reason ?? "Insufficient credits",
          hint: autoGenerateMedia
            ? `Batch needs ~${totalCount} content credit(s) plus ~${estimatedMediaCredits} for optional AI media (images/videos).`
            : undefined,
        });
      }
      const deductRes = await internalFetch(`${url}/internal/credits/deduct`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ agencyId, amount: creditCost }),
      });
      if (!deductRes.ok) {
        return res.status(402).json({ error: (await deductRes.json().catch(() => ({}))).error ?? "Insufficient credits" });
      }
    }
  } catch (e) {
    svcLog.error("[content/batch-async] preflight failed:", e);
    return res.status(503).json({ error: "Could not start batch generation. Please try again." });
  }

  try {
    const job = await prisma.contentBatchJob.create({
      data: {
        clientId,
        agencyId,
        createdByUserId: req.user.sub,
        status: "pending",
        requestBody: body,
        creditCost,
      },
    });

    void enqueueContentBatchJob(job.id, () => runContentBatchJobWorker(job.id));
    return res.status(202).json({ jobId: job.id, status: "pending" });
  } catch (e) {
    svcLog.error("[content/batch-async] job create failed:", e);
    if (agencyId && creditCost > 0) {
      await refundCredits(agencyId, creditCost).catch(() => {});
    }
    return res.status(503).json({ error: "Could not start batch generation. Please try again." });
  }
});

/** GET /clients/:clientId/content/jobs/:jobId — poll async content batch job */
router.get("/jobs/:jobId", async (req: any, res) => {
  if (!isAgencyUser(req.user)) return res.status(403).json({ error: "Forbidden" });
  const allowed = await canAccessClient(req.user, req.params.clientId);
  if (!allowed) return res.status(403).json({ error: "Forbidden" });

  const job = await prisma.contentBatchJob.findFirst({
    where: { id: req.params.jobId, clientId: req.params.clientId },
  });
  if (!job) return res.status(404).json({ error: "Job not found" });

  return res.json({
    id: job.id,
    status: job.status,
    createdCount: job.createdCount,
    errorMessage: job.errorMessage,
    errorCode: job.errorCode,
    createdAt: job.createdAt,
    updatedAt: job.updatedAt,
  });
});

export async function runContentBatchJobWorker(jobId: string): Promise<void> {
  const job = await prisma.contentBatchJob.findUnique({ where: { id: jobId } });
  if (!job || job.status !== "pending") return;

  await prisma.contentBatchJob.update({
    where: { id: jobId },
    data: { status: "processing" },
  });

  const body =
    job.requestBody && typeof job.requestBody === "object" && !Array.isArray(job.requestBody)
      ? (job.requestBody as Record<string, unknown>)
      : {};

  try {
    const created = await executeContentBatch({
      clientId: job.clientId,
      agencyId: job.agencyId,
      userId: job.createdByUserId ?? "system",
      body,
      creditsPreDeducted: job.creditCost > 0,
      reservedCredits: job.creditCost,
    });
    await prisma.contentBatchJob.update({
      where: { id: jobId },
      data: { status: "completed", createdCount: created.length, errorMessage: null, errorCode: null },
    });
  } catch (e) {
    const err = e instanceof ContentBatchError ? e : null;
    await prisma.contentBatchJob.update({
      where: { id: jobId },
      data: {
        status: "failed",
        errorMessage: err?.message ?? (e instanceof Error ? e.message : "Batch generation failed"),
        errorCode: err?.code ?? "BATCH_ERROR",
      },
    });
  }
}

/** POST /clients/:clientId/content/lean-generate — simple prompt + style-lock + optional trends */
router.post("/lean-generate", aiRateLimit("content"), async (req: any, res) => {
  if (!canEditAsAgency(req.user)) return res.status(403).json({ error: "Only agency editors can generate content" });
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
    const userPrompt = typeof body.prompt === "string" ? body.prompt.trim() : "";
    if (!userPrompt) return res.status(400).json({ error: "prompt is required" });
    const platform = typeof body.platform === "string" ? body.platform : "instagram";
    const language = normalizeLanguageCode(
      body.language ?? (Array.isArray(client.languages) && client.languages.length > 0 ? client.languages[0] : "en"),
    );
    const goal = typeof body.goal === "string" ? body.goal : "engagement";
    const autoGenerateMedia = body.autoGenerateMedia === true;
    const selectedTrendTags = Array.isArray(body.selectedTrendTags) ? (body.selectedTrendTags as string[]) : undefined;
    const optimizeForTrends = body.optimizeForTrends === true;
    const mediaCreditEstimate = autoGenerateMedia ? Math.max(getCreditWeight("creatives_generate"), getCreditWeight("video_generate")) : 0;

    const agencyId = req.user.agencyId;
    const url = getServiceUrl("PLATFORM_SERVICE_URL", "http://localhost:4002");
    if (agencyId) {
      const now = new Date();
      const startOfMonth = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
      const contentThisMonth = await prisma.contentItem.count({
        where: { client: { agencyId }, createdAt: { gte: startOfMonth } },
      });
      const limitCheck = await checkContentLimit(agencyId, contentThisMonth + 1);
      if (!limitCheck.allowed) return res.status(403).json({ error: limitCheck.reason });
      const checkRes = await internalFetch(`${url}/internal/credits/check`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ agencyId, required: 1 + mediaCreditEstimate }),
      });
      const checkData = await checkRes.json();
      if (!checkData.allowed) return res.status(402).json({ error: checkData.reason ?? "Insufficient credits" });
      const deductRes = await internalFetch(`${url}/internal/credits/deduct`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ agencyId, amount: 1 + mediaCreditEstimate }),
      });
      if (!deductRes.ok) return res.status(402).json({ error: (await deductRes.json().catch(() => ({}))).error ?? "Insufficient credits" });
    }

    const brandKit = (typeof client.brandKit === "object" && client.brandKit) ? client.brandKit as Record<string, unknown> : {};
    const brandVoiceDna = (brandKit.voiceDna as { toneAttributes?: string[]; vocabulary?: { preferred?: string[]; avoid?: string[] } }) ?? null;

    const ps =
      client.marketingStrategy?.platformStrategies && typeof client.marketingStrategy.platformStrategies === "object"
        ? (client.marketingStrategy.platformStrategies as Record<string, { contentTypes?: string[] }>)
        : null;
    const strategyTypes = ps?.[platform]?.contentTypes;
    const effectiveFormat = assignContentFormat(platform, strategyTypes);

    let trendContext = "";
    if (optimizeForTrends || (selectedTrendTags?.length ?? 0) > 0) {
      const tags = await fetchTrendTagsForClient(clientId, platform);
      trendContext = resolveTrendContext(tags, selectedTrendTags, optimizeForTrends);
    }

    const stylePreset = await getOrCompileStyleLockPreset(clientId).catch(() => "");

    const generated = await generateContent({
      agencyId: req.user.agencyId ?? null,
      platform,
      contentFormat: effectiveFormat,
      contentTheme: userPrompt,
      businessDescription: client.businessDescription,
      targetAudience: client.targetAudience,
      tone: client.brandTone ?? "professional",
      goal,
      keyMessages: Array.isArray(client.marketingStrategy?.keyMessages) ? client.marketingStrategy!.keyMessages : undefined,
      language,
      brandVoiceDna,
      stylePreset: stylePreset || undefined,
      trendContext: trendContext || undefined,
    });

    let voiceScore: number | undefined;
    let voiceNotes: string | undefined;
    if (brandVoiceDna) {
      try {
        const voiceResult = await checkVoiceAlignment({
          caption: generated.caption,
          brandVoiceDna,
          agencyId: req.user.agencyId ?? null,
        });
        voiceScore = voiceResult.score;
        voiceNotes = voiceResult.notes;
      } catch (voiceErr) {
        svcLog.error("Voice check failed (lean):", voiceErr);
      }
    }

    const item = await prisma.contentItem.create({
      data: {
        clientId,
        contentType: effectiveFormat,
        platform,
        title: body.title ?? generated.title ?? userPrompt.slice(0, 80),
        caption: generated.caption,
        contentTheme: userPrompt,
        cta: generated.cta,
        hashtags: generated.hashtags ?? [],
        scheduledFor: null,
        status: "draft",
      },
    });
    await prisma.contentVersion.create({
      data: {
        contentItemId: item.id,
        version: 1,
        caption: generated.caption,
        title: item.title,
        cta: generated.cta,
        hashtags: generated.hashtags ?? [],
        editedBy: req.user.sub ?? req.user.id ?? "system",
        changeNote: "Lean AI generation",
      },
    });

    let imageUrl: string | null = null;
    let videoUrl: string | null = null;
    if (autoGenerateMedia) {
      const uid = req.user.sub ?? req.user.id ?? "system";
      const fmt = normalizeContentFormat(effectiveFormat);
      if (fmt === "image_post" || fmt === "carousel" || generated.mediaType === "image") {
        imageUrl = await generateCalendarAutoImage({
          clientId,
          agencyId: req.user.agencyId ?? null,
          userId: uid,
          platform,
          contentFormat: effectiveFormat,
          title: item.title,
          caption: generated.caption,
          theme: userPrompt,
          creditsPreDeducted: true,
        });
      } else if (fmt === "video" || fmt === "reel" || generated.mediaType === "video") {
        videoUrl = await generateCalendarAutoVideo({
          clientId,
          agencyId: req.user.agencyId ?? null,
          userId: uid,
          platform,
          contentFormat: effectiveFormat,
          title: item.title,
          caption: generated.caption,
          creditsPreDeducted: true,
        });
      }
      if (imageUrl || videoUrl) {
        await prisma.contentItem.update({
          where: { id: item.id },
          data: {
            ...(imageUrl ? { imageUrl } : {}),
            ...(videoUrl ? { videoUrl } : {}),
          },
        });
      } else if (agencyId && mediaCreditEstimate > 0) {
        await internalFetch(`${url}/internal/credits/refund`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ agencyId, amount: mediaCreditEstimate }),
        }).catch(() => {});
      }
    }

    if (agencyId) recordUsage(agencyId, "content");
    incrementClientSpent(clientId, 1);
    return res.status(201).json({
      ...item,
      imageUrl: imageUrl ?? undefined,
      videoUrl: videoUrl ?? undefined,
      voiceScore,
      voiceNotes,
      trendContext: trendContext || undefined,
    });
  } catch (e) {
    if (req.user?.agencyId) {
      const url = getServiceUrl("PLATFORM_SERVICE_URL", "http://localhost:4002");
      const mediaRefund = req.body?.autoGenerateMedia ? Math.max(getCreditWeight("creatives_generate"), getCreditWeight("video_generate")) : 0;
      await internalFetch(`${url}/internal/credits/refund`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ agencyId: req.user.agencyId, amount: 1 + mediaRefund }),
      }).catch(() => {});
    }
    svcLog.error("Lean content error:", e);
    const { status, body } = contentAiErrorPayload(e);
    return res.status(status).json(body);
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
  if (body.restore === true || body.deletedAt === null) {
    data.deletedAt = null;
  }
  if (typeof body.recurrenceRule === "string") {
    const rr = body.recurrenceRule.trim().slice(0, 64).toLowerCase();
    data.recurrenceRule = ["weekly", "biweekly", "monthly"].includes(rr) ? rr : null;
  }
  if (body.scheduledFor !== undefined) {
    const rawSchedule = body.scheduledFor;
    const wantsSchedule =
      rawSchedule !== null &&
      rawSchedule !== "" &&
      (typeof rawSchedule !== "string" || rawSchedule.trim() !== "");
    if (!wantsSchedule) {
      data.scheduledFor = null;
    } else {
      const parsed = parseScheduledForInput(rawSchedule);
      if (!parsed) {
        return res.status(400).json({
          error: "Invalid scheduledFor. Use ISO 8601 datetime or YYYY-MM-DD (local noon).",
        });
      }
      data.scheduledFor = parsed;
    }
    if (wantsSchedule && !body.status) data.status = "scheduled";
  }
  if (body.status !== undefined) data.status = body.status;
  if (body.posted === true) {
    data.posted = true;
    data.postedAt = new Date();
    data.status = "published";
  }
  if (body.caption !== undefined) data.caption = body.caption;
  if (body.title !== undefined) data.title = body.title;
  if (body.imageUrl !== undefined) {
    let imageUrl = body.imageUrl ?? null;
    if (typeof imageUrl === "string" && imageUrl.startsWith("data:")) {
      try {
        const publicized = await ensurePublicMediaUrl(imageUrl, { folder: "content" });
        if (publicized && isPublicMediaUrl(publicized)) {
          imageUrl = publicized;
        } else {
          return res.status(400).json({
            error:
              "Image could not be saved to public storage (S3 not configured or upload failed). " +
              "Set AWS S3 bucket in Admin → Storage, then try again.",
          });
        }
      } catch (persistErr) {
        svcLog.warn("[content/patch] data-URI persist failed:", persistErr instanceof Error ? persistErr.message : persistErr);
        return res.status(400).json({
          error:
            "Image could not be saved to public storage. Configure Admin → Storage (S3 bucket), then try again.",
        });
      }
    }
    data.imageUrl = imageUrl;
  }
  if (body.videoUrl !== undefined) {
    let videoUrl = body.videoUrl ?? null;
    if (typeof videoUrl === "string" && videoUrl.startsWith("data:")) {
      try {
        const publicized = await ensurePublicMediaUrl(videoUrl, { folder: "content" });
        if (publicized && isPublicMediaUrl(publicized)) {
          videoUrl = publicized;
        } else {
          return res.status(400).json({
            error:
              "Video could not be saved to public storage (S3 not configured or upload failed). " +
              "Set AWS S3 bucket in Admin → Storage, then try again.",
          });
        }
      } catch (persistErr) {
        svcLog.warn("[content/patch] video data-URI persist failed:", persistErr instanceof Error ? persistErr.message : persistErr);
        return res.status(400).json({
          error:
            "Video could not be saved to public storage. Configure Admin → Storage (S3 bucket), then try again.",
        });
      }
    }
    data.videoUrl = videoUrl;
  }
  if (body.publishError !== undefined) {
    data.publishError = body.publishError ? String(body.publishError).slice(0, 20000) : null;
  }
  if (body.preferredSocialConnectionId !== undefined) {
    const psc = body.preferredSocialConnectionId;
    data.preferredSocialConnectionId =
      typeof psc === "string" && psc.trim() ? psc.trim() : null;
  }

  const isRestore = !!(body.restore === true || body.deletedAt === null);
  const where: Record<string, unknown> = { id: contentId, clientId };
  if (!isRestore) where.deletedAt = null;

  const existingForPatch = await prisma.contentItem.findFirst({
    where: where as Record<string, unknown>,
    select: { platform: true, caption: true, scheduledFor: true, status: true, hashtags: true },
  });
  const scheduleConcern =
    (body.scheduledFor !== undefined && body.scheduledFor) ||
    (existingForPatch &&
      existingForPatch.scheduledFor &&
      ["scheduled", "approved"].includes(String(existingForPatch.status)));
  if (existingForPatch && scheduleConcern) {
    const captionCheck =
      typeof body.caption === "string" ? body.caption : existingForPatch.caption ?? "";
    const capErr = captionExceedsPlatformLimit(existingForPatch.platform ?? "", captionCheck);
    if (capErr) return res.status(400).json({ error: capErr });

    const clientRow = await prisma.client.findUnique({
      where: { id: clientId },
      select: {
        businessLocation: true,
        targetGeographies: true,
        industry: true,
        languages: true,
      },
    });
    if (clientRow) {
      const nextSchedule =
        body.scheduledFor !== undefined
          ? body.scheduledFor
            ? parseScheduledForInput(body.scheduledFor)
            : null
          : existingForPatch.scheduledFor;
      const nextStatus =
        typeof body.status === "string"
          ? body.status
          : existingForPatch.status ?? undefined;
      const nextHashtags =
        body.hashtags !== undefined ? body.hashtags : existingForPatch.hashtags;
      const compliance = checkPublishCompliance(clientRow, captionCheck, nextHashtags, {
        scheduledFor: nextSchedule,
        status: nextStatus,
        language: typeof body.language === "string" ? body.language : undefined,
      });
      if (compliance.blocked) {
        return res.status(400).json({
          error: compliance.error,
          code: "COMPLIANCE_BLOCKED",
          complianceFlags: compliance.flags,
        });
      }
    }
  }

  const updated = await prisma.contentItem.updateMany({
    where: where as any,
    data: data as any,
  });
  if (updated.count === 0) return res.status(404).json({ error: "Content not found" });

  const item = await prisma.contentItem.findUnique({ where: { id: contentId } });

  const hasContentChange = body.caption !== undefined || body.title !== undefined ||
    body.imageUrl !== undefined || body.videoUrl !== undefined;
  if (hasContentChange && item) {
    const lastVersion = await prisma.contentVersion.findFirst({
      where: { contentItemId: contentId },
      orderBy: { version: "desc" },
      select: { version: true },
    });
    await prisma.contentVersion.create({
      data: {
        contentItemId: contentId,
        version: (lastVersion?.version ?? 0) + 1,
        caption: item.caption,
        title: item.title,
        imageUrl: item.imageUrl,
        videoUrl: item.videoUrl,
        cta: item.cta,
        hashtags: item.hashtags,
        editedBy: req.user.sub ?? req.user.id ?? "system",
        changeNote: body.changeNote ?? null,
      },
    });
  }

  return res.json(item);
});

/** GET /clients/:clientId/content/:contentId/suggest-image-prompt — returns optimized AI image prompt */
router.get("/:contentId/suggest-image-prompt", async (req: any, res) => {
  const { clientId, contentId } = req.params;
  const allowed = await canAccessClient(req.user, clientId);
  if (!allowed) return res.status(404).json({ error: "Client not found" });

  const item = await prisma.contentItem.findFirst({
    where: { id: contentId, clientId, deletedAt: null },
    select: { title: true, caption: true, contentTheme: true, platform: true, contentType: true },
  });
  if (!item) return res.status(404).json({ error: "Content not found" });

  const client = await prisma.client.findUnique({
    where: { id: clientId },
    select: { businessName: true, industry: true, brandTone: true, businessDescription: true },
  });

  const suggestedPrompt = buildOptimizedImagePromptFromPost({
    title: item.title,
    caption: item.caption,
    theme: item.contentTheme ?? undefined,
    platform: item.platform,
    contentFormat: item.contentType,
    businessName: client?.businessName ?? undefined,
    industry: client?.industry ?? undefined,
    businessDescription: client?.businessDescription ?? undefined,
    brandTone: client?.brandTone ?? undefined,
  });

  return res.json({ suggestedPrompt });
});

/** GET /clients/:clientId/content/:contentId/versions — caption history */
router.get("/:contentId/versions", async (req: any, res) => {
  const { clientId, contentId } = req.params;
  const allowed = await canAccessClient(req.user, clientId);
  if (!allowed) return res.status(404).json({ error: "Client not found" });

  const item = await prisma.contentItem.findFirst({
    where: { id: contentId, clientId, deletedAt: null },
    select: { caption: true, title: true },
  });
  if (!item) return res.status(404).json({ error: "Content not found" });

  const versions = await prisma.contentVersion.findMany({
    where: { contentItemId: contentId },
    orderBy: { version: "desc" },
    take: 20,
    select: { version: true, caption: true, title: true, editedBy: true, changeNote: true, createdAt: true },
  });

  return res.json({ current: item, versions });
});

/** POST /clients/:clientId/content/:contentId/rewrite — AI caption rewrite */
router.post("/:contentId/rewrite", aiRateLimit("content"), async (req: any, res) => {
  if (!canEditAsAgency(req.user)) return res.status(403).json({ error: "Only agency editors can rewrite content" });
  const { clientId, contentId } = req.params;
  const allowed = await canAccessClient(req.user, clientId);
  if (!allowed) return res.status(404).json({ error: "Client not found" });

  const item = await prisma.contentItem.findFirst({
    where: { id: contentId, clientId, deletedAt: null },
  });
  if (!item) return res.status(404).json({ error: "Content not found" });

  const brandRow = await prisma.client.findUnique({
    where: { id: clientId },
    select: { brandKit: true, brandTone: true, businessName: true, industry: true },
  });
  const kit =
    typeof brandRow?.brandKit === "object" && brandRow?.brandKit
      ? (brandRow.brandKit as Record<string, unknown>)
      : {};
  const voiceDna = kit.voiceDna as Record<string, unknown> | undefined;

  const styleRaw = String(req.body?.style ?? "shorter")
    .toLowerCase()
    .replace(/\s+/g, "_");
  const styleMap: Record<string, string> = {
    shorter: "Rewrite to be noticeably shorter and tighter. Remove fluff; keep core message.",
    punchier: "Rewrite with bolder hooks, tighter sentences, more energy — still fits the platform tone.",
    add_cta: "Rewrite so it ends with a clear, actionable call-to-action.",
    localize:
      "Rewrite to feel warmer and more locally rooted (avoid naming specific cities unless in original).",
    cta: "Rewrite so it ends with a clear, actionable call-to-action.",
  };
  const directive = styleMap[styleRaw] ?? styleMap.shorter;

  const agencyId: string | null = req.user.agencyId ?? null;
  const creditCost = getCreditWeight("content");
  if (agencyId) {
    const creditCheck = await checkCreditsAndDeduct(agencyId, creditCost);
    if (!creditCheck.allowed) return res.status(402).json({ error: creditCheck.reason ?? "Insufficient credits" });
  }

  const voiceBlock =
    voiceDna &&
    `\nHonor this brand voice where possible:\n${JSON.stringify(voiceDna).slice(0, 3500)}\nOtherwise match brand tone hints: ${brandRow?.brandTone ?? "professional"}`;

  const prompt = `You are a senior social copywriter for "${brandRow?.businessName ?? "this brand"}" (${brandRow?.industry ?? ""}).
${directive}
Platform: ${item.platform}. Content theme: ${item.contentTheme}.
Original caption:
"""
${item.caption.slice(0, 8000)}
"""
${voiceBlock ?? ""}

Return ONLY valid JSON: { "caption": "<publish-ready rewritten caption>", "hashtags": string[], "cta": string }`;

  try {
    const response = await runWithAiFallback(req.user.agencyId ?? null, "content", async ({ client: ai, model }) =>
      ai.messages.create({
        model,
        max_tokens: 3500,
        messages: [{ role: "user", content: prompt }],
      }),
    );

    const responseText = response.content?.[0]?.type === "text" ? (response.content[0].text ?? "") : "";
    const jsonMatch = responseText.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      if (agencyId) await refundCredits(agencyId, creditCost).catch(() => {});
      return res.status(500).json({ error: "Could not parse AI rewrite response" });
    }
    const parsed = JSON.parse(jsonMatch[0]) as { caption?: string; hashtags?: string[]; cta?: string };
    const caption = typeof parsed.caption === "string" ? parsed.caption.trim() : "";
    if (!caption) {
      if (agencyId) await refundCredits(agencyId, creditCost).catch(() => {});
      return res.status(500).json({ error: "Empty rewrite from AI" });
    }

    if (agencyId) {
      recordUsage(agencyId, "content_items");
      incrementClientSpent(clientId, creditCost);
    }

    return res.json({
      caption,
      hashtags: Array.isArray(parsed.hashtags) ? parsed.hashtags : [],
      cta: typeof parsed.cta === "string" ? parsed.cta : item.cta,
    });
  } catch (e) {
    if (agencyId) await refundCredits(agencyId, creditCost).catch(() => {});
    svcLog.error("Content rewrite error:", e);
    if (e instanceof AiConfigError) {
      return res.status(503).json({
        error: "AI not configured. Set keys or configure AI in API Settings.",
        code: "AI_NOT_CONFIGURED",
      });
    }
    const { status, body } = contentAiErrorPayload(e);
    return res.status(status).json(body);
  }
});

/** DELETE /clients/:clientId/content/:contentId — agency editors only */
router.delete("/:contentId", async (req: any, res) => {
  if (!canEditAsAgency(req.user)) return res.status(403).json({ error: "Only agency editors can delete content" });
  const { clientId, contentId } = req.params;
  const allowed = await canAccessClient(req.user, clientId);
  if (!allowed) return res.status(404).json({ error: "Client not found" });

  const existing = await prisma.contentItem.findFirst({
    where: { id: contentId, clientId, deletedAt: null },
    select: { id: true },
  });
  if (!existing) return res.status(404).json({ error: "Content not found" });
  await prisma.contentItem.updateMany({
    where: { id: contentId, clientId, deletedAt: null },
    data: { deletedAt: new Date() },
  });
  return res.json({ success: true, soft: true });
});

export { router as contentRoutes };
