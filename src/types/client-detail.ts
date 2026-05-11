/** Types for the agency brand hub ([clientId]) page and extracted Pulse tab. */

export type Section =
  | 'pulse'
  | 'strategy'
  | 'studio'
  | 'channels'
  | 'competitors'
  | 'team'
  | 'reports';
export type SubTab = string;

export interface Client {
  id: string;
  businessName: string;
  industry: string;
  businessDescription: string;
  targetAudience: string;
  websiteUrl?: string | null;
  competitorWebsites?: string[];
  presenceScore?: number | null;
  presenceBreakdown?: Record<string, unknown> | null;
  pulseGeneratedAt?: string | null;
  onboardingStatus?: string;
  lifecycleStatus?: string;
  connectedPlatforms?: Array<{ platform: string; accountHandle: string }>;
  contactEmail?: string | null;
  contactName?: string | null;
  legalName?: string | null;
  businessLocation?: string | null;
  targetGeographies?: string[] | null;
  serviceArea?: string | null;
  currency?: string | null;
  timezone?: string | null;
  languages?: string[];
  insights?: Array<{ id: string; insightType: string; title: string; description: string; platform: string; confidence: number }>;
  siteAnalyses?: Array<{
    id: string;
    url: string;
    type: string;
    seoScore: number | null;
    title: string | null;
    crawledAt: string;
    seoNotes?: unknown;
  }>;
  socialHandles?: Array<{ id: string; platform: string; handle: string | null; profileUrl: string | null; followers?: number | null; followersUpdatedAt?: string | null }>;
  marketingStrategy?: {
    id: string;
    strategyTitle: string;
    executiveSummary: string;
    contentThemes: string[];
    contentPillars?: Array<{ name: string; allocationPercent: number; description: string }>;
    keyMessages: string[];
    platformStrategies: Record<string, unknown>;
    budgetAllocation: Record<string, unknown>;
    expectedResults: Record<string, unknown>;
    implementationTimeline: string;
    keyMilestones: string[];
    horizonDays?: number;
    startedAt?: string | null;
    predictions: Array<{ predictionType: string; timeframe: string; predictedValue: number; confidence: number }>;
  };
  contentCalendar?: Array<{
    id: string;
    platform: string;
    contentType: string;
    title: string;
    caption: string;
    scheduledFor: string | null;
    posted: boolean;
    status?: string;
    publishError?: string | null;
    hashtags?: string[];
    imageUrl?: string | null;
    videoUrl?: string | null;
    recurrenceRule?: string | null;
  }>;
  performanceMetrics?: Array<{ date: string; platform: string; impressions: number; engagements: number; conversions: number; spend: number }>;
  _count?: { contentCalendar?: number; campaigns?: number; creatives?: number; stakeholders?: number; brandAssets?: number };
  pulseReport?: {
    generatedAt?: string;
    score?: number;
    scoreLabel?: string;
    clientName?: string;
    websiteUrl?: string;
    breakdown?: Record<string, number>;
    inPlace?: { website?: string[]; social?: string[]; brand?: string[] };
    improvements?: { website?: string[]; social?: string[]; brand?: string[] } | {
      website?: Array<{ area: string; detail: string; recommendation: string; priority?: string }>;
      social?: Array<{ area: string; detail: string; recommendation: string; platform?: string; priority?: string }>;
      brand?: Array<{ area: string; detail: string; recommendation: string; priority?: string }>;
    };
    improvementsLegacy?: { website?: string[]; social?: string[]; brand?: string[] };
    strengths?: {
      website?: Array<{ title: string; description: string }>;
      social?: Array<{ platform?: string; title: string; description: string }>;
      brand?: Array<{ title: string; description: string }>;
    };
    weaknesses?: {
      website?: Array<{ title: string; description: string }>;
      social?: Array<{ platform?: string; title: string; description: string }>;
      brand?: Array<{ title: string; description: string }>;
    };
    assetsCrawled?: Array<{ type: string; name: string; url: string; stored: boolean }>;
    narrative?: string;
    contentFlaws?: Array<{ area: string; issue: string; fix: string; severity: string }>;
    areasToStrengthen?: Array<{ area: string; description: string; example: string; before?: string; after?: string; impact: string }>;
    socialProfiles?: Array<{ platform: string; handle?: string | null; profileUrl?: string | null; followers?: number | null; followersUpdatedAt?: string | null }>;
    rawDimensions?: { website?: number; social?: number; brand?: number };
    totalFollowers?: number;
    discoverySummary?: string;
    scanCoverage?: Array<{ id: string; label: string; completed: boolean; detail?: string }>;
    competitorAnalysis?: Array<{
      url: string;
      host: string;
      seoScore: number | null;
      title: string | null;
      techStack: string[];
      crawlOk: boolean;
      error?: string;
      socialProfiles: Array<{ platform: string; handle: string; profileUrl: string; followers: number | null }>;
      vsYourWebsite?: { yourSeoScore: number; competitorSeoScore: number; delta: number };
      followerComparison?: Array<{ platform: string; yours: number; theirs: number; delta: number }>;
      market?: string;
      ogImage?: string | null;
      estimatedContentCount?: number;
      conversionSignals?: string[];
      responseTimeMs?: number;
      pageSizeKb?: number;
      headingKeywords?: string[];
      keywordGaps?: string[];
    }>;
    onlineFootprint?: {
      generatedAt?: string;
      activeIntegrations?: {
        wikipedia?: boolean;
        webSearch?: boolean;
        newsApi?: boolean;
        youtubeDataApi?: boolean;
      };
      channels?: Array<{
        id: string;
        label: string;
        status: string;
        count?: number;
        note?: string;
        provider?: string;
        providerLabel?: string;
        topLinks?: Array<{ title: string; url: string }>;
      }>;
    };
  };
}

export type PulseFootprintChannel = NonNullable<NonNullable<Client['pulseReport']>['onlineFootprint']>['channels'] extends (infer E)[] | undefined ? E : never;
