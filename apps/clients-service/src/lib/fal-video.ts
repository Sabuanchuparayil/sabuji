import { fal } from "@fal-ai/client";
import { withFalCredentials } from "./fal/with-credentials";
import { z } from "zod";

const falVideoOutputSchema = z.object({
  video: z.object({ url: z.string().url() }).optional(),
});

export type FalVideoTier = "ltx" | "wan";

export type FalVideoParams = {
  apiKey: string;
  prompt: string;
  aspectRatio: "16:9" | "9:16" | "1:1";
  durationSeconds: number;
  tier: FalVideoTier;
  referenceImage?: { base64: string; mimeType: string };
};

function resolveEndpoint(tier: FalVideoTier, hasImage: boolean): string {
  if (tier === "wan") {
    return hasImage
      ? "fal-ai/wan/v2.6/image-to-video/flash"
      : "fal-ai/wan/v2.6/text-to-video/flash";
  }
  return hasImage
    ? "fal-ai/ltx-video/ltx-2-3/image-to-video/fast"
    : "fal-ai/ltx-video/ltx-2-3/text-to-video/fast";
}

function falDuration(sec: number): number {
  const rounded = Math.round(sec);
  return Math.min(10, Math.max(4, rounded));
}

async function downloadVideo(url: string): Promise<Buffer | null> {
  const res = await fetch(url, { signal: AbortSignal.timeout(120_000) });
  if (!res.ok) return null;
  return Buffer.from(await res.arrayBuffer());
}

export function falVideoTiersFromPreference(preference?: string | null): FalVideoTier[] {
  const p = preference?.trim().toLowerCase() ?? "";
  if (p.includes("wan")) return ["wan"];
  if (p.includes("ltx")) return ["ltx"];
  return ["ltx", "wan"];
}

export async function generateVideoWithFal(params: FalVideoParams): Promise<Buffer | null> {
  const hasImage = Boolean(params.referenceImage);
  const endpoint = resolveEndpoint(params.tier, hasImage);
  const duration = falDuration(params.durationSeconds);
  const enriched = `${params.prompt}. Professional short video suitable for social media.`;

  const input: Record<string, unknown> = {
    prompt: enriched,
    aspect_ratio: params.aspectRatio,
    duration,
    resolution: "720p",
  };

  if (params.referenceImage) {
    input.image_url = `data:${params.referenceImage.mimeType};base64,${params.referenceImage.base64}`;
  }

  try {
    const result = await withFalCredentials(params.apiKey, () =>
      fal.subscribe(endpoint, { input, logs: false }),
    );
    const parsed = falVideoOutputSchema.safeParse(result.data);
    const url = parsed.success ? parsed.data.video?.url : undefined;
    if (!url) {
      console.warn(`[fal-video] ${params.tier}: no video url in response`);
      return null;
    }
    return await downloadVideo(url);
  } catch (err) {
    console.warn(`[fal-video] ${params.tier} failed:`, err instanceof Error ? err.message : err);
    return null;
  }
}