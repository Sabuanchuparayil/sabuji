export const CREDIT_WEIGHTS: Record<string, number> = {
  content: 1,
  content_batch: 1,       // per item
  strategy: 3,            // strategy generation is expensive (4000+ tokens)
  discovery_followups: 1,
  creatives_generate: 2,  // image generation is expensive
  video_generate: 5,      // short AI video (fal LTX / Wan / Muse) — provider cost
  roi_generate: 2,
  voice_check: 1,
  brand_voice: 1,
  ad_strategy: 2,
  trend_analysis: 2,
  content_repurpose: 1,   // per platform
  intelligence: 2,
  swipe: 1,               // per variation
  pulse: 2,               // Pulse scan (website crawl + AI analysis)
};

export function getCreditWeight(action: string): number {
  return CREDIT_WEIGHTS[action] ?? 1;
}
