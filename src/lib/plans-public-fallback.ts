/**
 * Default plans for public pricing when platform-service is unreachable or returns an error.
 * Keep in sync with apps/platform-service/prisma/seed-plans.ts (display fields only).
 *
 * Live agency plans (slugs unchanged): free = Launch, starter = Solo, pro = Team, enterprise = Enterprise.
 * Agencies store the free plan as "launch"; the PlanLimit row is "free". "scale" is reserved for Network.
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
    plan: "free",
    displayName: "Launch",
    description: "Get started with basic social media management",
    priceMonthlyCents: 0,
    priceAnnualCents: 0,
    stripePriceIdMonthly: null,
    stripePriceIdAnnual: null,
    maxClients: 1,
    maxContentPerMonth: 10,
    maxCampaigns: 0,
    maxTeamMembers: 1,
    maxPlatformConnections: 0,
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
    plan: "starter",
    displayName: "Solo",
    description: "For freelancers and small agencies getting started",
    priceMonthlyCents: 3900,
    priceAnnualCents: 39000,
    stripePriceIdMonthly: null,
    stripePriceIdAnnual: null,
    maxClients: 5,
    maxContentPerMonth: 50,
    maxCampaigns: 5,
    maxTeamMembers: 2,
    maxPlatformConnections: 10,
    adManagement: false,
    trendIntelligence: false,
    socialListening: false,
    apiAccess: false,
    whiteLabel: false,
    prioritySupport: false,
    webhooks: false,
    clientPortal: false,
    monthlyCreditsIncluded: 100,
  },
  {
    plan: "pro",
    displayName: "Team",
    description: "For growing agencies with multiple clients",
    priceMonthlyCents: 8900,
    priceAnnualCents: 89000,
    stripePriceIdMonthly: null,
    stripePriceIdAnnual: null,
    maxClients: 10,
    maxContentPerMonth: 200,
    maxCampaigns: 25,
    maxTeamMembers: 10,
    maxPlatformConnections: 50,
    adManagement: true,
    trendIntelligence: true,
    socialListening: true,
    apiAccess: true,
    whiteLabel: false,
    prioritySupport: false,
    webhooks: true,
    clientPortal: false,
    monthlyCreditsIncluded: 200,
  },
  {
    plan: "enterprise",
    displayName: "Enterprise",
    description: "Unlimited access with white-label and priority support",
    priceMonthlyCents: 19900,
    priceAnnualCents: 190900,
    stripePriceIdMonthly: null,
    stripePriceIdAnnual: null,
    maxClients: 30,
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
  { id: "growth_pack", name: "Standard Pack", credits: 100, priceCents: 2900, perCreditCost: "$0.29", badge: "Popular" },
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
    includedInPlans: ["enterprise"],
  },
  {
    slug: "google_integration",
    displayName: "Google Integration",
    description: "Google Analytics, Search Console, and Ads integration",
    priceMonthlyCents: 900,
    includedInPlans: ["enterprise"],
  },
  {
    slug: "client_portal",
    displayName: "Client Brand Portal",
    description: "Branded portal for stakeholder approvals and reporting",
    priceMonthlyCents: 1400,
    includedInPlans: ["enterprise"],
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
    description: "Priority email support from the Sabuji team",
    priceMonthlyCents: 1400,
    includedInPlans: ["enterprise"],
  },
  {
    slug: "video_generation",
    displayName: "AI Video Generation",
    description: "Short AI video clips for social — uses AI credits per generation",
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
  { action: "video_generate", label: "AI video generation", credits: 5, description: "Short AI video clip" },
  { action: "intelligence", label: "Intelligence report", credits: 2, description: "Competitive analysis" },
  { action: "roi_generate", label: "ROI projection", credits: 2, description: "Revenue estimate" },
  { action: "strategy", label: "Strategy generation", credits: 3, description: "Full strategy build" },
  { action: "seo_analysis", label: "SEO analysis", credits: 5, description: "Site audit + keywords" },
];

/** Plan-tier rate limits for AI endpoints (per 15-min window). */
export const PLAN_RATE_LIMITS: Record<string, Record<string, number>> = {
  launch:     { strategy: 3, content: 10, content_batch: 2, creatives_generate: 3, video_generate: 2, discovery_followups: 10, competitor_suggest: 5 },
  free:       { strategy: 3, content: 10, content_batch: 2, creatives_generate: 3, video_generate: 2, discovery_followups: 10, competitor_suggest: 5 },
  starter:    { strategy: 5, content: 20, content_batch: 5, creatives_generate: 10, video_generate: 5, discovery_followups: 30, competitor_suggest: 20 },
  pro:        { strategy: 5, content: 20, content_batch: 5, creatives_generate: 10, video_generate: 5, discovery_followups: 30, competitor_suggest: 20 },
  enterprise: { strategy: 50, content: 100, content_batch: 50, creatives_generate: 50, video_generate: 30, discovery_followups: 100, competitor_suggest: 100 },
};

/** Monthly credit allocation per plan. */
export const PLAN_MONTHLY_CREDITS: Record<string, number | null> = {
  launch: 25,
  free: 25,
  starter: 100,
  pro: 200,
  enterprise: null,
};
