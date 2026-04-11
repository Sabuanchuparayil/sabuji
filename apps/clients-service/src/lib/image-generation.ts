/**
 * Multi-provider AI image generation with automatic fallback.
 *
 * Provider chain (tried in order):
 *   1. Admin-configured providers via getAiConfigChain (respects Admin UI order)
 *   2. OPENAI_API_KEY env var (legacy / standalone)
 *   3. Unsplash stock photo search
 *
 * Each provider adapter converts its output into a persistent base64 data URI
 * so generated images don't expire (DALL-E URLs expire after ~1 hour).
 */

import { getAiConfigChain, type AiResolvedConfig } from "./ai";

const GENERATION_TIMEOUT = 60_000;
const DOWNLOAD_TIMEOUT = 30_000;

export interface ImageGenResult {
  url: string;
  source: string;
}

interface ImageSize {
  width: number;
  height: number;
}

function dalleSize(size: ImageSize): string {
  if (size.width === size.height) return "1024x1024";
  return size.width > size.height ? "1792x1024" : "1024x1792";
}

function geminiAspectRatio(size: ImageSize): string {
  const ratio = size.width / size.height;
  if (ratio > 1.6) return "16:9";
  if (ratio > 1.2) return "4:3";
  if (ratio < 0.65) return "9:16";
  if (ratio < 0.85) return "3:4";
  return "1:1";
}

async function downloadToDataUri(imageUrl: string): Promise<string> {
  const res = await fetch(imageUrl, { signal: AbortSignal.timeout(DOWNLOAD_TIMEOUT) });
  if (!res.ok) return imageUrl;
  const contentType = res.headers.get("content-type") ?? "image/png";
  const buf = Buffer.from(await res.arrayBuffer());
  return `data:${contentType};base64,${buf.toString("base64")}`;
}

async function generateWithOpenAI(
  apiKey: string,
  prompt: string,
  size: ImageSize,
  model?: string,
): Promise<string | null> {
  const imageModel = model?.startsWith("gpt-image") ? model : "dall-e-3";
  const body: Record<string, unknown> = {
    model: imageModel,
    prompt: `${prompt}. Professional quality, suitable for social media.`,
    n: 1,
  };

  if (imageModel.startsWith("gpt-image")) {
    body.size = size.width === size.height
      ? "1024x1024"
      : size.width > size.height ? "1536x1024" : "1024x1536";
  } else {
    body.size = dalleSize(size);
  }

  const r = await fetch("https://api.openai.com/v1/images/generations", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
    signal: AbortSignal.timeout(GENERATION_TIMEOUT),
    body: JSON.stringify(body),
  });
  if (!r.ok) {
    const errBody = await r.text().catch(() => "");
    console.error(`[image-gen] OpenAI ${imageModel} error ${r.status}: ${errBody.slice(0, 500)}`);
    return null;
  }
  const data = (await r.json()) as { data?: Array<{ url?: string; b64_json?: string }> };
  const item = data.data?.[0];
  if (!item) return null;

  if (item.b64_json) {
    return `data:image/png;base64,${item.b64_json}`;
  }
  if (item.url) {
    try {
      return await downloadToDataUri(item.url);
    } catch {
      return item.url;
    }
  }
  return null;
}

async function generateWithGemini(
  apiKey: string,
  prompt: string,
  size: ImageSize,
): Promise<string | null> {
  const aspectRatio = geminiAspectRatio(size);

  const r = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/imagen-4.0-generate-001:predict?key=${apiKey}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: AbortSignal.timeout(GENERATION_TIMEOUT),
      body: JSON.stringify({
        instances: [{ prompt: `${prompt}. Professional quality, suitable for social media.` }],
        parameters: { sampleCount: 1, aspectRatio },
      }),
    },
  );
  if (!r.ok) {
    const errBody = await r.text().catch(() => "");
    console.error(`[image-gen] Gemini Imagen error ${r.status}: ${errBody.slice(0, 500)}`);
    return null;
  }
  const data = (await r.json()) as { predictions?: Array<{ bytesBase64Encoded?: string; mimeType?: string }> };
  const pred = data.predictions?.[0];
  if (!pred?.bytesBase64Encoded) return null;
  const mime = pred.mimeType ?? "image/png";
  return `data:${mime};base64,${pred.bytesBase64Encoded}`;
}

type ProviderFn = (
  apiKey: string,
  prompt: string,
  size: ImageSize,
  model?: string,
) => Promise<string | null>;

const PROVIDER_ADAPTERS: Record<string, { fn: ProviderFn; label: string }> = {
  openai: { fn: generateWithOpenAI, label: "dall-e" },
  google: { fn: generateWithGemini, label: "gemini-imagen" },
  gemini: { fn: generateWithGemini, label: "gemini-imagen" },
};

/**
 * Generate an image using the admin-configured AI provider chain with automatic fallback.
 * Returns null only when every provider fails.
 */
export async function generateImage(
  agencyId: string | null,
  prompt: string,
  size: ImageSize,
): Promise<ImageGenResult | null> {
  let chain: AiResolvedConfig[] = [];
  try {
    chain = await getAiConfigChain(agencyId, "content");
  } catch {
    // No admin-configured providers
  }

  // Try each admin-configured provider in order
  for (let i = 0; i < chain.length; i++) {
    const cfg = chain[i];
    const provider = cfg.provider?.toLowerCase() ?? "";
    const adapter = PROVIDER_ADAPTERS[provider];
    if (!adapter) continue;

    try {
      console.log(`[image-gen] trying ${adapter.label} (${i + 1}/${chain.length})`);
      const url = await adapter.fn(cfg.apiKey, prompt, size, cfg.model);
      if (url) return { url, source: adapter.label };
    } catch (err) {
      console.warn(`[image-gen] ${adapter.label} failed:`, err instanceof Error ? err.message : err);
    }
  }

  // Fallback: env-level OPENAI_API_KEY (not in admin chain)
  const envKey = process.env.OPENAI_API_KEY?.trim();
  if (envKey) {
    const alreadyTriedOpenAI = chain.some((c) => c.provider?.toLowerCase() === "openai");
    if (!alreadyTriedOpenAI) {
      try {
        console.log("[image-gen] trying env OPENAI_API_KEY fallback");
        const url = await generateWithOpenAI(envKey, prompt, size);
        if (url) return { url, source: "dall-e" };
      } catch (err) {
        console.warn("[image-gen] env OPENAI_API_KEY fallback failed:", err instanceof Error ? err.message : err);
      }
    }
  }

  console.warn("[image-gen] all providers exhausted, no image generated");
  return null;
}
