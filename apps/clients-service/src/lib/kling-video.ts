/**
 * Phase 2: Kling — cheaper fallback when primary (Veo) fails.
 * API surface varies by provider; this targets a task-based JSON flow with configurable base URL.
 */

import { internalFetch } from "./internal-fetch";
import { getServiceUrl } from "./env";

const DEFAULT_BASE = process.env.KLING_API_BASE?.trim() || "https://api.klingai.com/v1";

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

async function resolveKlingApiKey(): Promise<string | null> {
  const env = process.env.KLING_API_KEY?.trim();
  if (env) return env;
  const token = process.env.INTERNAL_SERVICE_TOKEN?.trim();
  if (!token) return null;
  try {
    const platformUrl = getServiceUrl("PLATFORM_SERVICE_URL", "http://localhost:4002").replace(/\/$/, "");
    const r = await internalFetch(`${platformUrl}/internal/settings/KLING_API_KEY`);
    if (!r.ok) return null;
    const data = (await r.json()) as Record<string, string | null>;
    return data.KLING_API_KEY?.trim() || null;
  } catch {
    return null;
  }
}

export interface KlingVideoParams {
  prompt: string;
  aspectRatio?: "16:9" | "9:16";
  durationSeconds?: number;
  imageBase64?: string;
  imageMimeType?: string;
}

/**
 * Submit text-to-video or image-to-video; poll until MP4 URL is available, then download.
 * Returns null if API key missing or API returns an unexpected shape (caller falls back / errors).
 */
export async function generateVideoWithKling(params: KlingVideoParams): Promise<Buffer | null> {
  const apiKey = await resolveKlingApiKey();
  if (!apiKey) {
    console.warn("[kling-video] KLING_API_KEY not configured");
    return null;
  }

  const base = DEFAULT_BASE.replace(/\/$/, "");
  const path = params.imageBase64 ? "/videos/image2video" : "/videos/text2video";
  const model = process.env.KLING_VIDEO_MODEL?.trim() || "kling-v2-master";

  const body: Record<string, unknown> = {
    model_name: model,
    prompt: params.prompt,
    duration: params.durationSeconds && params.durationSeconds <= 5 ? "5" : "10",
    aspect_ratio: params.aspectRatio === "9:16" ? "9:16" : "16:9",
  };
  if (params.imageBase64) {
    body.image = params.imageBase64;
    body.image_type = params.imageMimeType?.includes("png") ? "png" : "jpg";
  }

  const submit = await fetch(`${base}${path}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify(body),
  });

  if (!submit.ok) {
    const t = await submit.text().catch(() => "");
    console.warn(`[kling-video] submit ${submit.status}: ${t.slice(0, 400)}`);
    return null;
  }

  const submitted = (await submit.json()) as { task_id?: string; data?: { task_id?: string } };
  const taskId = submitted.task_id ?? submitted.data?.task_id;
  if (!taskId) {
    console.warn("[kling-video] missing task_id in response");
    return null;
  }

  for (let i = 0; i < 90; i++) {
    if (i > 0) await sleep(5000);
    const st = await fetch(`${base}/videos/${encodeURIComponent(taskId)}`, {
      headers: { Authorization: `Bearer ${apiKey}` },
    });
    if (!st.ok) continue;
    const status = (await st.json()) as {
      data?: { task_status?: string; task_result?: { videos?: Array<{ url?: string }> } };
      task_status?: string;
      video_url?: string;
    };
    const taskStatus = status.data?.task_status ?? status.task_status;
    const url =
      status.data?.task_result?.videos?.[0]?.url ?? status.video_url;
    if (taskStatus === "failed" || taskStatus === "error") {
      console.warn("[kling-video] task failed");
      return null;
    }
    if (url) {
      const vid = await fetch(url);
      if (!vid.ok) return null;
      return Buffer.from(await vid.arrayBuffer());
    }
  }

  console.warn("[kling-video] timed out waiting for video URL");
  return null;
}
