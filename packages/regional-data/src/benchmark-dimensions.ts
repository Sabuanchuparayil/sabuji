/** Per-dimension industry reference scores derived from overall category median. */
const DIMENSION_WEIGHTS: Record<string, Partial<Record<string, number>>> = {
  restaurant: { seoHealth: 0.92, socialCoverage: 1.08, brandCompleteness: 0.95, contentQuality: 1.05, competitorGap: 1.0 },
  fashion: { seoHealth: 0.88, socialCoverage: 1.15, brandCompleteness: 1.1, contentQuality: 1.08, competitorGap: 1.05 },
  retail: { seoHealth: 0.95, socialCoverage: 1.05, brandCompleteness: 1.0, contentQuality: 1.0, competitorGap: 1.0 },
  ecommerce: { seoHealth: 1.05, socialCoverage: 1.0, brandCompleteness: 0.95, contentQuality: 0.98, competitorGap: 1.02 },
  healthcare: { seoHealth: 1.08, socialCoverage: 0.85, brandCompleteness: 1.05, contentQuality: 1.02, competitorGap: 0.95 },
  technology: { seoHealth: 1.1, socialCoverage: 0.9, brandCompleteness: 1.0, contentQuality: 1.05, competitorGap: 1.08 },
};

const DEFAULT_WEIGHTS: Record<string, number> = {
  seoHealth: 1.0,
  socialCoverage: 1.0,
  brandCompleteness: 1.0,
  contentQuality: 1.0,
  competitorGap: 1.0,
  websiteHealth: 1.0,
};

export const PULSE_BENCHMARK_DIMENSIONS = [
  "seoHealth",
  "socialCoverage",
  "brandCompleteness",
  "contentQuality",
  "competitorGap",
  "websiteHealth",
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
