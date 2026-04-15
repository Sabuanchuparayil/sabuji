/**
 * Plan-based limits. creditExempt agencies get unlimited.
 * Uses DB: PlanLimit (templates) and AgencyPlanOverride (per-agency overrides).
 * Falls back to in-code defaults when DB has no rows.
 */
import { prisma } from "./db";

export interface PlanLimits {
  maxClients?: number;
  maxContentPerMonth?: number;
}

const DEFAULT_PLAN_LIMITS: Record<string, PlanLimits> = {
  starter: { maxClients: 1, maxContentPerMonth: 15 },
  growth: { maxClients: 1, maxContentPerMonth: 60 },
  business: { maxClients: 3, maxContentPerMonth: 200 },
  agency_starter: { maxClients: 10, maxContentPerMonth: 50 },
  agency_scale: { maxClients: 50, maxContentPerMonth: 500 },
  agency_unlimited: {},
  free: { maxClients: 1, maxContentPerMonth: 15 },
};

function parseEnvLimits(): Record<string, PlanLimits> | null {
  const raw = process.env.PLAN_LIMITS_JSON?.trim();
  if (!raw) return null;
  try {
    return JSON.parse(raw) as Record<string, PlanLimits>;
  } catch {
    return null;
  }
}

const envLimits = parseEnvLimits();
const fallbackByPlan = envLimits ?? DEFAULT_PLAN_LIMITS;

function mergeLimits(base: PlanLimits, override: Partial<PlanLimits>): PlanLimits {
  const result = { ...base };
  if (override.maxClients !== undefined) result.maxClients = override.maxClients;
  if (override.maxContentPerMonth !== undefined) result.maxContentPerMonth = override.maxContentPerMonth;
  return result;
}

/** Get limits for an agency by ID. Uses DB plans + agency override, falls back to defaults. */
export async function getPlanLimitsForAgency(agencyId: string): Promise<PlanLimits> {
  const agency = await prisma.agency.findUnique({
    where: { id: agencyId },
    include: { planOverride: true },
  });
  if (!agency) return {};
  if (agency.creditExempt) return {};

  const planKey = (agency.plan || "launch").toLowerCase();
  let base: PlanLimits = {};

  const planRow = await prisma.planLimit.findUnique({
    where: { plan: planKey, isActive: true },
  });
  if (planRow) {
    base = {
      maxClients: planRow.maxClients ?? undefined,
      maxContentPerMonth: planRow.maxContentPerMonth ?? undefined,
    };
  } else {
    base = fallbackByPlan[planKey] ?? fallbackByPlan.starter ?? {};
  }

  const override = agency.planOverride;
  if (override && (override.maxClients != null || override.maxContentPerMonth != null)) {
    return mergeLimits(base, {
      maxClients: override.maxClients ?? undefined,
      maxContentPerMonth: override.maxContentPerMonth ?? undefined,
    });
  }
  return base;
}

/** Sync version for callers that already have agency.plan and creditExempt. Used when agencyId not available. */
export async function getPlanLimits(plan: string, creditExempt: boolean, agencyId?: string): Promise<PlanLimits> {
  if (creditExempt) return {};
  if (agencyId) return getPlanLimitsForAgency(agencyId);

  const planKey = (plan || "launch").toLowerCase();
  const planRow = await prisma.planLimit.findUnique({
    where: { plan: planKey, isActive: true },
  });
  if (planRow) {
    return {
      maxClients: planRow.maxClients ?? undefined,
      maxContentPerMonth: planRow.maxContentPerMonth ?? undefined,
    };
  }
  return fallbackByPlan[planKey] ?? fallbackByPlan.starter ?? {};
}

export function checkClientLimit(current: number, limit: number | undefined): { allowed: boolean; reason?: string } {
  if (limit == null || limit <= 0) return { allowed: true };
  if (current >= limit) {
    return { allowed: false, reason: `Client limit reached (${limit} per plan). Upgrade your plan to add more clients.` };
  }
  return { allowed: true };
}

export function checkContentLimit(current: number, limit: number | undefined): { allowed: boolean; reason?: string } {
  if (limit == null || limit <= 0) return { allowed: true };
  if (current >= limit) {
    return { allowed: false, reason: `Content limit reached (${limit} per month). Upgrade your plan for more content.` };
  }
  return { allowed: true };
}

const PLAN_FEATURE_MAP: Record<string, string> = {
  ownApiKeys: "own_api",
  trendIntelligence: "trend_intelligence",
  adManagement: "ad_management",
  webhooks: "webhooks",
  socialListening: "social_listening",
};

/**
 * Sync PlanLimit boolean feature flags to AgencyFeature rows.
 * Called when a partner's plan changes so plan-granted features
 * match the active plan (including disabling features on downgrade).
 * Admin overrides via PUT /admin/agencies/:id/features/:feature
 * take effect immediately but will be re-evaluated on the next
 * plan change.
 */
export async function syncPlanFeatures(agencyId: string, plan: string): Promise<void> {
  const planKey = (plan || "launch").toLowerCase();
  const planRow = await prisma.planLimit.findUnique({
    where: { plan: planKey, isActive: true },
    select: {
      ownApiKeys: true,
      trendIntelligence: true,
      adManagement: true,
      webhooks: true,
      socialListening: true,
    },
  });

  const syncOne = async (featureKey: string, enabled: boolean) => {
    await prisma.agencyFeature.upsert({
      where: { agencyId_feature: { agencyId, feature: featureKey } },
      create: { agencyId, feature: featureKey, enabled },
      update: { enabled },
    });
  };

  if (!planRow) {
    for (const featureKey of Object.values(PLAN_FEATURE_MAP)) {
      await syncOne(featureKey, false);
    }
    return;
  }

  for (const [dbCol, featureKey] of Object.entries(PLAN_FEATURE_MAP)) {
    const enabled = !!(planRow as Record<string, unknown>)[dbCol];
    await syncOne(featureKey, enabled);
  }
}
