import { z } from "zod";

const META_API_BASE = "https://api.meta.ai/v1";
const GENERATION_TIMEOUT = 120_000;

const museImageResponseSchema = z.object({
  data: z.array(z.object({ b64_json: z.string().optional() })).optional(),
  error: z.object({ message: z.string().optional() }).optional(),
});

export type MuseImageSize = { width: number; height: number };

export type MuseReferenceImage = { base64: string; mimeType: string };

function sizeParam(size: MuseImageSize): string {
  return `${Math.round(size.width)}x${Math.round(size.height)}`;
}

function parseImagePayload(json: unknown): string | null {
  const parsed = museImageResponseSchema.safeParse(json);
  if (!parsed.success) return null;
  const b64 = parsed.data.data?.[0]?.b64_json;
  if (!b64) return null;
  return `data:image/png;base64,${b64}`;
}

/**
 * Meta Muse Image 2 — text-to-image or image edit with optional reference.
 */
export async function generateWithMuseImage(
  apiKey: string,
  prompt: string,
  size: MuseImageSize,
  model?: string,
  ref?: MuseReferenceImage,
): Promise<string | null> {
  const imageModel = model?.trim() || process.env.MUSE_IMAGE_MODEL?.trim() || "muse-image-2.0";
  const enriched = `${prompt}. Professional quality, suitable for social media.`;

  try {
    if (ref) {
      const form = new FormData();
      const bytes = Buffer.from(ref.base64, "base64");
      form.append("image", new Blob([bytes], { type: ref.mimeType || "image/png" }), "reference.png");
      form.append("prompt", `Create a professional social media graphic inspired by the reference. ${enriched}`);
      form.append("model", imageModel);
      form.append("size", sizeParam(size));
      form.append("n", "1");

      const r = await fetch(`${META_API_BASE}/images/edits`, {
        method: "POST",
        headers: { Authorization: `Bearer ${apiKey}` },
        signal: AbortSignal.timeout(GENERATION_TIMEOUT),
        body: form,
      });
      if (!r.ok) {
        const errBody = await r.text().catch(() => "");
        console.warn(`[muse-image] edits ${r.status}: ${errBody.slice(0, 400)}`);
        return null;
      }
      return parseImagePayload(await r.json());
    }

    const r = await fetch(`${META_API_BASE}/images/generations`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      signal: AbortSignal.timeout(GENERATION_TIMEOUT),
      body: JSON.stringify({
        model: imageModel,
        prompt: enriched,
        size: sizeParam(size),
        n: 1,
        output_format: "png",
      }),
    });
    if (!r.ok) {
      const errBody = await r.text().catch(() => "");
      console.warn(`[muse-image] generations ${r.status}: ${errBody.slice(0, 400)}`);
      return null;
    }
    return parseImagePayload(await r.json());
  } catch (err) {
    console.warn("[muse-image] failed:", err instanceof Error ? err.message : err);
    return null;
  }
}