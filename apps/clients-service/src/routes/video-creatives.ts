import { Router } from "express";
import { prisma } from "../lib/db";
import { canAccessClient, canUploadCreatives, isAgencyUser, canEditAsAgency } from "../lib/access";
import { aiRateLimit } from "../middleware/ai-rate-limit";
import {
  checkCreditsAndDeduct,
  fetchVideoPolicy,
  incrementClientSpent,
  recordUsage,
  refundCredits,
} from "../lib/plan-limits-check";
import { getCreditWeight } from "../lib/credit-weights";
import { generateClientVideo } from "../lib/video-generate";
import { persistPublicMediaBuffer } from "../lib/storage-public";
import { enqueueVideoJob } from "../lib/job-queue";
import { appendVideoStyleToPrompt } from "../lib/style-lock-compiler";
import { asBrandKit } from "../types/brand-kit";

const router = Router({ mergeParams: true });

function clampDuration(n: unknown, maxSec: number): number {
  const x = typeof n === "number" ? n : parseInt(String(n ?? "5"), 10);
  if (!Number.isFinite(x)) return Math.max(2, Math.min(5, maxSec));
  return Math.max(2, Math.min(Math.min(8, maxSec), Math.floor(x)));
}

export interface VideoGenContext {
  clientId: string;
  agencyId: string;
  userId: string;
  prompt: string;
  aspectRatio: "16:9" | "9:16";
  durationSeconds: number;
  referenceImage?: { base64: string; mimeType: string };
  name?: string | null;
  /** When true, caller already deducted credits — skip per-item deduction/refund. */
  skipCredits?: boolean;
}

/** Provider names and raw provider errors stay in server logs, never in user-facing messages. */
const videoUnavailableMessage = (refunded: boolean): string =>
  `AI video generation is unavailable right now.${refunded ? " Your credits were refunded." : ""} Please try again later.`;

export async function executeVideoGeneration(ctx: VideoGenContext): Promise<{
  creative: { id: string; url: string | null; type: string; name: string | null; source: string };
  billingMode: string;
}> {
  const policy = await fetchVideoPolicy(ctx.agencyId);
  if (!policy || !policy.allowed) {
    throw Object.assign(new Error(policy?.reason ?? "Video generation not allowed"), { status: 403 });
  }

  const trialMax = policy.trialMaxSeconds ?? 5;
  const maxDur =
    policy.mode === "trial" ? Math.min(trialMax, 8) : 8;
  const durationSeconds = clampDuration(ctx.durationSeconds, maxDur);
  const creditCost = getCreditWeight("video_generate");

  let deducted = 0;
  if (policy.mode === "addon" && !ctx.skipCredits) {
    const check = await checkCreditsAndDeduct(ctx.agencyId, creditCost);
    if (!check.allowed) {
      throw Object.assign(new Error(check.reason ?? "Insufficient credits"), { status: 402 });
    }
    deducted = creditCost;
  }

  const clientRow = await prisma.client.findUnique({
    where: { id: ctx.clientId },
    select: { brandKit: true },
  });
  const videoPrompt = appendVideoStyleToPrompt(ctx.prompt, asBrandKit(clientRow?.brandKit ?? null));

  let result: { buffer: Buffer; source: "ltx" | "wan" | "muse" } | null;
  try {
    result = await generateClientVideo({
      agencyId: ctx.agencyId,
      prompt: videoPrompt,
      aspectRatio: ctx.aspectRatio,
      durationSeconds,
      referenceImage: ctx.referenceImage,
    });
  } catch (e) {
    if (deducted > 0) refundCredits(ctx.agencyId, deducted).catch(() => {});
    console.error("[video-gen] provider error:", e instanceof Error ? e.message : e);
    throw Object.assign(new Error(videoUnavailableMessage(deducted > 0)), { status: 502 });
  }

  if (!result) {
    if (deducted > 0) refundCredits(ctx.agencyId, deducted).catch(() => {});
    throw Object.assign(new Error(videoUnavailableMessage(deducted > 0)), { status: 503 });
  }

  let url: string;
  let fileKey: string;
  try {
    const persisted = await persistPublicMediaBuffer(result.buffer, {
      contentType: "video/mp4",
      fileExt: ".mp4",
      folder: "generated-video",
    });
    url = persisted.url;
    fileKey = persisted.fileKey;
  } catch (e) {
    if (deducted > 0) refundCredits(ctx.agencyId, deducted).catch(() => {});
    throw Object.assign(new Error("Could not store video. Configure S3 or uploads."), { status: 503 });
  }

  const creative = await prisma.creative.create({
    data: {
      clientId: ctx.clientId,
      name:
        ctx.name?.trim() ||
        `Video: ${ctx.prompt.slice(0, 45)}${ctx.prompt.length > 45 ? "…" : ""}`,
      type: "video",
      url,
      fileKey,
      uploadedBy: ctx.userId,
    },
  });

  if (policy.mode === "trial") {
    recordUsage(ctx.agencyId, "video_generate_trial");
  } else if (policy.mode === "addon") {
    recordUsage(ctx.agencyId, "video_generate");
    incrementClientSpent(ctx.clientId, creditCost);
  } else if (policy.mode === "included") {
    recordUsage(ctx.agencyId, "video_generate");
  } else if (policy.mode === "exempt") {
    recordUsage(ctx.agencyId, "video_generate_exempt");
  }

  return {
    creative: {
      id: creative.id,
      url: creative.url,
      type: creative.type,
      name: creative.name,
      source: result.source,
    },
    billingMode: policy.mode ?? "unknown",
  };
}

/** POST /clients/:clientId/creatives/video/generate — sync generation (Phase 1–2). */
router.post("/generate", aiRateLimit("video_generate"), async (req: any, res) => {
  if (!canEditAsAgency(req.user)) return res.status(403).json({ error: "Only agency editors can generate video" });
  if (!req.user.isPlatformAdmin && !canUploadCreatives(req.user.agencyRole)) {
    return res.status(403).json({ error: "Forbidden" });
  }
  const allowed = await canAccessClient(req.user, req.params.clientId);
  if (!allowed) return res.status(403).json({ error: "Forbidden" });

  const { clientId } = req.params;
  const agencyId = req.user.agencyId ?? null;
  if (!agencyId) return res.status(400).json({ error: "Agency required" });

  const body = req.body ?? {};
  const prompt = typeof body.prompt === "string" ? body.prompt.trim() : "";
  if (!prompt) return res.status(400).json({ error: "prompt is required" });

  const aspectRatio = body.aspectRatio === "9:16" ? "9:16" : "16:9";

  let referenceImage: { base64: string; mimeType: string } | undefined;
  if (typeof body.referenceImage === "string" && body.referenceImage.length > 0) {
    const maxB64 = 25 * 1024 * 1024;
    if (body.referenceImage.length > maxB64) {
      return res.status(400).json({ error: "referenceImage too large" });
    }
    referenceImage = {
      base64: body.referenceImage,
      mimeType: typeof body.referenceImageMime === "string" ? body.referenceImageMime : "image/png",
    };
  } else if (typeof body.referenceCreativeId === "string" && body.referenceCreativeId.length > 0) {
    const ref = await prisma.creative.findFirst({
      where: { id: body.referenceCreativeId, clientId, type: "image" },
      select: { url: true },
    });
    if (!ref?.url) {
      return res.status(400).json({ error: "referenceCreativeId must be an existing image creative" });
    }
    try {
      const imgRes = await fetch(ref.url);
      if (!imgRes.ok) throw new Error("fetch failed");
      const buf = Buffer.from(await imgRes.arrayBuffer());
      const mime = imgRes.headers.get("content-type") ?? "image/jpeg";
      referenceImage = { base64: buf.toString("base64"), mimeType: mime };
    } catch {
      return res.status(400).json({ error: "Could not load reference image" });
    }
  }

  try {
    const out = await executeVideoGeneration({
      clientId,
      agencyId,
      userId: req.user.sub,
      prompt,
      aspectRatio,
      durationSeconds: body.durationSeconds,
      referenceImage,
      name: typeof body.name === "string" ? body.name : null,
    });
    return res.status(201).json(out);
  } catch (e: unknown) {
    const err = e as { status?: number; message?: string };
    const status = typeof err.status === "number" ? err.status : 500;
    return res.status(status).json({ error: err.message ?? "Video generation failed" });
  }
});

/** POST /clients/:clientId/creatives/video/generate-async — queue job (Phase 3). */
router.post("/generate-async", aiRateLimit("video_generate"), async (req: any, res) => {
  if (!canEditAsAgency(req.user)) return res.status(403).json({ error: "Only agency editors can generate video" });
  if (!req.user.isPlatformAdmin && !canUploadCreatives(req.user.agencyRole)) {
    return res.status(403).json({ error: "Forbidden" });
  }
  const allowed = await canAccessClient(req.user, req.params.clientId);
  if (!allowed) return res.status(403).json({ error: "Forbidden" });

  const { clientId } = req.params;
  const agencyId = req.user.agencyId ?? null;
  if (!agencyId) return res.status(400).json({ error: "Agency required" });

  const body = req.body ?? {};
  const prompt = typeof body.prompt === "string" ? body.prompt.trim() : "";
  if (!prompt) return res.status(400).json({ error: "prompt is required" });

  const policy = await fetchVideoPolicy(agencyId);
  if (!policy?.allowed) {
    return res.status(403).json({ error: policy?.reason ?? "Video generation not allowed" });
  }

  const aspectRatio = body.aspectRatio === "9:16" ? "9:16" : "16:9";
  const referenceCreativeId =
    typeof body.referenceCreativeId === "string" ? body.referenceCreativeId.trim() || null : null;

  const job = await prisma.videoGenerationJob.create({
    data: {
      clientId,
      agencyId,
      createdByUserId: req.user.sub,
      status: "pending",
      prompt,
      aspectRatio,
      durationSeconds: clampDuration(body.durationSeconds, 8),
      referenceCreativeId,
      billingMode: policy.mode ?? "addon",
      creditCost: policy.mode === "addon" ? getCreditWeight("video_generate") : 0,
    },
  });

  void enqueueVideoJob(job.id, () => runVideoJobWorker(job.id));

  return res.status(202).json({ jobId: job.id, status: "pending" });
});

/** GET /clients/:clientId/creatives/video/jobs/:jobId — poll async job status. */
router.get("/jobs/:jobId", async (req: any, res) => {
  if (!isAgencyUser(req.user)) return res.status(403).json({ error: "Forbidden" });
  const allowed = await canAccessClient(req.user, req.params.clientId);
  if (!allowed) return res.status(403).json({ error: "Forbidden" });

  const job = await prisma.videoGenerationJob.findFirst({
    where: { id: req.params.jobId, clientId: req.params.clientId },
  });
  if (!job) return res.status(404).json({ error: "Job not found" });

  return res.json({
    id: job.id,
    status: job.status,
    errorMessage: job.errorMessage,
    outputCreativeId: job.outputCreativeId,
    source: job.source,
    createdAt: job.createdAt,
    updatedAt: job.updatedAt,
  });
});

async function runVideoJobWorker(jobId: string): Promise<void> {
  const job = await prisma.videoGenerationJob.findUnique({ where: { id: jobId } });
  if (!job || job.status !== "pending") return;

  await prisma.videoGenerationJob.update({
    where: { id: jobId },
    data: { status: "processing" },
  });

  let referenceImage: { base64: string; mimeType: string } | undefined;
  if (job.referenceCreativeId) {
    const ref = await prisma.creative.findFirst({
      where: { id: job.referenceCreativeId, clientId: job.clientId, type: "image" },
      select: { url: true },
    });
    if (ref?.url) {
      try {
        const imgRes = await fetch(ref.url);
        if (imgRes.ok) {
          const buf = Buffer.from(await imgRes.arrayBuffer());
          referenceImage = {
            base64: buf.toString("base64"),
            mimeType: imgRes.headers.get("content-type") ?? "image/jpeg",
          };
        }
      } catch {
        /* continue text-only */
      }
    }
  }

  try {
    const out = await executeVideoGeneration({
      clientId: job.clientId,
      agencyId: job.agencyId,
      userId: job.createdByUserId ?? "system",
      prompt: job.prompt,
      aspectRatio: job.aspectRatio === "9:16" ? "9:16" : "16:9",
      durationSeconds: job.durationSeconds,
      referenceImage,
    });

    await prisma.videoGenerationJob.update({
      where: { id: jobId },
      data: {
        status: "completed",
        outputCreativeId: out.creative.id,
        source: out.creative.source,
        errorMessage: null,
      },
    });
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : "Video job failed";
    await prisma.videoGenerationJob.update({
      where: { id: jobId },
      data: { status: "failed", errorMessage: msg.slice(0, 2000) },
    });
  }
}

export { router as videoCreativeRoutes, runVideoJobWorker };
