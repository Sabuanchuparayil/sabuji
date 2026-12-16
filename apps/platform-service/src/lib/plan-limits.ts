/**
 * Plan-based limits. creditExempt agencies get unlimited.
 * Uses DB: PlanLimit (templates) and AgencyPlanOverride (per-agency overrides).
 * Falls back to in-code defaults when DB has no rows.
 */
import { prisma } from "./db";
import { DEFAULT_PLAN_SLUG, normalizePlanKey, planLookupKeys } from "./plan-key";

export interface PlanLimits {
  maxClients?: number;
  maxContentPerMonth?: number;
  maxCampaigns?: number;
  maxTeamMembers?: number;
  maxPlatformConnections?: number;
  maxApiCallsPerMonth?: number;
}

/** Mirrors the live PlanLimit rows; used only when a plan has no active row. */
const LAUNCH_LIMITS: PlanLimits = { maxClients: 1, maxContentPerMonth: 10, maxCampaigns: 0, maxTeamMembers: 1, maxPlatformConnections: 0, maxApiCallsPerMonth: 100 };

const DEFAULT_PLAN_LIMITS: Record<string, PlanLimits> = {
  launch:     LAUNCH_LIMITS,
  free:       LAUNCH_LIMITS,
  starter:    { maxClients: 5,  maxContentPerMonth: 50,  maxCampaigns: 5,  maxTeamMembers: 2,  maxPlatformConnections: 10, maxApiCallsPerMonth: 500 },
  pro:        { maxClients: 10, maxContentPerMonth: 200, maxCampaigns: 25, maxTeamMembers: 10, maxPlatformConnections: 50, maxApiCallsPerMonth: 5000 },
  enterprise: { maxClients: 30 }, // other caps intentionally unset — unlimited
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
  if (override.maxCampaigns !== undefined) result.maxCampaigns = override.maxCampaigns;
  if (override.maxTeamMembers !== undefined) result.maxTeamMembers = override.maxTeamMembers;
  if (override.maxPlatformConnections !== undefined) result.maxPlatformConnections = override.maxPlatformConnections;
  if (override.maxApiCallsPerMonth !== undefined) result.maxApiCallsPerMonth = override.maxApiCallsPerMonth;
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

  const planKey = normalizePlanKey(agency.plan);
  let base: PlanLimits = {};

  const planRow = await prisma.planLimit.findFirst({
    where: { plan: { in: planLookupKeys(planKey) }, isActive: true },
  });
  if (planRow) {
    base = {
      maxClients: planRow.maxClients ?? undefined,
      maxContentPerMonth: planRow.maxContentPerMonth ?? undefined,
      maxCampaigns: planRow.maxCampaigns ?? undefined,
      maxTeamMembers: planRow.maxTeamMembers ?? undefined,
      maxPlatformConnections: planRow.maxPlatformConnections ?? undefined,
      maxApiCallsPerMonth: planRow.maxApiCallsPerMonth ?? undefined,
    };
  } else {
    base = fallbackByPlan[planKey] ?? fallbackByPlan[DEFAULT_PLAN_SLUG] ?? {};
  }

  const override = agency.planOverride;
  if (
    override &&
    (override.maxClients != null ||
      override.maxContentPerMonth != null ||
      override.maxCampaigns != null ||
      override.maxTeamMembers != null ||
      override.maxPlatformConnections != null ||
      override.maxApiCallsPerMonth != null)
  ) {
    return mergeLimits(base, {
      maxClients: override.maxClients ?? undefined,
      maxContentPerMonth: override.maxContentPerMonth ?? undefined,
      maxCampaigns: override.maxCampaigns ?? undefined,
      maxTeamMembers: override.maxTeamMembers ?? undefined,
      maxPlatformConnections: override.maxPlatformConnections ?? undefined,
      maxApiCallsPerMonth: override.maxApiCallsPerMonth ?? undefined,
    });
  }
  return base;
}

/** Sync version for callers that already have agency.plan and creditExempt. Used when agencyId not available. */
export async function getPlanLimits(plan: string, creditExempt: boolean, agencyId?: string): Promise<PlanLimits> {
  if (creditExempt) return {};
  if (agencyId) return getPlanLimitsForAgency(agencyId);

  const planKey = normalizePlanKey(plan);
  const planRow = await prisma.planLimit.findFirst({
    where: { plan: { in: planLookupKeys(planKey) }, isActive: true },
  });
  if (planRow) {
    return {
      maxClients: planRow.maxClients ?? undefined,
      maxContentPerMonth: planRow.maxContentPerMonth ?? undefined,
      maxCampaigns: planRow.maxCampaigns ?? undefined,
      maxTeamMembers: planRow.maxTeamMembers ?? undefined,
      maxPlatformConnections: planRow.maxPlatformConnections ?? undefined,
      maxApiCallsPerMonth: planRow.maxApiCallsPerMonth ?? undefined,
    };
  }
  return fallbackByPlan[planKey] ?? fallbackByPlan[DEFAULT_PLAN_SLUG] ?? {};
}

/** A missing limit is unlimited; 0 means the plan does not include the item. */
export function checkClientLimit(current: number, limit: number | undefined): { allowed: boolean; reason?: string } {
  if (limit == null) return { allowed: true };
  if (current >= Math.max(limit, 0)) {
    return { allowed: false, reason: `Client limit reached (${limit} per plan). Upgrade your plan to add more clients.` };
  }
  return { allowed: true };
}

export function checkContentLimit(current: number, limit: number | undefined): { allowed: boolean; reason?: string } {
  if (limit == null) return { allowed: true };
  if (current >= Math.max(limit, 0)) {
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
 * Called when a partner's plan changes. Only ENABLES features that
 * the new plan grants — never disables features that an admin
 * manually enabled. Downgrade revocation is handled automatically
 * by getAllFeaturesForAgency / isFeatureEnabled which check the
 * plan's PlanLimit row directly (fromDb || fromPlan).
 */
export async function syncPlanFeatures(agencyId: string, plan: string): Promise<void> {
  const planKey = normalizePlanKey(plan);
  const planRow = await prisma.planLimit.findFirst({
    where: { plan: { in: planLookupKeys(planKey) }, isActive: true },
    select: {
      ownApiKeys: true,
      trendIntelligence: true,
      adManagement: true,
      webhooks: true,
      socialListening: true,
    },
  });

  if (!planRow) return;

  for (const [dbCol, featureKey] of Object.entries(PLAN_FEATURE_MAP)) {
    const planGrants = !!(planRow as Record<string, unknown>)[dbCol];
    if (!planGrants) continue;
    await prisma.agencyFeature.upsert({
      where: { agencyId_feature: { agencyId, feature: featureKey } },
      create: { agencyId, feature: featureKey, enabled: true },
      update: { enabled: true },
    });
  }
}
