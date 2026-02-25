export type AiAction = "strategy" | "content" | "discovery" | "trend_analysis";

export interface AiConfig {
  apiKey: string;
  model: string;
  provider?: string;
}

const DEFAULT_MODEL = "claude-sonnet-4-20250514";

export function getSystemAiConfig(): AiConfig {
  const key = process.env.CLAUDE_API_KEY;
  if (!key) throw new Error("CLAUDE_API_KEY not set");
  return { apiKey: key, model: process.env.AI_MODEL || DEFAULT_MODEL };
}

export function parseAiConfigResponse(data: {
  useSystemApi?: boolean;
  apiKey?: string;
  model?: string;
  provider?: string;
  providers?: { apiKey: string; model: string; provider: string }[];
}): AiConfig | null {
  if (!data.useSystemApi && data.apiKey) {
    return {
      apiKey: data.apiKey,
      model: data.model || DEFAULT_MODEL,
      provider: data.provider,
    };
  }
  if (data.useSystemApi && Array.isArray(data.providers) && data.providers.length > 0) {
    const primary = data.providers[0];
    return {
      apiKey: primary.apiKey,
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
