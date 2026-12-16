/**
 * Seed default plan limits + add-on catalog. Run: npx tsx prisma/seed-plans.ts
 *
 * Live agency plans (slugs unchanged, names shown to customers):
 *   free = Launch ($0) → starter = Solo ($39) → pro = Team ($89) → enterprise = Enterprise ($199)
 * Agencies store the free plan as "launch"; lookups treat "launch" and "free" as the same plan.
 * "scale" is reserved for the future Network plan. Stripe price IDs are never touched here:
 * checkout creates or reuses prices from priceMonthlyCents / priceAnnualCents.
 */
import "dotenv/config";
import { PrismaClient } from "../src/generated/platform-client/client";
import { PrismaPg } from "@prisma/adapter-pg";

const connectionString = process.env.PLATFORM_DATABASE_URL ?? "";
const adapter = new PrismaPg({ connectionString });
const prisma = new PrismaClient({ adapter });

const DEFAULT_PLANS = [
  {
    plan: "free",
    displayName: "Launch",
    description: "Get started with basic social media management",
    maxClients: 1,
    maxContentPerMonth: 10,
    maxCampaigns: 0,
    maxTeamMembers: 1,
    maxPlatformConnections: 0,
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
    plan: "starter",
    displayName: "Solo",
    description: "For freelancers and small agencies getting started",
    maxClients: 5,
    maxContentPerMonth: 50,
    maxCampaigns: 5,
    maxTeamMembers: 2,
    maxPlatformConnections: 10,
    maxApiCallsPerMonth: 500,
    priceMonthlyCents: 3900,
    priceAnnualCents: 39000,
    adManagement: false,
    trendIntelligence: false,
    socialListening: false,
    ownApiKeys: false,
    whiteLabel: false,
    prioritySupport: false,
    webhooks: false,
    clientPortal: false,
    videoTrialGenerationsPerMonth: null,
    videoTrialMaxSeconds: null,
    videoGenerationIncluded: false,
    sortOrder: 1,
    monthlyCreditsIncluded: 100,
  },
  {
    plan: "pro",
    displayName: "Team",
    description: "For growing agencies with multiple clients",
    maxClients: 10,
    maxContentPerMonth: 200,
    maxCampaigns: 25,
    maxTeamMembers: 10,
    maxPlatformConnections: 50,
    maxApiCallsPerMonth: 5000,
    priceMonthlyCents: 8900,
    priceAnnualCents: 89000,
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
    monthlyCreditsIncluded: 200,
  },
  {
    plan: "enterprise",
    displayName: "Enterprise",
    description: "Unlimited access with white-label and priority support",
    maxClients: 30,
    maxContentPerMonth: null,
    maxCampaigns: null,
    maxTeamMembers: null,
    maxPlatformConnections: null,
    maxApiCallsPerMonth: null,
    priceMonthlyCents: 19900,
    priceAnnualCents: 190900,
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
    sortOrder: 3,
    monthlyCreditsIncluded: null,
  },
];

async function main() {
  // Deactivate slugs from the retired five-plan model. "launch" agencies resolve to the "free" row.
  const legacySlugs = ["launch", "growth", "scale", "business", "agency_starter", "agency_scale", "agency_unlimited"];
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
    await prisma.planLimit.upsert({
      where: { plan: p.plan },
      create: { ...planData, isActive: true },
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
      },
    });
    console.log(`Upserted plan: ${p.plan} (${p.displayName}) — ${monthlyCreditsIncluded ?? "unlimited"} credits/mo`);
  }

  console.log("\nDone. Legacy plans deactivated, 4 live plans active.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
