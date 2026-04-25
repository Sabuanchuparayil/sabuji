export interface MetricRow {
  date: string;
  platform: string;
  impressions: number;
  clicks: number;
  engagements: number;
  conversions: number;
  spend: number;
  revenue?: number;
  /** Populated by insights worker (top posts, demographics, etc.) */
  breakdown?: {
    topPosts?: Array<{
      platformPostId: string;
      impressions?: number;
      reach?: number;
      engagement?: number;
      contentItemId?: string;
    }>;
    demographics?: {
      ageGender?: Record<string, number>;
      topCities?: Array<{ name: string; percent: number }>;
    };
    windowDays?: number;
  } | null;
}

export interface Prediction {
  id: string;
  predictionType: string;
  timeframe: string;
  predictedValue: number;
  confidence: number;
  actualValue: number | null;
  actualDate: string | null;
}

export interface Client {
  id: string;
  businessName: string;
  performanceMetrics?: MetricRow[];
  marketingStrategy?: {
    predictions?: Prediction[];
  } | null;
}

export type RoiSummary = {
  period: { days: number; from: string; to: string };
  roi: number;
  roiDelta: number;
  totalSpend: number;
  totalRevenue: number;
  impressions: number;
  clicks: number;
  conversions: number;
  ctr: number;
  cpc: number;
  cpa: number;
  engagementRate: number;
  spendDelta: number;
  revenueDelta: number;
  impressionsDelta: number;
  channelBreakdown: Array<{
    platform: string;
    spend: number;
    revenue: number;
    conversions: number;
    roi: number;
  }>;
};

export type RoiNarrative = {
  executiveSummary?: string;
  keyWins?: string[];
  areasForImprovement?: string[];
  recommendations?: Array<{ action: string; expectedImpact: string; priority: string }>;
  spendEfficiency?: string;
  nextPeriodForecast?: string;
};

export type ReportSchedule = {
  frequency: 'weekly' | 'monthly';
  recipients: string[];
  dayOfWeek?: number;
  createdBy?: string;
  createdAt?: string;
  /** Set by clients-service cron after a successful send */
  lastSentAt?: string;
} | null;

/** Use `0` for “all time” (stored metrics + reports); ROI API uses a long window when 0. */
export const PERIOD_OPTIONS = [7, 30, 90, 0] as const;
