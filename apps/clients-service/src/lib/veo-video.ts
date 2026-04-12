/**
 * Phase 1: Google Gemini API — Veo 2 text-to-video + image-to-video (predictLongRunning + poll).
 * Uses the same API key style as image generation (Admin AI / GEMINI_API_KEY).
 */

const GEMINI_BASE = "https://generativelanguage.googleapis.com/v1beta";
const DEFAULT_MODEL = "veo-2.0-generate-001";
const POLL_INTERVAL_MS = 10_000;
const MAX_POLLS = 120; // ~20 min

export interface VeoVideoParams {
  apiKey: string;
  model?: string;
  prompt: string;
  aspectRatio?: "16:9" | "9:16";
  referenceImage?: { base64: string; mimeType: string };
}

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

/**
 * Run Veo predictLongRunning, poll until done, download MP4 bytes.
 */
export async function generateVideoWithVeo(params: VeoVideoParams): Promise<Buffer> {
  const model = params.model?.trim() || DEFAULT_MODEL;
  const startUrl = `${GEMINI_BASE}/models/${model}:predictLongRunning?key=${encodeURIComponent(params.apiKey)}`;

  const instance: Record<string, unknown> = {
    prompt: `${params.prompt}. Professional short video suitable for social media.`,
  };

  if (params.referenceImage) {
    instance.referenceImages = [
      {
        image: {
          inlineData: {
            mimeType: params.referenceImage.mimeType || "image/png",
            data: params.referenceImage.base64,
          },
        },
        referenceType: "asset",
      },
    ];
  }

  const body: Record<string, unknown> = {
    instances: [instance],
    parameters: {
      aspectRatio: params.aspectRatio ?? "16:9",
    },
  };

  const startRes = await fetch(startUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  if (!startRes.ok) {
    const errText = await startRes.text().catch(() => "");
    throw new Error(`Veo start failed ${startRes.status}: ${errText.slice(0, 800)}`);
  }

  const startJson = (await startRes.json()) as { name?: string; error?: unknown };
  const opName = startJson.name;
  if (!opName) {
    throw new Error(`Veo: missing operation name: ${JSON.stringify(startJson).slice(0, 500)}`);
  }

  const pollUrl = `${GEMINI_BASE}/${opName}?key=${encodeURIComponent(params.apiKey)}`;

  for (let i = 0; i < MAX_POLLS; i++) {
    if (i > 0) await sleep(POLL_INTERVAL_MS);
    const pollRes = await fetch(pollUrl);
    if (!pollRes.ok) {
      console.warn(`[veo-video] poll HTTP ${pollRes.status}, retrying`);
      continue;
    }

    let data: {
      done?: boolean;
      error?: { message?: string; code?: number };
      response?: {
        generateVideoResponse?: {
          generatedSamples?: Array<{ video?: { uri?: string } }>;
        };
      };
    };
    try {
      data = (await pollRes.json()) as typeof data;
    } catch {
      console.warn("[veo-video] poll response not JSON, retrying");
      continue;
    }

    if (data.error) {
      throw new Error(`Veo operation error: ${JSON.stringify(data.error)}`);
    }

    if (data.done) {
      const uri =
        data.response?.generateVideoResponse?.generatedSamples?.[0]?.video?.uri;
      if (!uri) {
        throw new Error(`Veo: completed but no video URI: ${JSON.stringify(data).slice(0, 600)}`);
      }
      const videoRes = await fetch(uri, {
        headers: { "x-goog-api-key": params.apiKey },
        redirect: "follow",
      });
      if (!videoRes.ok) {
        const t = await videoRes.text().catch(() => "");
        throw new Error(`Veo download failed ${videoRes.status}: ${t.slice(0, 400)}`);
      }
      return Buffer.from(await videoRes.arrayBuffer());
    }
  }

  throw new Error("Veo video generation timed out");
}
