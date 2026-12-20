import { z } from "zod";

const META_API_BASE = "https://api.meta.ai/v1";
const POLL_MS = 8_000;
const MAX_POLLS = 45;
const REQUEST_TIMEOUT_MS = 60_000;

const createVideoSchema = z.object({
  id: z.string().optional(),
  status: z.string().optional(),
  error: z.object({ message: z.string().optional() }).optional(),
});

const pollVideoSchema = z.object({
  status: z.string(),
  error: z.object({ message: z.string().optional() }).optional(),
});

export type MuseVideoParams = {
  apiKey: string;
  prompt: string;
  aspectRatio: "16:9" | "9:16" | "1:1";
  durationSeconds: number;
  model?: string;
  referenceImage?: { base64: string; mimeType: string };
};

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function museDuration(sec: number): number {
  const rounded = Math.round(sec);
  return Math.min(30, Math.max(4, rounded));
}

/**
 * Meta Muse Video 2 — async job, poll, download MP4.
 */
export async function generateVideoWithMuse(params: MuseVideoParams): Promise<Buffer | null> {
  const model = params.model?.trim() || process.env.MUSE_VIDEO_MODEL?.trim() || "muse-video-2.0";
  const duration = museDuration(params.durationSeconds);

  const body: Record<string, unknown> = {
    model,
    prompt: `${params.prompt}. Professional short video suitable for social media.`,
    duration,
    ratio: params.aspectRatio,
    resolution: "720p",
  };

  if (params.referenceImage) {
    body.reference_images = [
      {
        image_url: `data:${params.referenceImage.mimeType};base64,${params.referenceImage.base64}`,
      },
    ];
  }

  try {
    const createRes = await fetch(`${META_API_BASE}/videos`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${params.apiKey}`,
      },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      body: JSON.stringify(body),
    });

    if (!createRes.ok) {
      console.warn(`[muse-video] create ${createRes.status}: ${(await createRes.text()).slice(0, 400)}`);
      return null;
    }

    const createdParsed = createVideoSchema.safeParse(await createRes.json());
    if (!createdParsed.success) {
      console.warn("[muse-video] unexpected create response shape");
      return null;
    }
    const videoId = createdParsed.data.id;
    if (!videoId) {
      console.warn("[muse-video] missing video id");
      return null;
    }

    for (let i = 0; i < MAX_POLLS; i++) {
      if (i > 0) await sleep(POLL_MS);
      const pollRes = await fetch(`${META_API_BASE}/videos/${encodeURIComponent(videoId)}`, {
        headers: { Authorization: `Bearer ${params.apiKey}` },
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
      if (!pollRes.ok) continue;
      const polledParsed = pollVideoSchema.safeParse(await pollRes.json());
      if (!polledParsed.success) continue;
      const polled = polledParsed.data;
      if (polled.status === "failed") {
        console.warn("[muse-video] job failed:", polled.error?.message);
        return null;
      }
      if (polled.status !== "completed") continue;

      const contentRes = await fetch(`${META_API_BASE}/videos/${encodeURIComponent(videoId)}/content`, {
        headers: { Authorization: `Bearer ${params.apiKey}` },
        signal: AbortSignal.timeout(120_000),
      });
      if (!contentRes.ok) {
        console.warn(`[muse-video] download ${contentRes.status}`);
        return null;
      }
      return Buffer.from(await contentRes.arrayBuffer());
    }

    console.warn("[muse-video] timed out");
    return null;
  } catch (err) {
    console.warn("[muse-video] failed:", err instanceof Error ? err.message : err);
    return null;
  }
}