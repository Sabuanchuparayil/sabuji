import { getAiConfigChain } from "./ai";
import { generateVideoWithKling } from "./kling-video";
import { generateVideoWithVeo } from "./veo-video";

export type VideoGenSource = "veo-2" | "kling";

export interface GenerateClientVideoParams {
  agencyId: string | null;
  prompt: string;
  aspectRatio: "16:9" | "9:16";
  durationSeconds: number;
  referenceImage?: { base64: string; mimeType: string };
}

/**
 * Phase 1: Veo 2 (Gemini key). Phase 2: Kling fallback when Veo fails or no Gemini key.
 *
 * Resolution order for Gemini/Google key:
 *   1. Admin "video_generation" action chain
 *   2. Admin "content" action chain
 *   3. Env-level GOOGLE_AI_KEY / GEMINI_API_KEY
 */
export async function generateClientVideo(
  params: GenerateClientVideoParams,
): Promise<{ buffer: Buffer; source: VideoGenSource } | null> {
  let apiKey: string | null = null;
  let veoModel = process.env.VEO_VIDEO_MODEL?.trim() || "veo-2.0-generate-001";

  const findGemini = (chain: Awaited<ReturnType<typeof getAiConfigChain>>) =>
    chain.find((c) => {
      const p = (c.provider || "").toLowerCase();
      return p === "google" || p === "gemini";
    });

  try {
    const vidChain = await getAiConfigChain(params.agencyId, "video_generation");
    console.log(`[video-gen] video_generation chain: ${vidChain.length} providers [${vidChain.map(c => c.provider ?? "?").join(", ")}]`);
    let gemini = findGemini(vidChain);

    if (!gemini) {
      try {
        const contentChain = await getAiConfigChain(params.agencyId, "content");
        console.log(`[video-gen] content chain fallback: ${contentChain.length} providers [${contentChain.map(c => c.provider ?? "?").join(", ")}]`);
        gemini = findGemini(contentChain);
      } catch { /* no content config */ }
    }

    if (gemini?.apiKey) {
      apiKey = gemini.apiKey;
      if (gemini.model?.toLowerCase().includes("veo")) {
        veoModel = gemini.model;
      }
    }
  } catch {
    /* no video_generation config at all — try content directly */
    try {
      const contentChain = await getAiConfigChain(params.agencyId, "content");
      const gemini = findGemini(contentChain);
      if (gemini?.apiKey) {
        apiKey = gemini.apiKey;
        if (gemini.model?.toLowerCase().includes("veo")) veoModel = gemini.model;
      }
    } catch { /* use env */ }
  }

  if (!apiKey) {
    apiKey = process.env.GOOGLE_AI_KEY?.trim() || process.env.GEMINI_API_KEY?.trim() || null;
  }

  if (apiKey) {
    try {
      const buffer = await generateVideoWithVeo({
        apiKey,
        model: veoModel,
        prompt: params.prompt,
        aspectRatio: params.aspectRatio,
        referenceImage: params.referenceImage,
      });
      return { buffer, source: "veo-2" };
    } catch (e) {
      console.warn("[video-gen] Veo failed:", e instanceof Error ? e.message : e);
    }
  }

  const klingBuf = await generateVideoWithKling({
    prompt: params.prompt,
    aspectRatio: params.aspectRatio,
    durationSeconds: params.durationSeconds,
    imageBase64: params.referenceImage?.base64,
    imageMimeType: params.referenceImage?.mimeType,
  });
  if (klingBuf) {
    return { buffer: klingBuf, source: "kling" };
  }

  return null;
}
