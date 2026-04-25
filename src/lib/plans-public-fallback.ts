/**
 * Default plans for public pricing when platform-service is unreachable or returns an error.
 * Keep in sync with apps/platform-service/prisma/seed-plans.ts (display fields only).
 *
 * Universal 5-plan model: Launch / Pro / Growth / Scale / Enterprise
 */
export type PublicPlan = {
  plan: string;
  displayName: string;
  description: string | null;
  priceMonthlyCents: number | null;
  priceAnnualCents: number | null;
  stripePriceIdMonthly: string | null;
  stripePriceIdAnnual: string | null;
  maxClients: number | null;
  maxContentPerMonth: number | null;
  maxCampaigns: number | null;
  maxTeamMembers: number | null;
  maxPlatformConnections: number | null;
  adManagement: boolean;
  trendIntelligence: boolean;
  socialListening: boolean;
  apiAccess: boolean;
  whiteLabel: boolean;
  prioritySupport: boolean;
  webhooks: boolean;
  clientPortal: boolean;
  monthlyCreditsIncluded: number | null;
};

export const PUBLIC_PLANS_FALLBACK: PublicPlan[] = [
  {
    plan: "launch",
    displayName: "Launch",
    description: "Free forever — get started with AI-powered social media management",
    priceMonthlyCents: 0,
    priceAnnualCents: 0,
    stripePriceIdMonthly: null,
    stripePriceIdAnnual: null,
    maxClients: 1,
    maxContentPerMonth: 15,
    maxCampaigns: 1,
    maxTeamMembers: 1,
    maxPlatformConnections: 3,
    adManagement: false,
    trendIntelligence: false,
    socialListening: false,
    apiAccess: false,
    whiteLabel: false,
    prioritySupport: false,
    webhooks: false,
    clientPortal: false,
    monthlyCreditsIncluded: 25,
  },
  {
    plan: "pro",
    displayName: "Pro",
    description: "Everything you need to grow your brand's social presence",
    priceMonthlyCents: 2900,
    priceAnnualCents: 27800,
    stripePriceIdMonthly: null,
    stripePriceIdAnnual: null,
    maxClients: 5,
    maxContentPerMonth: 100,
    maxCampaigns: 10,
    maxTeamMembers: 3,
    maxPlatformConnections: 10,
    adManagement: true,
    trendIntelligence: true,
    socialListening: true,
    apiAccess: false,
    whiteLabel: false,
    prioritySupport: false,
    webhooks: false,
    clientPortal: false,
    monthlyCreditsIncluded: 200,
  },
  {
    plan: "growth",
    displayName: "Growth",
    description: "For growing agencies managing multiple brands with advanced tools",
    priceMonthlyCents: 4900,
    priceAnnualCents: 47000,
    stripePriceIdMonthly: null,
    stripePriceIdAnnual: null,
    maxClients: 15,
    maxContentPerMonth: 300,
    maxCampaigns: 15,
    maxTeamMembers: 5,
    maxPlatformConnections: 25,
    adManagement: true,
    trendIntelligence: true,
    socialListening: true,
    apiAccess: true,
    whiteLabel: false,
    prioritySupport: false,
    webhooks: true,
    clientPortal: false,
    monthlyCreditsIncluded: 500,
  },
  {
    plan: "scale",
    displayName: "Scale",
    description: "For teams and agencies managing brands at scale",
    priceMonthlyCents: 7900,
    priceAnnualCents: 75800,
    stripePriceIdMonthly: null,
    stripePriceIdAnnual: null,
    maxClients: 25,
    maxContentPerMonth: 500,
    maxCampaigns: 25,
    maxTeamMembers: 10,
    maxPlatformConnections: 50,
    adManagement: true,
    trendIntelligence: true,
    socialListening: true,
    apiAccess: true,
    whiteLabel: true,
    prioritySupport: true,
    webhooks: true,
    clientPortal: true,
    monthlyCreditsIncluded: 1000,
  },
  {
    plan: "enterprise",
    displayName: "Enterprise",
    description: "Tailored for high-volume operations — unlimited brands, custom AI quotas, SLA guarantee",
    priceMonthlyCents: null,
    priceAnnualCents: null,
    stripePriceIdMonthly: null,
    stripePriceIdAnnual: null,
    maxClients: null,
    maxContentPerMonth: null,
    maxCampaigns: null,
    maxTeamMembers: null,
    maxPlatformConnections: null,
    adManagement: true,
    trendIntelligence: true,
    socialListening: true,
    apiAccess: true,
    whiteLabel: true,
    prioritySupport: true,
    webhooks: true,
    clientPortal: true,
    monthlyCreditsIncluded: null,
  },
];

/** Credit packs available for one-time purchase. */
export interface CreditPack {
  id: string;
  name: string;
  credits: number;
  priceCents: number;
  perCreditCost: string;
  badge?: string;
}

export const CREDIT_PACKS: CreditPack[] = [
  { id: "starter_pack", name: "Starter Pack", credits: 25, priceCents: 1000, perCreditCost: "$0.40" },
  { id: "growth_pack", name: "Growth Pack", credits: 100, priceCents: 2900, perCreditCost: "$0.29", badge: "Popular" },
  { id: "power_pack", name: "Power Pack", credits: 500, priceCents: 9900, perCreditCost: "$0.20" },
  { id: "bulk_pack", name: "Bulk Pack", credits: 1500, priceCents: 19900, perCreditCost: "$0.13", badge: "Best Value" },
];

/** Feature add-ons available for monthly subscription. */
export interface FeatureAddOn {
  slug: string;
  displayName: string;
  description: string;
  priceMonthlyCents: number;
  includedInPlans: string[];
}

export const FEATURE_ADDONS: FeatureAddOn[] = [
  {
    slug: "seo_tools",
    displayName: "SEO Tools",
    description: "Backlink analysis, keyword research, and site audits",
    priceMonthlyCents: 900,
    includedInPlans: ["scale", "enterprise"],
  },
  {
    slug: "google_integration",
    displayName: "Google Integration",
    description: "Google Analytics, Search Console, and Ads integration",
    priceMonthlyCents: 900,
    includedInPlans: ["scale", "enterprise"],
  },
  {
    slug: "client_portal",
    displayName: "Client Brand Portal",
    description: "Branded portal for stakeholder approvals and reporting",
    priceMonthlyCents: 1400,
    includedInPlans: ["scale", "enterprise"],
  },
  {
    slug: "white_label",
    displayName: "White-label Reports",
    description: "Custom-branded PDF reports with your logo and domain",
    priceMonthlyCents: 1900,
    includedInPlans: ["enterprise"],
  },
  {
    slug: "priority_support",
    displayName: "Priority Support",
    description: "Dedicated email support with 4-hour response SLA",
    priceMonthlyCents: 1400,
    includedInPlans: ["scale", "enterprise"],
  },
  {
    slug: "video_generation",
    displayName: "AI Video Generation",
    description: "Short AI video clips (Google Veo + Kling fallback) for social — uses AI credits per generation",
    priceMonthlyCents: 1900,
    includedInPlans: ["enterprise"],
  },
];

/** AI credit cost per action — shown on marketing site and usage dashboard. */
export interface CreditWeight {
  action: string;
  label: string;
  credits: number;
  description: string;
}

export const CREDIT_WEIGHTS_PUBLIC: CreditWeight[] = [
  { action: "content", label: "Content generation", credits: 1, description: "Single post or caption" },
  { action: "content_repurpose", label: "Content repurpose", credits: 1, description: "Adapt to another platform" },
  { action: "discovery_followups", label: "Discovery follow-up", credits: 1, description: "Research question" },
  { action: "voice_check", label: "Voice check", credits: 1, description: "Brand voice analysis" },
  { action: "brand_voice", label: "Brand voice DNA", credits: 1, description: "Generate brand voice profile" },
  { action: "swipe", label: "Swipe variation", credits: 1, description: "A/B copy variant" },
  { action: "pulse", label: "Pulse scan", credits: 2, description: "Website crawl + presence analysis" },
  { action: "ad_strategy", label: "Ad strategy", credits: 2, description: "Paid media plan" },
  { action: "trend_analysis", label: "Trend analysis", credits: 2, description: "Market trend report" },
  { action: "creatives_generate", label: "Creative generation", credits: 2, description: "Image or visual asset" },
  { action: "video_generate", label: "AI video generation", credits: 5, description: "Short video clip (Veo / Kling)" },
  { action: "intelligence", label: "Intelligence report", credits: 2, description: "Competitive analysis" },
  { action: "roi_generate", label: "ROI projection", credits: 2, description: "Revenue estimate" },
  { action: "strategy", label: "Strategy generation", credits: 3, description: "Full strategy build" },
  { action: "seo_analysis", label: "SEO analysis", credits: 5, description: "Site audit + keywords" },
];

/** Plan-tier rate limits for AI endpoints (per 15-min window). */
export const PLAN_RATE_LIMITS: Record<string, Record<string, number>> = {
  launch:     { strategy: 3, content: 10, content_batch: 2, creatives_generate: 3, video_generate: 2, discovery_followups: 10, competitor_suggest: 5 },
  pro:        { strategy: 5, content: 20, content_batch: 5, creatives_generate: 10, video_generate: 5, discovery_followups: 30, competitor_suggest: 20 },
  growth:     { strategy: 7, content: 25, content_batch: 7, creatives_generate: 12, video_generate: 7, discovery_followups: 40, competitor_suggest: 25 },
  scale:      { strategy: 10, content: 30, content_batch: 10, creatives_generate: 15, video_generate: 10, discovery_followups: 50, competitor_suggest: 30 },
  enterprise: { strategy: 50, content: 100, content_batch: 50, creatives_generate: 50, video_generate: 30, discovery_followups: 100, competitor_suggest: 100 },
};

/** Monthly credit allocation per plan. */
export const PLAN_MONTHLY_CREDITS: Record<string, number | null> = {
  launch: 25,
  pro: 200,
  growth: 500,
  scale: 1000,
  enterprise: null,
};
