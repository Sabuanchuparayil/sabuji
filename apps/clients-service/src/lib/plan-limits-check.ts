import { internalFetch } from "./internal-fetch";
import { getServiceUrl } from "./env";

export interface PlanLimits {
  maxClients?: number;
  maxContentPerMonth?: number;
  maxCampaigns?: number;
  maxTeamMembers?: number;
  maxPlatformConnections?: number;
  maxApiCallsPerMonth?: number;
}

/** A missing limit is unlimited; 0 means the plan does not include the item. */
export async function fetchPlanLimits(agencyId: string): Promise<PlanLimits> {
  const url = getServiceUrl("PLATFORM_SERVICE_URL", "http://localhost:4002");
  const res = await internalFetch(`${url}/internal/agency/${agencyId}/plan-limits`);
  if (!res.ok) return {};
  return res.json();
}

export async function checkClientLimit(agencyId: string, currentCount: number): Promise<{ allowed: boolean; reason?: string }> {
  const limits = await fetchPlanLimits(agencyId);
  const max = limits.maxClients;
  if (max == null) return { allowed: true };
  if (currentCount >= Math.max(max, 0)) {
    return { allowed: false, reason: `Brand limit reached (${max} per plan). Upgrade your plan to add more brands.` };
  }
  return { allowed: true };
}

/** Pass the projected total for the month *after* the operation (e.g. `count + n` for `n` new items). */
export async function checkContentLimit(agencyId: string, projectedCount: number): Promise<{ allowed: boolean; reason?: string }> {
  const limits = await fetchPlanLimits(agencyId);
  const max = limits.maxContentPerMonth;
  if (max == null) return { allowed: true };
  if (projectedCount > Math.max(max, 0)) {
    return { allowed: false, reason: `Monthly content limit reached (${max} per month). Upgrade your plan to create more content.` };
  }
  return { allowed: true };
}

export async function checkCampaignLimit(agencyId: string, projectedActiveCount: number): Promise<{ allowed: boolean; reason?: string }> {
  const limits = await fetchPlanLimits(agencyId);
  const max = limits.maxCampaigns;
  if (max == null) return { allowed: true };
  if (projectedActiveCount > Math.max(max, 0)) {
    return { allowed: false, reason: `Active campaign limit reached (${max} per plan). Upgrade your plan or pause a campaign.` };
  }
  return { allowed: true };
}

export async function checkTeamMemberLimit(agencyId: string, projectedCount: number): Promise<{ allowed: boolean; reason?: string }> {
  const limits = await fetchPlanLimits(agencyId);
  const max = limits.maxTeamMembers;
  if (max == null) return { allowed: true };
  if (projectedCount > Math.max(max, 0)) {
    return { allowed: false, reason: `Team member limit reached (${max} per plan). Upgrade your plan to invite more users.` };
  }
  return { allowed: true };
}

export async function checkPlatformConnectionLimit(
  agencyId: string,
  projectedCount: number
): Promise<{ allowed: boolean; reason?: string }> {
  const limits = await fetchPlanLimits(agencyId);
  const max = limits.maxPlatformConnections;
  if (max == null) return { allowed: true };
  if (projectedCount > Math.max(max, 0)) {
    return { allowed: false, reason: `Platform connection limit reached (${max} per plan). Upgrade your plan to connect more channels.` };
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

/** Fire-and-forget: record credit usage on the platform ApiUsage table. */
export function recordUsage(agencyId: string, action: string, count = 1): void {
  const url = getServiceUrl("PLATFORM_SERVICE_URL", "http://localhost:4002");
  internalFetch(`${url}/internal/api-usage/record`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ agencyId, action, count }),
  }).catch(() => {});
}

/** Fire-and-forget: refund credits back to the agency after a failed action. */
export async function refundCredits(agencyId: string, amount: number): Promise<void> {
  const url = getServiceUrl("PLATFORM_SERVICE_URL", "http://localhost:4002");
  await internalFetch(`${url}/internal/credits/refund`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ agencyId, amount }),
  }).catch(() => {});
}

/** Fire-and-forget: increment spentThisMonth on the ClientCreditAllocation.
 *  Only operates if the client has an allocation row. */
export function incrementClientSpent(clientId: string, amount: number): void {
  import("./db").then(({ prisma }) => {
    prisma.clientCreditAllocation
      .updateMany({
        where: { clientId },
        data: { spentThisMonth: { increment: amount } },
      })
      .catch(() => {});
  });
}

const CREDIT_UNREACHABLE = "Unable to verify credits. Try again shortly.";

export async function checkCreditsAndDeduct(agencyId: string, amount: number): Promise<{ allowed: boolean; reason?: string }> {
  const url = getServiceUrl("PLATFORM_SERVICE_URL", "http://localhost:4002");
  const idempotencyKey = `${agencyId}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  const maxAttempts = 3;
  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    try {
      const deductRes = await internalFetch(`${url}/internal/credits/reserve`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": idempotencyKey,
        },
        body: JSON.stringify({ agencyId, amount, idempotencyKey }),
      });
      if (deductRes.ok) return { allowed: true };
      if (deductRes.status === 402) {
        const errBody = (await deductRes.json().catch(() => ({}))) as { error?: string };
        return { allowed: false, reason: errBody.error ?? "Insufficient credits" };
      }
      if (deductRes.status < 500 && deductRes.status !== 408 && deductRes.status !== 429) {
        return { allowed: false, reason: CREDIT_UNREACHABLE };
      }
    } catch {
      /* retry transient network failures */
    }
    if (attempt < maxAttempts - 1) {
      await new Promise((r) => setTimeout(r, 250 * (attempt + 1)));
    }
  }
  return { allowed: false, reason: CREDIT_UNREACHABLE };
}

export interface VideoPolicy {
  allowed: boolean;
  mode: "exempt" | "included" | "addon" | "trial" | null;
  creditsRequired: number;
  trialRemaining: number | null;
  trialMaxSeconds: number | null;
  creditWeight: number;
  reason?: string;
}

export async function fetchVideoPolicy(agencyId: string): Promise<VideoPolicy | null> {
  try {
    const url = getServiceUrl("PLATFORM_SERVICE_URL", "http://localhost:4002");
    const res = await internalFetch(`${url}/internal/agency/${agencyId}/video-policy`);
    if (!res.ok) return null;
    return (await res.json()) as VideoPolicy;
  } catch {
    return null;
  }
}
