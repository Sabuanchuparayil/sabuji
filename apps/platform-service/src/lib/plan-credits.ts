import { normalizePlanKey } from "./plan-key";

/**
 * Monthly credit allowance per plan. Keep in sync with seed-plans.ts
 * `monthlyCreditsIncluded` and the public pricing fallback.
 *
 * `null` means unlimited (enterprise) — those agencies should be creditExempt,
 * not given a zero wallet.
 */
export const PLAN_MONTHLY_CREDITS: Record<string, number | null> = {
  launch: 25,
  free: 25,
  starter: 100,
  pro: 200,
  enterprise: null,
  // Legacy slugs with no live plan; kept so any agency still on them keeps its allowance.
  growth: 500,
  scale: 1000,
};

export function includedCreditsForPlan(plan: string | null | undefined): number {
  const key = normalizePlanKey(plan);
  const allowance = PLAN_MONTHLY_CREDITS[key];
  if (allowance == null) return 0;
  return allowance;
}

/** Starting wallet: plan inclusion plus any signup coupon bonus. */
export function startingCreditsForPlan(plan: string | null | undefined, bonusCredits = 0): number {
  const bonus = Number.isFinite(bonusCredits) ? Math.max(0, Math.floor(bonusCredits)) : 0;
  return includedCreditsForPlan(plan) + bonus;
}
