/**
 * Multi-provider AI image generation with automatic fallback.
 *
 * Provider chain (tried in order):
 *   1. Admin-configured providers via getAiConfigChain (respects Admin UI order)
 *   2. OPENAI_API_KEY env var (legacy / standalone)
 *
 * Supports optional reference images for style/content guidance.
 * Each provider adapter converts its output into a persistent base64 data URI
 * so generated images don't expire (DALL-E URLs expire after ~1 hour).
 */

import { getAiConfigChain, type AiResolvedConfig } from "./ai";

const GENERATION_TIMEOUT = 90_000;
const DOWNLOAD_TIMEOUT = 30_000;

export interface ImageGenResult {
  url: string;
  source: string;
}

export interface ReferenceImage {
  base64: string;
  mimeType: string;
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

/**
 * OpenAI: use /images/edits when a reference image is provided (DALL-E 2),
 * otherwise use /images/generations (DALL-E 3 or gpt-image-1).
 */
async function generateWithOpenAI(
  apiKey: string,
  prompt: string,
  size: ImageSize,
  model?: string,
  ref?: ReferenceImage,
): Promise<string | null> {
  if (ref) {
    return generateWithOpenAIEdit(apiKey, prompt, size, ref);
  }

  const imageModel = model?.startsWith("gpt-image") || model?.startsWith("dall-e") ? model : "gpt-image-1";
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
  return extractOpenAIResult(data);
}

async function generateWithOpenAIEdit(
  apiKey: string,
  prompt: string,
  size: ImageSize,
  ref: ReferenceImage,
): Promise<string | null> {
  const imgBuf = Buffer.from(ref.base64, "base64");
  const form = new FormData();
  form.append("image", new Blob([imgBuf], { type: ref.mimeType }), `reference.png`);
  form.append("prompt", `Create a professional social media graphic inspired by the reference image. ${prompt}. Professional quality, suitable for social media.`);
  form.append("model", "dall-e-2");
  form.append("n", "1");
  form.append("size", "1024x1024");

  const r = await fetch("https://api.openai.com/v1/images/edits", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}` },
    signal: AbortSignal.timeout(GENERATION_TIMEOUT),
    body: form,
  });
  if (!r.ok) {
    const errBody = await r.text().catch(() => "");
    console.error(`[image-gen] OpenAI edits error ${r.status}: ${errBody.slice(0, 500)}`);
    return null;
  }
  const data = (await r.json()) as { data?: Array<{ url?: string; b64_json?: string }> };
  return extractOpenAIResult(data);
}

async function extractOpenAIResult(data: { data?: Array<{ url?: string; b64_json?: string }> }): Promise<string | null> {
  const item = data.data?.[0];
  if (!item) return null;
  if (item.b64_json) return `data:image/png;base64,${item.b64_json}`;
  if (item.url) {
    try {
      return await downloadToDataUri(item.url);
    } catch {
      return item.url;
    }
  }
  return null;
}

/**
 * Gemini: use generateContent with multimodal input when reference image is
 * provided, otherwise use Imagen predict endpoint for text-to-image.
 */
async function generateWithGemini(
  apiKey: string,
  prompt: string,
  size: ImageSize,
  _model?: string,
  ref?: ReferenceImage,
): Promise<string | null> {
  if (ref) {
    return generateWithGeminiMultimodal(apiKey, prompt, ref);
  }

  const aspectRatio = geminiAspectRatio(size);

  // Try Imagen predict first (requires paid plan)
  const imagenResult = await tryImagenPredict(apiKey, prompt, aspectRatio);
  if (imagenResult) return imagenResult;

  // Fallback: Gemini generateContent with image output (works on free tier)
  return tryGeminiNativeImage(apiKey, prompt);
}

async function tryImagenPredict(
  apiKey: string,
  prompt: string,
  aspectRatio: string,
): Promise<string | null> {
  try {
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
      console.warn(`[image-gen] Imagen predict ${r.status}: ${errBody.slice(0, 300)}`);
      return null;
    }
    const data = (await r.json()) as { predictions?: Array<{ bytesBase64Encoded?: string; mimeType?: string }> };
    const pred = data.predictions?.[0];
    if (!pred?.bytesBase64Encoded) return null;
    const mime = pred.mimeType ?? "image/png";
    return `data:${mime};base64,${pred.bytesBase64Encoded}`;
  } catch {
    return null;
  }
}

async function tryGeminiNativeImage(
  apiKey: string,
  prompt: string,
): Promise<string | null> {
  console.log("[image-gen] trying Gemini native image generation (generateContent)");
  const r = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash-exp:generateContent?key=${apiKey}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: AbortSignal.timeout(GENERATION_TIMEOUT),
      body: JSON.stringify({
        contents: [{ parts: [{ text: `Generate a professional, high-quality image for social media: ${prompt}` }] }],
        generationConfig: { responseModalities: ["IMAGE"] },
      }),
    },
  );
  if (!r.ok) {
    const errBody = await r.text().catch(() => "");
    console.error(`[image-gen] Gemini native image error ${r.status}: ${errBody.slice(0, 500)}`);
    return null;
  }
  const data = (await r.json()) as {
    candidates?: Array<{
      content?: { parts?: Array<{ inlineData?: { mimeType?: string; data?: string } }> };
    }>;
  };
  const parts = data.candidates?.[0]?.content?.parts ?? [];
  for (const part of parts) {
    if (part.inlineData?.data) {
      const mime = part.inlineData.mimeType ?? "image/png";
      return `data:${mime};base64,${part.inlineData.data}`;
    }
  }
  console.warn("[image-gen] Gemini native image returned no image part");
  return null;
}

async function generateWithGeminiMultimodal(
  apiKey: string,
  prompt: string,
  ref: ReferenceImage,
): Promise<string | null> {
  const multimodalPrompt = [
    `You are a professional graphic designer.`,
    `The attached image is a visual reference to inspire the style and mood.`,
    `Create a new, original social media graphic for this prompt: ${prompt}`,
    ``,
    `Use the reference image for style/color/mood inspiration only.`,
    `Do NOT copy any text from the reference image.`,
    `The output should be a professional, high-quality graphic suitable for social media.`,
  ].join("\n");

  const r = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: AbortSignal.timeout(GENERATION_TIMEOUT),
      body: JSON.stringify({
        contents: [{
          parts: [
            { inlineData: { mimeType: ref.mimeType, data: ref.base64 } },
            { text: multimodalPrompt },
          ],
        }],
        generationConfig: {
          responseModalities: ["TEXT", "IMAGE"],
        },
      }),
    },
  );
  if (!r.ok) {
    const errBody = await r.text().catch(() => "");
    console.error(`[image-gen] Gemini multimodal error ${r.status}: ${errBody.slice(0, 500)}`);
    return null;
  }
  const data = (await r.json()) as {
    candidates?: Array<{
      content?: {
        parts?: Array<{ inlineData?: { mimeType?: string; data?: string }; text?: string }>;
      };
    }>;
  };
  const parts = data.candidates?.[0]?.content?.parts ?? [];
  for (const part of parts) {
    if (part.inlineData?.data) {
      const mime = part.inlineData.mimeType ?? "image/png";
      return `data:${mime};base64,${part.inlineData.data}`;
    }
  }
  console.warn("[image-gen] Gemini multimodal returned no image part");
  return null;
}

type ProviderFn = (
  apiKey: string,
  prompt: string,
  size: ImageSize,
  model?: string,
  ref?: ReferenceImage,
) => Promise<string | null>;

const PROVIDER_ADAPTERS: Record<string, { fn: ProviderFn; label: string }> = {
  openai: { fn: generateWithOpenAI, label: "dall-e" },
  google: { fn: generateWithGemini, label: "gemini-imagen" },
  gemini: { fn: generateWithGemini, label: "gemini-imagen" },
};

const IMAGE_CAPABLE_PROVIDERS = new Set(Object.keys(PROVIDER_ADAPTERS));

/**
 * Collect image-capable providers from a config chain, deduplicating by provider+key prefix.
 */
function collectImageCapable(
  providers: AiResolvedConfig[],
  into: AiResolvedConfig[],
  seen: Set<string>,
): void {
  for (const p of providers) {
    const prov = p.provider?.toLowerCase() ?? "";
    if (!IMAGE_CAPABLE_PROVIDERS.has(prov)) continue;
    const dedupKey = `${prov}:${p.apiKey.slice(0, 12)}`;
    if (seen.has(dedupKey)) continue;
    seen.add(dedupKey);
    into.push(p);
  }
}

/**
 * Generate an image using the admin-configured AI provider chain with automatic fallback.
 * Optionally accepts a reference image for style/content guidance.
 * Returns null only when every provider fails.
 *
 * Resolution order:
 *   1. Admin "image_generation" action → filter for image-capable providers
 *   2. Admin "content" action → filter for image-capable providers
 *   3. Env-level OPENAI_API_KEY
 *   4. Env-level GOOGLE_AI_KEY / GEMINI_API_KEY
 */
export async function generateImage(
  agencyId: string | null,
  prompt: string,
  size: ImageSize,
  referenceImage?: ReferenceImage,
): Promise<ImageGenResult | null> {
  const chain: AiResolvedConfig[] = [];
  const seen = new Set<string>();

  // #region agent log
  const _dbg = (msg: string, data: Record<string, unknown>) => { fetch('http://127.0.0.1:7883/ingest/031de23c-3efa-475c-b982-0a85a9551b26',{method:'POST',headers:{'Content-Type':'application/json','X-Debug-Session-Id':'fea104'},body:JSON.stringify({sessionId:'fea104',location:'image-generation.ts',message:msg,data,timestamp:Date.now()})}).catch(()=>{}); };
  _dbg('generateImage-entry', { agencyId, hasRef: !!referenceImage });
  console.log(`[DEBUG-fea104] generateImage entry agencyId=${agencyId}`);
  // #endregion

  try {
    const raw = await getAiConfigChain(agencyId, "image_generation");
    console.log(`[image-gen] image_generation chain: ${raw.length} providers [${raw.map(c => c.provider ?? "?").join(", ")}]`);
    // #region agent log
    _dbg('image_generation-chain', { hypothesisId: 'H-C', count: raw.length, providers: raw.map(c => ({ provider: c.provider, model: c.model, keyLen: c.apiKey?.length ?? 0 })) });
    // #endregion
    collectImageCapable(raw, chain, seen);
  } catch (err) {
    // #region agent log
    _dbg('image_generation-chain-error', { hypothesisId: 'H-C', error: err instanceof Error ? err.message : String(err) });
    console.log(`[DEBUG-fea104] image_generation chain threw: ${err instanceof Error ? err.message : err}`);
    // #endregion
  }

  if (chain.length === 0) {
    try {
      const raw = await getAiConfigChain(agencyId, "content");
      console.log(`[image-gen] content chain fallback: ${raw.length} providers [${raw.map(c => c.provider ?? "?").join(", ")}]`);
      // #region agent log
      _dbg('content-chain-fallback', { hypothesisId: 'H-C', count: raw.length, providers: raw.map(c => ({ provider: c.provider, model: c.model, keyLen: c.apiKey?.length ?? 0 })) });
      // #endregion
      collectImageCapable(raw, chain, seen);
    } catch (err) {
      // #region agent log
      _dbg('content-chain-error', { hypothesisId: 'H-C', error: err instanceof Error ? err.message : String(err) });
      console.log(`[DEBUG-fea104] content chain threw: ${err instanceof Error ? err.message : err}`);
      // #endregion
    }
  }

  // #region agent log
  const hasEnvOpenAI = !!process.env.OPENAI_API_KEY?.trim();
  const hasEnvGoogle = !!(process.env.GOOGLE_AI_KEY?.trim() || process.env.GEMINI_API_KEY?.trim());
  _dbg('env-fallback-check', { hypothesisId: 'H-D', hasEnvOpenAI, hasEnvGoogle, chainSoFar: chain.length });
  console.log(`[DEBUG-fea104] env keys: OPENAI_API_KEY=${hasEnvOpenAI} GOOGLE_AI_KEY=${!!process.env.GOOGLE_AI_KEY?.trim()} GEMINI_API_KEY=${!!process.env.GEMINI_API_KEY?.trim()} chainSoFar=${chain.length}`);
  // #endregion

  if (!seen.has("openai:" + (process.env.OPENAI_API_KEY?.trim()?.slice(0, 12) ?? ""))) {
    const envKey = process.env.OPENAI_API_KEY?.trim();
    if (envKey) {
      chain.push({ apiKey: envKey, model: "gpt-image-1", provider: "openai" });
    }
  }

  const envGoogle = process.env.GOOGLE_AI_KEY?.trim() || process.env.GEMINI_API_KEY?.trim();
  if (envGoogle && !seen.has("google:" + envGoogle.slice(0, 12)) && !seen.has("gemini:" + envGoogle.slice(0, 12))) {
    chain.push({ apiKey: envGoogle, model: "imagen-4.0-generate-001", provider: "google" });
  }

  // #region agent log
  _dbg('final-chain', { count: chain.length, providers: chain.map(c => c.provider) });
  // #endregion
  console.log(`[image-gen] final chain: ${chain.length} image-capable providers [${chain.map(c => c.provider).join(", ")}]`);

  for (let i = 0; i < chain.length; i++) {
    const cfg = chain[i];
    const provider = cfg.provider?.toLowerCase() ?? "";
    const adapter = PROVIDER_ADAPTERS[provider];
    if (!adapter) continue;

    try {
      console.log(`[image-gen] trying ${adapter.label} (${i + 1}/${chain.length})${referenceImage ? " +ref" : ""}`);
      const url = await adapter.fn(cfg.apiKey, prompt, size, cfg.model, referenceImage);
      // #region agent log
      _dbg('provider-result', { hypothesisId: 'H-E', provider, label: adapter.label, hasUrl: !!url, urlLen: url?.length ?? 0 });
      console.log(`[DEBUG-fea104] provider ${adapter.label} result: hasUrl=${!!url}`);
      // #endregion
      if (url) return { url, source: adapter.label };
    } catch (err) {
      // #region agent log
      _dbg('provider-error', { hypothesisId: 'H-E', provider, label: adapter.label, error: err instanceof Error ? err.message : String(err) });
      console.log(`[DEBUG-fea104] provider ${adapter.label} error: ${err instanceof Error ? err.message : err}`);
      // #endregion
      console.warn(`[image-gen] ${adapter.label} failed:`, err instanceof Error ? err.message : err);
    }
  }

  console.warn("[image-gen] all providers exhausted, no image generated");
  return null;
}
