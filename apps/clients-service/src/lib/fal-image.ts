import { fal } from "@fal-ai/client";
import { withFalCredentials } from "./fal/with-credentials";
import { z } from "zod";

const falImageOutputSchema = z.object({
  images: z.array(z.object({ url: z.string().url(), content_type: z.string().optional() })).optional(),
  image: z.object({ url: z.string().url(), content_type: z.string().optional() }).optional(),
});

export type FalImageSize = { width: number; height: number };

export type FalReferenceImage = { base64: string; mimeType: string };

const TEXT_HEAVY_HINT =
  /\b(headline|tagline|caption on|text on|logo with|poster|flyer|readable text)\b|["“][^"”]{3,}["”]/i;

export function isTextHeavyImagePrompt(prompt: string): boolean {
  return TEXT_HEAVY_HINT.test(prompt);
}

function pickFalImageEndpoint(modelOverride: string | undefined, textHeavy: boolean): string {
  if (modelOverride?.includes("/")) return modelOverride.trim();
  const fromEnv = process.env.FAL_IMAGE_MODEL?.trim();
  if (fromEnv?.includes("/")) return fromEnv;
  if (textHeavy) return "fal-ai/ideogram/v3";
  return fromEnv || "fal-ai/flux-2/dev";
}

async function downloadToDataUri(imageUrl: string): Promise<string> {
  const res = await fetch(imageUrl, { signal: AbortSignal.timeout(30_000) });
  if (!res.ok) return imageUrl;
  const contentType = res.headers.get("content-type") ?? "image/png";
  const buf = Buffer.from(await res.arrayBuffer());
  return `data:${contentType};base64,${buf.toString("base64")}`;
}

/**
 * fal.ai image generation (FLUX.2 dev by default; Ideogram for text-heavy prompts).
 */
export async function generateWithFalImage(
  apiKey: string,
  prompt: string,
  size: FalImageSize,
  model?: string,
  ref?: FalReferenceImage,
): Promise<string | null> {
  const textHeavy = isTextHeavyImagePrompt(prompt);
  const endpoint = pickFalImageEndpoint(model, textHeavy);
  const enriched = `${prompt}. Professional quality, suitable for social media.`;

  const aspectRatio =
    size.width === size.height
      ? "1:1"
      : size.width > size.height
        ? "16:9"
        : "9:16";

  const input: Record<string, unknown> = {
    prompt: enriched,
    image_size: { width: size.width, height: size.height },
    aspect_ratio: aspectRatio,
    num_images: 1,
  };

  if (ref) {
    input.image_url = `data:${ref.mimeType};base64,${ref.base64}`;
  }

  try {
    const result = await withFalCredentials(apiKey, () =>
      fal.subscribe(endpoint, { input, logs: false }),
    );
    const parsed = falImageOutputSchema.safeParse(result.data);
    if (!parsed.success) {
      console.warn("[fal-image] unexpected response shape");
      return null;
    }
    const url = parsed.data.images?.[0]?.url ?? parsed.data.image?.url;
    if (!url) return null;
    return await downloadToDataUri(url);
  } catch (err) {
    console.warn("[fal-image] failed:", err instanceof Error ? err.message : err);
    return null;
  }
}