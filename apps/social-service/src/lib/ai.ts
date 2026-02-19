import { internalFetch } from "./internal-fetch";
import { getServiceUrl } from "./env";

export type AiAction = "strategy" | "content" | "discovery" | "trend_analysis";

function getPlatformServiceUrl(): string {
  return getServiceUrl("PLATFORM_SERVICE_URL", "http://localhost:4002");
}

export async function getAiConfig(
  agencyId: string | null,
  action: AiAction = "content"
): Promise<{ apiKey: string; model: string; provider?: string }> {
  if (!agencyId) {
    const key = process.env.CLAUDE_API_KEY;
    if (!key) throw new Error("CLAUDE_API_KEY not set");
    return { apiKey: key, model: process.env.AI_MODEL || "claude-sonnet-4-20250514" };
  }
  try {
    const res = await internalFetch(
      `${getPlatformServiceUrl()}/internal/agency/${agencyId}/ai-config?action=${encodeURIComponent(action)}`
    );
    const data = (await res.json()) as {
      useSystemApi?: boolean;
      apiKey?: string;
      model?: string;
      provider?: string;
      providers?: { apiKey: string; model: string; provider: string }[];
    };
    if (!data.useSystemApi && data.apiKey) {
      return {
        apiKey: data.apiKey,
        model: data.model || "claude-sonnet-4-20250514",
        provider: data.provider,
      };
    }
    if (data.useSystemApi && Array.isArray(data.providers) && data.providers.length > 0) {
      const primary = data.providers[0];
      return {
        apiKey: primary.apiKey,
        model: primary.model || "claude-sonnet-4-20250514",
        provider: primary.provider,
      };
    }
  } catch (err) {
    console.warn("Failed to fetch AI config:", err);
  }
  const key = process.env.CLAUDE_API_KEY;
  if (!key) throw new Error("CLAUDE_API_KEY not set");
  return { apiKey: key, model: process.env.AI_MODEL || "claude-sonnet-4-20250514" };
}
