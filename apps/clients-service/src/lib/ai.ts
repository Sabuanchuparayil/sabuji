import { getAiConfig as sharedGetAiConfig, getServiceUrl } from "@sabuji/shared";
import { internalFetch } from "./internal-fetch";

export type AiAction = "strategy" | "content" | "discovery" | "trend_analysis";

export async function getAiConfig(
  agencyId: string | null,
  action: AiAction = "content"
) {
  return sharedGetAiConfig(
    agencyId,
    action,
    getServiceUrl("PLATFORM_SERVICE_URL", "http://localhost:4002"),
    internalFetch
  );
}
