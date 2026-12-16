/**
 * Agency plan slugs. New agencies are stored as "launch", while the live free PlanLimit row is
 * "free"; both mean the free Launch plan. Paid slugs: starter (Solo), pro (Team), enterprise.
 */
export const FREE_PLAN_SLUGS = ["launch", "free"] as const;

export const DEFAULT_PLAN_SLUG = "launch";

export function normalizePlanKey(plan: string | null | undefined): string {
  const key = (plan ?? "").trim().toLowerCase();
  return key || DEFAULT_PLAN_SLUG;
}

export function isFreePlanKey(plan: string | null | undefined): boolean {
  return (FREE_PLAN_SLUGS as readonly string[]).includes(normalizePlanKey(plan));
}

/** Slugs to try when reading a PlanLimit row, so "launch" finds the "free" row and vice versa. */
export function planLookupKeys(plan: string | null | undefined): string[] {
  const key = normalizePlanKey(plan);
  return isFreePlanKey(key) ? [...FREE_PLAN_SLUGS] : [key];
}
