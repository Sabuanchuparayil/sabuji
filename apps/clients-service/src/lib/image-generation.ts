/**
 * Multi-provider AI image generation with automatic fallback.
 *
 * Provider chain (tried in order):
 *   1. Admin-configured providers via getAiConfigChain (image_generation action)
 *   2. META_API_KEY env (Muse Image 2)
 *   3. FAL_KEY env (fal FLUX / Ideogram)
 */

import { getAiConfigChain, type AiResolvedConfig } from "./ai";
import { generateWithFalImage } from "./fal-image";
import { generateWithMuseImage } from "./muse-image";
import { resolveSetting } from "./platform-settings";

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

type ProviderFn = (
  apiKey: string,
  prompt: string,
  size: ImageSize,
  model?: string,
  ref?: ReferenceImage,
) => Promise<string | null>;

const PROVIDER_ADAPTERS: Record<string, { fn: ProviderFn; label: string }> = {
  meta: { fn: generateWithMuseImage, label: "muse-image" },
  fal: { fn: generateWithFalImage, label: "fal-flux" },
};

const IMAGE_CAPABLE_PROVIDERS = new Set(Object.keys(PROVIDER_ADAPTERS));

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
 */
export async function generateImage(
  agencyId: string | null,
  prompt: string,
  size: ImageSize,
  referenceImage?: ReferenceImage,
): Promise<ImageGenResult | null> {
  const chain: AiResolvedConfig[] = [];
  const seen = new Set<string>();

  try {
    const raw = await getAiConfigChain(agencyId, "image_generation");
    collectImageCapable(raw, chain, seen);
  } catch {
    /* no image_generation config */
  }

  if (chain.length === 0) {
    try {
      const raw = await getAiConfigChain(agencyId, "content");
      collectImageCapable(raw, chain, seen);
    } catch {
      /* no content config either */
    }
  }

  const [envMeta, envFal, museImageModel, falImageModel] = await Promise.all([
    resolveSetting("META_API_KEY"),
    resolveSetting("FAL_KEY"),
    resolveSetting("MUSE_IMAGE_MODEL"),
    resolveSetting("FAL_IMAGE_MODEL"),
  ]);

  if (envMeta && !seen.has(`meta:${envMeta.slice(0, 12)}`)) {
    chain.push({
      apiKey: envMeta,
      model: museImageModel?.trim() || "muse-image-2.0",
      provider: "meta",
    });
    seen.add(`meta:${envMeta.slice(0, 12)}`);
  }

  if (envFal && !seen.has(`fal:${envFal.slice(0, 12)}`)) {
    chain.push({
      apiKey: envFal,
      model: falImageModel?.trim() || "fal-ai/flux-2/dev",
      provider: "fal",
    });
    seen.add(`fal:${envFal.slice(0, 12)}`);
  }

  for (let i = 0; i < chain.length; i++) {
    const cfg = chain[i];
    const provider = cfg.provider?.toLowerCase() ?? "";
    const adapter = PROVIDER_ADAPTERS[provider];
    if (!adapter) continue;

    const t0 = Date.now();
    try {
      const url = await adapter.fn(cfg.apiKey, prompt, size, cfg.model, referenceImage);
      const elapsed = Date.now() - t0;
      if (url) {
        console.log(`[image-gen] ${adapter.label} succeeded in ${elapsed}ms`);
        return { url, source: adapter.label };
      }
      console.warn(`[image-gen] ${adapter.label} returned no image in ${elapsed}ms`);
    } catch (err) {
      const elapsed = Date.now() - t0;
      console.warn(
        `[image-gen] ${adapter.label} failed after ${elapsed}ms:`,
        err instanceof Error ? err.message : err,
      );
    }
  }

  console.warn("[image-gen] all providers exhausted, no image generated");
  return null;
}