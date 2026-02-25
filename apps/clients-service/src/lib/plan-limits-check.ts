import { internalFetch } from "./internal-fetch";
import { getServiceUrl } from "./env";

export interface PlanLimits {
  maxClients?: number;
  maxContentPerMonth?: number;
}

export async function fetchPlanLimits(agencyId: string): Promise<PlanLimits> {
  const url = getServiceUrl("PLATFORM_SERVICE_URL", "http://localhost:4002");
  const res = await internalFetch(`${url}/internal/agency/${agencyId}/plan-limits`);
  if (!res.ok) return {};
  return res.json();
}

export async function checkClientLimit(agencyId: string, currentCount: number): Promise<{ allowed: boolean; reason?: string }> {
  const limits = await fetchPlanLimits(agencyId);
  const max = limits.maxClients;
  if (max == null || max <= 0) return { allowed: true };
  if (currentCount >= max) {
    return { allowed: false, reason: `Client limit reached (${max} per plan). Upgrade your plan to add more clients.` };
  }
  return { allowed: true };
}

export async function checkContentLimit(agencyId: string, currentCount: number): Promise<{ allowed: boolean; reason?: string }> {
  const limits = await fetchPlanLimits(agencyId);
  const max = limits.maxContentPerMonth;
  if (max == null || max <= 0) return { allowed: true };
  if (currentCount >= max) {
    return { allowed: false, reason: `Content limit reached (${max} per month). Upgrade your plan for more content.` };
  }
  return { allowed: true };
}
