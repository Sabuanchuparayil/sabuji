import { internalFetch } from "./internal-fetch";
import { getServiceUrl } from "./env";

export interface PlanLimits {
  maxPlatformConnections?: number;
}

export async function fetchPlanLimits(agencyId: string): Promise<PlanLimits> {
  const url = getServiceUrl("PLATFORM_SERVICE_URL", "http://localhost:4002");
  const res = await internalFetch(`${url}/internal/agency/${agencyId}/plan-limits`);
  if (!res.ok) return {};
  return res.json();
}

export async function checkPlatformConnectionLimit(
  agencyId: string,
  projectedCount: number
): Promise<{ allowed: boolean; reason?: string }> {
  const limits = await fetchPlanLimits(agencyId);
  const max = limits.maxPlatformConnections;
  if (max == null) return { allowed: true };
  if (projectedCount > Math.max(max, 0)) {
    return {
      allowed: false,
      reason: `Platform connection limit reached (${max} per plan). Upgrade your plan to connect more channels.`,
    };
  }
  return { allowed: true };
}
