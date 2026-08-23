/**
 * Seed default plan limits + add-on catalog. Run: npx tsx prisma/seed-plans.ts
 *
 * 5-plan universal model (no segment split):
 *   Launch (free) → Pro ($29) → Growth ($49) → Scale ($79) → Enterprise (custom/contact)
 */
import "dotenv/config";
import { PrismaClient } from "../src/generated/platform-client/client";
import { PrismaPg } from "@prisma/adapter-pg";

const connectionString = process.env.PLATFORM_DATABASE_URL ?? "";
const adapter = new PrismaPg({ connectionString });
const prisma = new PrismaClient({ adapter });

const DEFAULT_PLANS = [
  {
    plan: "launch",
    displayName: "Launch",
    description: "Free forever — get started with AI-powered social media management",
    maxClients: 1,
    maxContentPerMonth: 15,
    maxCampaigns: 1,
    maxTeamMembers: 1,
    maxPlatformConnections: 3,
    maxApiCallsPerMonth: 100,
    priceMonthlyCents: 0,
    priceAnnualCents: 0,
    adManagement: false,
    trendIntelligence: false,
    socialListening: false,
    ownApiKeys: false,
    whiteLabel: false,
    prioritySupport: false,
    webhooks: false,
    clientPortal: false,
    videoTrialGenerationsPerMonth: 2,
    videoTrialMaxSeconds: 5,
    videoGenerationIncluded: false,
    sortOrder: 0,
    monthlyCreditsIncluded: 25,
  },
  {
    plan: "pro",
    displayName: "Pro",
    description: "Everything you need to grow your brand's social presence",
    maxClients: 5,
    maxContentPerMonth: 100,
    maxCampaigns: 10,
    maxTeamMembers: 3,
    maxPlatformConnections: 10,
    maxApiCallsPerMonth: 500,
    priceMonthlyCents: 2900,
    priceAnnualCents: 27800,
    adManagement: true,
    trendIntelligence: true,
    socialListening: true,
    ownApiKeys: false,
    whiteLabel: false,
    prioritySupport: false,
    webhooks: false,
    clientPortal: false,
    videoTrialGenerationsPerMonth: null,
    videoTrialMaxSeconds: null,
    videoGenerationIncluded: false,
    sortOrder: 1,
    monthlyCreditsIncluded: 200,
  },
  {
    plan: "growth",
    displayName: "Growth",
    description: "For growing agencies managing multiple brands with advanced tools",
    maxClients: 15,
    maxContentPerMonth: 300,
    maxCampaigns: 15,
    maxTeamMembers: 5,
    maxPlatformConnections: 25,
    maxApiCallsPerMonth: 3000,
    priceMonthlyCents: 4900,
    priceAnnualCents: 47000,
    adManagement: true,
    trendIntelligence: true,
    socialListening: true,
    ownApiKeys: true,
    whiteLabel: false,
    prioritySupport: false,
    webhooks: true,
    clientPortal: false,
    videoTrialGenerationsPerMonth: null,
    videoTrialMaxSeconds: null,
    videoGenerationIncluded: false,
    sortOrder: 2,
    monthlyCreditsIncluded: 500,
  },
  {
    plan: "scale",
    displayName: "Scale",
    description: "For teams and agencies managing brands at scale",
    maxClients: 25,
    maxContentPerMonth: 500,
    maxCampaigns: 25,
    maxTeamMembers: 10,
    maxPlatformConnections: 50,
    maxApiCallsPerMonth: 10000,
    priceMonthlyCents: 7900,
    priceAnnualCents: 75800,
    adManagement: true,
    trendIntelligence: true,
    socialListening: true,
    ownApiKeys: true,
    whiteLabel: true,
    prioritySupport: true,
    webhooks: true,
    clientPortal: true,
    videoTrialGenerationsPerMonth: null,
    videoTrialMaxSeconds: null,
    videoGenerationIncluded: false,
    sortOrder: 3,
    monthlyCreditsIncluded: 1000,
  },
  {
    plan: "enterprise",
    displayName: "Enterprise",
    description: "Tailored for high-volume operations — unlimited brands, custom AI quotas, SLA guarantee",
    maxClients: null,
    maxContentPerMonth: null,
    maxCampaigns: null,
    maxTeamMembers: null,
    maxPlatformConnections: null,
    maxApiCallsPerMonth: null,
    priceMonthlyCents: null,
    priceAnnualCents: null,
    adManagement: true,
    trendIntelligence: true,
    socialListening: true,
    ownApiKeys: true,
    whiteLabel: true,
    prioritySupport: true,
    webhooks: true,
    clientPortal: true,
    videoTrialGenerationsPerMonth: null,
    videoTrialMaxSeconds: null,
    videoGenerationIncluded: true,
    sortOrder: 4,
    monthlyCreditsIncluded: null,
  },
];

async function main() {
  // Deactivate legacy plans that no longer exist in the 5-plan model ("growth" is a live tier — not listed here)
  const legacySlugs = ["starter", "business", "agency_starter", "agency_scale", "agency_unlimited"];
  for (const slug of legacySlugs) {
    await prisma.planLimit.updateMany({
      where: { plan: slug },
      data: { isActive: false },
    });
  }

  for (const p of DEFAULT_PLANS) {
    const { monthlyCreditsIncluded, ...planData } = p;
    // Runtime allowance lives in src/lib/plan-credits.ts (PLAN_MONTHLY_CREDITS).
    // PlanLimit has no monthlyCreditsIncluded column; this seed value is documentation only.
    const growthStripe =
      p.plan === "growth"
        ? {
            stripePriceIdMonthly: process.env.STRIPE_PRICE_GROWTH_MONTHLY?.trim() || null,
            stripePriceIdAnnual: process.env.STRIPE_PRICE_GROWTH_ANNUAL?.trim() || null,
          }
        : ({} as { stripePriceIdMonthly?: string | null; stripePriceIdAnnual?: string | null });
    await prisma.planLimit.upsert({
      where: { plan: p.plan },
      create: { ...planData, ...growthStripe, isActive: true },
      update: {
        displayName: planData.displayName,
        description: planData.description,
        maxClients: planData.maxClients,
        maxContentPerMonth: planData.maxContentPerMonth,
        maxCampaigns: planData.maxCampaigns,
        maxTeamMembers: planData.maxTeamMembers,
        maxPlatformConnections: planData.maxPlatformConnections,
        maxApiCallsPerMonth: planData.maxApiCallsPerMonth,
        priceMonthlyCents: planData.priceMonthlyCents,
        priceAnnualCents: planData.priceAnnualCents,
        adManagement: planData.adManagement,
        trendIntelligence: planData.trendIntelligence,
        socialListening: planData.socialListening,
        ownApiKeys: planData.ownApiKeys,
        whiteLabel: planData.whiteLabel,
        prioritySupport: planData.prioritySupport,
        webhooks: planData.webhooks,
        clientPortal: planData.clientPortal,
        videoTrialGenerationsPerMonth: planData.videoTrialGenerationsPerMonth ?? null,
        videoTrialMaxSeconds: planData.videoTrialMaxSeconds ?? null,
        videoGenerationIncluded: planData.videoGenerationIncluded ?? false,
        sortOrder: planData.sortOrder,
        isActive: true,
        ...(p.plan === "growth" ? growthStripe : {}),
      },
    });
    console.log(`Upserted plan: ${p.plan} (${p.displayName}) — ${monthlyCreditsIncluded ?? "unlimited"} credits/mo`);
  }

  console.log("\nDone. Legacy plans deactivated, 5 new plans active.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
