export type PulseTeaserData = {
  clientId: string;
  businessName: string;
  industry: string;
  presenceScore: number;
  scoreLabel: string | null;
  trend: string | null;
  breakdown: {
    contentQuality?: number;
    postingConsistency?: number;
    engagementRate?: number;
    seoHealth?: number;
    brandVoiceConsistency?: number;
    competitorGap?: number;
  } | null;
  percentileVsBenchmark: string | null;
  strengthCount: number;
  gapCount: number;
  generatedAt: string | null;
  cta: string;
};

export type StrategyTeaserData = {
  clientId: string;
  businessName: string;
  industry: string;
  strategyTitle: string;
  executiveSummary: string | null;
  contentPillarCount: number;
  platformCount: number;
  platforms: string[];
  keyMessageCount: number;
  milestoneCount: number;
  cta: string;
};
