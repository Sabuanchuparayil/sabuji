import { getAiConfigChain } from "./ai";
import { generateVideoWithFal, falVideoTiersFromPreference } from "./fal-video";
import { generateVideoWithMuse } from "./muse-video";
import { resolveSetting } from "./platform-settings";

export type VideoGenSource = "ltx" | "wan" | "muse";

export interface GenerateClientVideoParams {
  agencyId: string | null;
  prompt: string;
  aspectRatio: "16:9" | "9:16" | "1:1";
  durationSeconds: number;
  referenceImage?: { base64: string; mimeType: string };
}

type ChainEntry = { apiKey: string; provider: string; model?: string };

async function videoProviderChain(agencyId: string | null): Promise<ChainEntry[]> {
  const chain: ChainEntry[] = [];
  const seen = new Set<string>();

  const push = (provider: string, apiKey: string, model?: string) => {
    const key = `${provider}:${apiKey.slice(0, 12)}`;
    if (seen.has(key)) return;
    seen.add(key);
    chain.push({ provider, apiKey, model });
  };

  try {
    const vidChain = await getAiConfigChain(agencyId, "video_generation");
    for (const c of vidChain) {
      const p = (c.provider || "").toLowerCase();
      if (p === "fal" || p === "meta") push(p, c.apiKey, c.model);
    }
  } catch {
    /* no video_generation config */
  }

  const [falKey, metaKey, museModel, falVideoModel] = await Promise.all([
    resolveSetting("FAL_KEY"),
    resolveSetting("META_API_KEY"),
    resolveSetting("MUSE_VIDEO_MODEL"),
    resolveSetting("FAL_VIDEO_MODEL"),
  ]);

  if (falKey) {
    push("fal", falKey, falVideoModel?.trim() || undefined);
  }
  if (metaKey) {
    push("meta", metaKey, museModel?.trim() || "muse-video-2.0");
  }

  return chain;
}

/**
 * Video generation follows admin chain order; fal entries run LTX then Wan unless
 * FAL_VIDEO_MODEL narrows the tier.
 */
export async function generateClientVideo(
  params: GenerateClientVideoParams,
): Promise<{ buffer: Buffer; source: VideoGenSource } | null> {
  const chain = await videoProviderChain(params.agencyId);
  const falVideoPreference =
    chain.find((c) => c.provider === "fal")?.model ??
    (await resolveSetting("FAL_VIDEO_MODEL"));
  const falTiers = falVideoTiersFromPreference(falVideoPreference);

  for (const entry of chain) {
    const provider = entry.provider.toLowerCase();
    if (provider === "fal") {
      for (const tier of falTiers) {
        const buf = await generateVideoWithFal({
          apiKey: entry.apiKey,
          tier,
          prompt: params.prompt,
          aspectRatio: params.aspectRatio,
          durationSeconds: params.durationSeconds,
          referenceImage: params.referenceImage,
        });
        if (buf) return { buffer: buf, source: tier };
      }
      continue;
    }

    if (provider === "meta") {
      const museBuf = await generateVideoWithMuse({
        apiKey: entry.apiKey,
        model: entry.model,
        prompt: params.prompt,
        aspectRatio: params.aspectRatio,
        durationSeconds: params.durationSeconds,
        referenceImage: params.referenceImage,
      });
      if (museBuf) return { buffer: museBuf, source: "muse" };
    }
  }

  return null;
}