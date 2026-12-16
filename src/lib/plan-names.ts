/**
 * Agency plan display names. Slugs are stored on agencies, subscriptions and Stripe metadata
 * and must not change; only these labels do. The business product (app.sabujipro.com) has its
 * own Free / Growth / Scale / Pro plans, so agency plans use different names.
 *
 * Live slugs: free, starter, pro, enterprise. Agencies store the free plan as `launch`, while its
 * PlanLimit row is `free`; both mean Launch. `scale` is reserved for the future Network plan.
 */
export const AGENCY_PLAN_NAMES = {
  free: "Launch",
  launch: "Launch",
  starter: "Solo",
  pro: "Team",
  scale: "Network",
  enterprise: "Enterprise",
} as const;

export type AgencyPlanSlug = keyof typeof AGENCY_PLAN_NAMES;

/** Names the live plans had before the rename, which the database may still hold. */
const LEGACY_PLAN_NAMES: Partial<Record<AgencyPlanSlug, string>> = {
  free: "Free",
  starter: "Starter",
  pro: "Pro",
};

const isAgencyPlanSlug = (value: string): value is AgencyPlanSlug =>
  Object.prototype.hasOwnProperty.call(AGENCY_PLAN_NAMES, value);

/** Display name for a plan slug; unknown slugs are title-cased rather than hidden. */
export const planDisplayName = (slug: string | null | undefined): string => {
  const key = (slug ?? "").trim().toLowerCase();
  if (!key) return AGENCY_PLAN_NAMES.free;
  if (isAgencyPlanSlug(key)) return AGENCY_PLAN_NAMES[key];
  return key.charAt(0).toUpperCase() + key.slice(1);
};

/** Keeps admin-edited names, but replaces the old default name for that slug. */
export const normalizePlanDisplayName = (
  slug: string,
  displayName: string | null | undefined,
): string => {
  const key = slug.trim().toLowerCase();
  const name = displayName?.trim();
  if (!name) return planDisplayName(key);
  if (isAgencyPlanSlug(key) && LEGACY_PLAN_NAMES[key] === name) return AGENCY_PLAN_NAMES[key];
  return name;
};

const FREE_PLAN_SLUGS: readonly string[] = ["free", "launch"];

const planKey = (slug: string | null | undefined): string => {
  const key = (slug ?? "").trim().toLowerCase();
  return FREE_PLAN_SLUGS.includes(key) || !key ? "free" : key;
};

/** True when two slugs name the same plan, e.g. an agency on "launch" and the "free" plan row. */
export const isSamePlan = (a: string | null | undefined, b: string | null | undefined): boolean =>
  planKey(a) === planKey(b);

export const isFreePlan = (slug: string | null | undefined): boolean => planKey(slug) === "free";
