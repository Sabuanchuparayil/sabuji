import { getAiConfig as sharedGetAiConfig, getServiceUrl } from "@sabuji/shared";
import { internalFetch } from "./internal-fetch";

export type AiAction = "strategy" | "content" | "discovery" | "trend_analysis";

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
