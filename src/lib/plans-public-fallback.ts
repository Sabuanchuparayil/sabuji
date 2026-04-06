/**
 * Default plans for public pricing when platform-service is unreachable or returns an error.
 * Keep in sync with apps/platform-service/prisma/seed-plans.ts (display fields only).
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
  adManagement: boolean;
  trendIntelligence: boolean;
  socialListening: boolean;
  apiAccess: boolean;
  whiteLabel: boolean;
};

export const PUBLIC_PLANS_FALLBACK: PublicPlan[] = [
  {
    plan: "starter",
    displayName: "Starter",
    description: "Free forever for solo business owners getting started",
    priceMonthlyCents: 0,
    priceAnnualCents: 0,
    stripePriceIdMonthly: null,
    stripePriceIdAnnual: null,
    maxClients: 1,
    maxContentPerMonth: 15,
    maxCampaigns: 1,
    maxTeamMembers: 1,
    adManagement: false,
    trendIntelligence: false,
    socialListening: false,
    apiAccess: false,
    whiteLabel: false,
  },
  {
    plan: "growth",
    displayName: "Growth",
    description: "For growing businesses ready to scale their social presence",
    priceMonthlyCents: 1900,
    priceAnnualCents: 18200,
    stripePriceIdMonthly: null,
    stripePriceIdAnnual: null,
    maxClients: 1,
    maxContentPerMonth: 60,
    maxCampaigns: 5,
    maxTeamMembers: 2,
    adManagement: true,
    trendIntelligence: true,
    socialListening: true,
    apiAccess: false,
    whiteLabel: false,
  },
  {
    plan: "business",
    displayName: "Business",
    description: "Full platform for serious business owners with advanced needs",
    priceMonthlyCents: 4900,
    priceAnnualCents: 47000,
    stripePriceIdMonthly: null,
    stripePriceIdAnnual: null,
    maxClients: 3,
    maxContentPerMonth: 200,
    maxCampaigns: 15,
    maxTeamMembers: 5,
    adManagement: true,
    trendIntelligence: true,
    socialListening: true,
    apiAccess: false,
    whiteLabel: false,
  },
  {
    plan: "agency_starter",
    displayName: "Agency Starter",
    description: "For freelancers and small agencies getting started",
    priceMonthlyCents: 2900,
    priceAnnualCents: 27800,
    stripePriceIdMonthly: null,
    stripePriceIdAnnual: null,
    maxClients: 10,
    maxContentPerMonth: 50,
    maxCampaigns: 5,
    maxTeamMembers: 3,
    adManagement: false,
    trendIntelligence: false,
    socialListening: false,
    apiAccess: false,
    whiteLabel: false,
  },
  {
    plan: "agency_scale",
    displayName: "Agency Scale",
    description: "For growing agencies with multiple clients and teams",
    priceMonthlyCents: 7900,
    priceAnnualCents: 75800,
    stripePriceIdMonthly: null,
    stripePriceIdAnnual: null,
    maxClients: 50,
    maxContentPerMonth: 500,
    maxCampaigns: 25,
    maxTeamMembers: 10,
    adManagement: true,
    trendIntelligence: true,
    socialListening: true,
    apiAccess: true,
    whiteLabel: false,
  },
  {
    plan: "agency_unlimited",
    displayName: "Agency Unlimited",
    description: "Unlimited access with white-label, priority support, and full API",
    priceMonthlyCents: 19900,
    priceAnnualCents: 190800,
    stripePriceIdMonthly: null,
    stripePriceIdAnnual: null,
    maxClients: null,
    maxContentPerMonth: null,
    maxCampaigns: null,
    maxTeamMembers: null,
    adManagement: true,
    trendIntelligence: true,
    socialListening: true,
    apiAccess: true,
    whiteLabel: true,
  },
];

export function isAgencyPlanSlug(plan: string): boolean {
  return plan.startsWith("agency_");
}
