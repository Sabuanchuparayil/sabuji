import { getAiConfig as sharedGetAiConfig, getServiceUrl } from "@sabuji/shared";
import { internalFetch } from "./internal-fetch";

export type AiAction = "strategy" | "content" | "discovery" | "trend_analysis";

export type AiConfigProvider = { apiKey: string; model: string; provider: string };

/** Fetch full list of providers for fallback (e.g. on 429). Returns null if not available. */
export async function getAiConfigProviders(
  agencyId: string | null,
  action: AiAction
): Promise<AiConfigProvider[] | null> {
  if (!agencyId) return null;
  const platformUrl = getServiceUrl("PLATFORM_SERVICE_URL", "http://localhost:4002");
  try {
    const res = await internalFetch(
      `${platformUrl}/internal/agency/${agencyId}/ai-config?action=${encodeURIComponent(action)}`
    );
    const data = (await res.json()) as { useSystemApi?: boolean; providers?: AiConfigProvider[] };
    if (data.useSystemApi && Array.isArray(data.providers) && data.providers.length > 0) {
      return data.providers;
    }
  } catch (err) {
    console.warn("[getAiConfigProviders] fetch failed:", err);
  }
  return null;
}

export async function getAiConfig(
  agencyId: string | null,
  action: AiAction = "content"
) {
  const platformUrl = getServiceUrl("PLATFORM_SERVICE_URL", "http://localhost:4002");
  console.log(`[getAiConfig] agencyId=${agencyId}, action=${action}, platformUrl=${platformUrl}`);
  const config = await sharedGetAiConfig(agencyId, action, platformUrl, internalFetch);
  console.log(`[getAiConfig] result — provider: ${config.provider ?? "none"}, model: ${config.model}, keyLen: ${config.apiKey?.length ?? 0}`);
  return config;
}
