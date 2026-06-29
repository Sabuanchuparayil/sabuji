/**
 * Per-dimension industry reference weights (multiplied by overall category median).
 *
 * Dimension keys must match `PULSE_DIMENSION_ORDER` in
 * `src/lib/presence-dimension-copy.ts` so the benchmark page chart
 * shows industry-specific references for every bar.
 */
const DIMENSION_WEIGHTS: Record<string, Partial<Record<string, number>>> = {
  restaurant:  { contentQuality: 1.05, postingConsistency: 0.90, engagementRate: 1.08, seoHealth: 0.92, brandVoiceConsistency: 0.95, sentimentHealth: 1.02, competitorGap: 1.00 },
  fashion:     { contentQuality: 1.08, postingConsistency: 1.05, engagementRate: 1.15, seoHealth: 0.88, brandVoiceConsistency: 1.10, sentimentHealth: 0.98, competitorGap: 1.05 },
  retail:      { contentQuality: 1.00, postingConsistency: 0.95, engagementRate: 1.05, seoHealth: 0.95, brandVoiceConsistency: 1.00, sentimentHealth: 1.00, competitorGap: 1.00 },
  ecommerce:   { contentQuality: 0.98, postingConsistency: 1.00, engagementRate: 1.00, seoHealth: 1.05, brandVoiceConsistency: 0.95, sentimentHealth: 0.98, competitorGap: 1.02 },
  healthcare:  { contentQuality: 1.02, postingConsistency: 0.85, engagementRate: 0.85, seoHealth: 1.08, brandVoiceConsistency: 1.05, sentimentHealth: 1.10, competitorGap: 0.95 },
  technology:  { contentQuality: 1.05, postingConsistency: 0.95, engagementRate: 0.90, seoHealth: 1.10, brandVoiceConsistency: 1.00, sentimentHealth: 0.95, competitorGap: 1.08 },
  salon:       { contentQuality: 1.02, postingConsistency: 1.00, engagementRate: 1.12, seoHealth: 0.90, brandVoiceConsistency: 1.05, sentimentHealth: 1.05, competitorGap: 0.98 },
  clinic:      { contentQuality: 1.00, postingConsistency: 0.88, engagementRate: 0.82, seoHealth: 1.10, brandVoiceConsistency: 1.05, sentimentHealth: 1.12, competitorGap: 0.95 },
  agency:      { contentQuality: 1.08, postingConsistency: 1.02, engagementRate: 1.00, seoHealth: 1.05, brandVoiceConsistency: 1.10, sentimentHealth: 0.95, competitorGap: 1.10 },
};

const DEFAULT_WEIGHTS: Record<string, number> = {
  contentQuality: 1.0,
  postingConsistency: 1.0,
  engagementRate: 1.0,
  seoHealth: 1.0,
  brandVoiceConsistency: 1.0,
  sentimentHealth: 1.0,
  competitorGap: 1.0,
};

export const PULSE_BENCHMARK_DIMENSIONS = [
  "contentQuality",
  "postingConsistency",
  "engagementRate",
  "seoHealth",
  "brandVoiceConsistency",
  "sentimentHealth",
  "competitorGap",
] as const;

export type PulseBenchmarkDimension = (typeof PULSE_BENCHMARK_DIMENSIONS)[number];

/** Industry-specific dimension baselines scaled from the category median Presence Score. */
export function getDimensionIndustryBenchmarks(
  industry: string,
  overallMedian: number,
): Record<string, number> {
  const key = industry.toLowerCase().trim();
  const weights = DIMENSION_WEIGHTS[key] ?? {};
  const out: Record<string, number> = {};
  for (const dim of PULSE_BENCHMARK_DIMENSIONS) {
    const w = weights[dim] ?? DEFAULT_WEIGHTS[dim] ?? 1;
    out[dim] = Math.min(100, Math.max(0, Math.round(overallMedian * w)));
  }
  return out;
}

/** Human-readable lead/lag summary for a dimension vs industry baseline. */
export function dimensionGapLabel(yours: number, industry: number): "lead" | "parity" | "gap" {
  const delta = yours - industry;
  if (delta >= 8) return "lead";
  if (delta <= -8) return "gap";
  return "parity";
}
