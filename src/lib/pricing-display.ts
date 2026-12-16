import { PLAN_MONTHLY_CREDITS, type PublicPlan } from "@/lib/plans-public-fallback";

export type BillingInterval = "monthly" | "annual";

export type PlanPrice =
  | { kind: "free" }
  | { kind: "custom" }
  | {
      kind: "paid";
      /** What the card shows next to "/mo". Annual plans show the monthly equivalent. */
      perMonthCents: number;
      /** Full charge for the year, only for annual billing. */
      billedYearlyCents?: number;
      /** Real saving against paying monthly for 12 months, rounded; omitted if there is none. */
      savingsPercent?: number;
    };

/**
 * `priceAnnualCents` is the yearly total, so it must be divided by 12 before
 * it sits next to "/mo".
 */
export const planPrice = (plan: PublicPlan, interval: BillingInterval): PlanPrice => {
  const monthly = plan.priceMonthlyCents;
  const annual = plan.priceAnnualCents;
  if (interval === "monthly") {
    if (monthly == null) return { kind: "custom" };
    return monthly === 0 ? { kind: "free" } : { kind: "paid", perMonthCents: monthly };
  }
  if (annual == null) {
    if (monthly == null) return { kind: "custom" };
    return monthly === 0 ? { kind: "free" } : { kind: "paid", perMonthCents: monthly };
  }
  if (annual === 0) return { kind: "free" };
  const savings =
    monthly && monthly > 0 ? Math.round((1 - annual / (monthly * 12)) * 100) : undefined;
  return {
    kind: "paid",
    perMonthCents: Math.round(annual / 12),
    billedYearlyCents: annual,
    ...(savings && savings > 0 ? { savingsPercent: savings } : {}),
  };
};

/** Shown on the toggle: the best real saving across plans, or nothing. */
export const maxAnnualSavingsPercent = (plans: PublicPlan[]): number | null => {
  const values = plans
    .map((p) => planPrice(p, "annual"))
    .flatMap((price) => (price.kind === "paid" && price.savingsPercent ? [price.savingsPercent] : []));
  return values.length > 0 ? Math.max(...values) : null;
};

export const formatDollars = (cents: number): string =>
  `$${(cents / 100).toFixed(cents % 100 === 0 ? 0 : 2)}`;

/** Mirrors the service-side plan-limit checks: a missing limit is unlimited; 0 means not included. */
export const isUnlimited = (value: number | null | undefined): boolean => value == null;

export const limitLabel = (value: number | null | undefined): string =>
  value == null ? "Unlimited" : value <= 0 ? "—" : String(value);

/** Card line for a limit, e.g. "5 brands", "Unlimited brands" or "No campaigns". */
export const limitLine = (
  value: number | null | undefined,
  singular: string,
  plural: string,
): string => {
  if (value == null || isUnlimited(value)) return `Unlimited ${plural}`;
  if (value <= 0) return `No ${plural}`;
  return `${value} ${value === 1 ? singular : plural}`;
};

export const planCredits = (plan: PublicPlan): number | null =>
  plan.monthlyCreditsIncluded ?? PLAN_MONTHLY_CREDITS[plan.plan] ?? null;

/** Display names of the given plan slugs that are actually on sale, in the grid's order. */
export const planNames = (slugs: readonly string[], plans: PublicPlan[]): string[] =>
  plans.filter((p) => slugs.includes(p.plan)).map((p) => p.displayName);

export const joinNames = (names: string[]): string =>
  names.length <= 1
    ? (names[0] ?? "")
    : `${names.slice(0, -1).join(", ")} & ${names[names.length - 1]}`;

export const freePlan = (plans: PublicPlan[]): PublicPlan | null =>
  plans.find((p) => p.priceMonthlyCents === 0) ?? null;

/** Plans for multi-brand work: the two with the highest brand limits (unlimited first). */
export const multiBrandPlanNames = (plans: PublicPlan[]): string[] =>
  [...plans]
    .filter((p) => p.maxClients == null || p.maxClients > 1)
    .sort((a, b) => (b.maxClients ?? Infinity) - (a.maxClients ?? Infinity))
    .slice(0, 2)
    .reverse()
    .map((p) => p.displayName);
