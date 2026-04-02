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
    return { allowed: false, reason: `Brand limit reached (${max} per plan). Upgrade your plan to add more brands.` };
  }
  return { allowed: true };
}

export async function checkContentLimit(agencyId: string, currentCount: number): Promise<{ allowed: boolean; reason?: string }> {
  const limits = await fetchPlanLimits(agencyId);
  const max = limits.maxContentPerMonth;
  if (max == null || max <= 0) return { allowed: true };
  if (currentCount >= max) {
    return { allowed: false, reason: `Monthly content limit reached (${max} per month). Upgrade your plan to create more content.` };
  }
  return { allowed: true };
}

export async function checkAddonEnabled(agencyId: string, addon: "seo_tools" | "google_integration"): Promise<boolean> {
  try {
    const url = getServiceUrl("PLATFORM_SERVICE_URL", "http://localhost:4002");
    const res = await internalFetch(`${url}/internal/agency/${agencyId}/addon/${addon}`);
    if (!res.ok) return false;
    const data = (await res.json()) as { enabled?: boolean };
    return !!data.enabled;
  } catch {
    return false;
  }
}

const CREDIT_UNREACHABLE = "Unable to verify credits. Try again shortly.";

export async function checkCreditsAndDeduct(agencyId: string, amount: number): Promise<{ allowed: boolean; reason?: string }> {
  try {
    const url = getServiceUrl("PLATFORM_SERVICE_URL", "http://localhost:4002");
    const checkRes = await internalFetch(`${url}/internal/credits/check`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ agencyId, required: amount }),
    });
    if (!checkRes.ok) {
      return { allowed: false, reason: CREDIT_UNREACHABLE };
    }
    const checkData = (await checkRes.json()) as { allowed?: boolean; reason?: string };
    if (!checkData.allowed) return { allowed: false, reason: checkData.reason ?? "Insufficient credits" };

    const deductRes = await internalFetch(`${url}/internal/credits/deduct`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ agencyId, amount }),
    });
    if (!deductRes.ok) {
      const errBody = (await deductRes.json().catch(() => ({}))) as { error?: string };
      return { allowed: false, reason: errBody.error ?? "Could not deduct credits" };
    }
    return { allowed: true };
  } catch {
    return { allowed: false, reason: CREDIT_UNREACHABLE };
  }
}
