/**
 * Two-proportion pooled z-test for binomial rates (e.g. engagements / reach).
 * Returns null if undefined or invalid (empty samples, degenerate p).
 */
export function twoProportionZScore(successes1: number, trials1: number, successes2: number, trials2: number): number | null {
  if (trials1 < 1 || trials2 < 1) return null;
  const p1 = successes1 / trials1;
  const p2 = successes2 / trials2;
  const pPool = (successes1 + successes2) / (trials1 + trials2);
  if (pPool <= 0 || pPool >= 1) return null;
  const se = Math.sqrt(pPool * (1 - pPool) * (1 / trials1 + 1 / trials2));
  if (!Number.isFinite(se) || se <= 0) return null;
  return (p1 - p2) / se;
}

/** Trials for rate: prefer reach, else impressions. */
export function metricTrials(totalReach: number, totalImpressions: number): number {
  if (totalReach > 0) return totalReach;
  return totalImpressions;
}
