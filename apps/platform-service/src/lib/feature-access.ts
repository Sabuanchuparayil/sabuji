import { prisma } from "./db";
import { planLookupKeys } from "./plan-key";

export const KNOWN_FEATURES = [
  "own_api",
  "trend_intelligence",
  "ad_management",
  "webhooks",
  "social_listening",
] as const;
export type KnownFeature = (typeof KNOWN_FEATURES)[number];

export const PLAN_FEATURE_COL: Record<string, string> = {
  own_api: "ownApiKeys",
  trend_intelligence: "trendIntelligence",
  ad_management: "adManagement",
  webhooks: "webhooks",
  social_listening: "socialListening",
};

export async function isFeatureEnabled(agencyId: string, feature: string): Promise<boolean> {
  const row = await prisma.agencyFeature.findUnique({
    where: { agencyId_feature: { agencyId, feature } },
  });
  if (row?.enabled) return true;

  const col = PLAN_FEATURE_COL[feature];
  if (!col) return false;
  const agency = await prisma.agency.findUnique({ where: { id: agencyId }, select: { plan: true } });
  if (!agency?.plan) return false;
  const planRow = await prisma.planLimit.findFirst({
    where: { plan: { in: planLookupKeys(agency.plan) }, isActive: true },
    select: { [col]: true },
  });
  if (!planRow) return false;
  return !!(planRow as Record<string, unknown>)[col];
}

export async function getAllFeaturesForAgency(agencyId: string): Promise<Record<string, boolean>> {
  const rows = await prisma.agencyFeature.findMany({ where: { agencyId } });
  const map = new Map(rows.map((r) => [r.feature, r.enabled]));

  const agency = await prisma.agency.findUnique({ where: { id: agencyId }, select: { plan: true } });
  const planRow = agency?.plan
    ? await prisma.planLimit.findFirst({
        where: { plan: { in: planLookupKeys(agency.plan) }, isActive: true },
        select: {
          ownApiKeys: true,
          trendIntelligence: true,
          adManagement: true,
          webhooks: true,
          socialListening: true,
        },
      })
    : null;

  const result: Record<string, boolean> = {};
  for (const f of KNOWN_FEATURES) {
    const fromDb = map.get(f) ?? false;
    const planCol = PLAN_FEATURE_COL[f];
    const fromPlan = planRow ? !!(planRow as Record<string, unknown>)[planCol] : false;
    result[f] = fromDb || fromPlan;
  }
  return result;
}
