import { DEFAULT_GEMINI_API_MODEL, normalizeGeminiModelId } from "./gemini-model";

export type AiAction =
  | "strategy"
  | "content"
  | "discovery"
  | "trend_analysis"
  | "pulse_chat"
  | "intelligence"
  | "image_generation"
  | "video_generation";

export interface AiConfig {
  apiKey: string;
  model: string;
  provider?: string;
}

/** Default Anthropic model when AI_MODEL is unset (platform settings or env). */
export const DEFAULT_CLAUDE_MODEL = "claude-sonnet-4-6";
const DEFAULT_MODEL = DEFAULT_CLAUDE_MODEL;
const DEFAULT_OPENAI_MODEL = "gpt-4o";
const DEFAULT_GEMINI_MODEL = DEFAULT_GEMINI_API_MODEL;

export function getSystemAiConfig(): AiConfig {
  const provider = process.env.AI_PROVIDER?.toLowerCase();

  if (provider === "google" || provider === "gemini") {
    const key = process.env.GOOGLE_AI_KEY || process.env.GEMINI_API_KEY;
    if (!key) throw new Error("GOOGLE_AI_KEY or GEMINI_API_KEY not set (AI_PROVIDER=google)");
    return {
      apiKey: key,
      model: normalizeGeminiModelId(process.env.AI_MODEL || DEFAULT_GEMINI_MODEL),
      provider: "google",
    };
  }

  if (provider === "openai") {
    const key = process.env.OPENAI_API_KEY;
    if (!key) throw new Error("OPENAI_API_KEY not set (AI_PROVIDER=openai)");
    return { apiKey: key, model: process.env.AI_MODEL || DEFAULT_OPENAI_MODEL, provider: "openai" };
  }

  const key = process.env.CLAUDE_API_KEY || process.env.OPENAI_API_KEY;
  if (!key) throw new Error("CLAUDE_API_KEY or OPENAI_API_KEY must be set");

  if (!process.env.CLAUDE_API_KEY && process.env.OPENAI_API_KEY) {
    return { apiKey: key, model: process.env.AI_MODEL || DEFAULT_OPENAI_MODEL, provider: "openai" };
  }

  return { apiKey: key, model: process.env.AI_MODEL || DEFAULT_MODEL };
}

export function parseAiConfigResponse(data: {
  useSystemApi?: boolean;
  apiKey?: string;
  model?: string;
  provider?: string;
  providers?: { apiKey: string; model: string; provider: string }[];
}): AiConfig | null {
  if (!data.useSystemApi && data.apiKey?.trim()) {
    return {
      apiKey: data.apiKey.trim(),
      model: data.model || DEFAULT_MODEL,
      provider: data.provider,
    };
  }
  if (data.useSystemApi && Array.isArray(data.providers) && data.providers.length > 0) {
    const validProviders = filterValidProviders(data.providers);
    if (validProviders.length === 0) return null;
    const primary = validProviders[0];
    return {
      apiKey: primary.apiKey.trim(),
      model: primary.model || DEFAULT_MODEL,
      provider: primary.provider,
    };
  }
  return null;
}

export async function getAiConfig(
  agencyId: string | null,
  action: AiAction,
  platformUrl: string,
  fetchFn: (url: string) => Promise<Response>
): Promise<AiConfig> {
  if (!agencyId) return getSystemAiConfig();
  try {
    const res = await fetchFn(
      `${platformUrl}/internal/agency/${agencyId}/ai-config?action=${encodeURIComponent(action)}`
    );
    const data = (await res.json()) as Parameters<typeof parseAiConfigResponse>[0];
    const parsed = parseAiConfigResponse(data);
    if (parsed) return parsed;
  } catch (err) {
    console.warn("Failed to fetch AI config:", err);
  }
  return getSystemAiConfig();
}

/**
 * Filter a list of provider configs to only include those with non-empty API keys.
 * Returns the filtered list (may be empty).
 */
export function filterValidProviders<T extends { apiKey: string }>(providers: T[]): T[] {
  return providers.filter((p) => p.apiKey?.trim());
}
