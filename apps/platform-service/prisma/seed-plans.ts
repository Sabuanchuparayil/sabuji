/**
 * Seed default plan limits. Run: npx tsx prisma/seed-plans.ts
 */
import "dotenv/config";
import { PrismaClient } from "../src/generated/platform-client/client";
import { PrismaPg } from "@prisma/adapter-pg";

const connectionString = process.env.PLATFORM_DATABASE_URL ?? "";
const adapter = new PrismaPg({ connectionString });
const prisma = new PrismaClient({ adapter });

const DEFAULT_PLANS = [
  // B2C Plans (Business Owners)
  {
    plan: "starter",
    displayName: "Starter",
    description: "Free forever for solo business owners getting started",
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
    sortOrder: 0,
  },
  {
    plan: "growth",
    displayName: "Growth",
    description: "For growing businesses ready to scale their social presence",
    maxClients: 1,
    maxContentPerMonth: 60,
    maxCampaigns: 5,
    maxTeamMembers: 2,
    maxPlatformConnections: 6,
    maxApiCallsPerMonth: 500,
    priceMonthlyCents: 1900,
    priceAnnualCents: 18200,
    adManagement: true,
    trendIntelligence: true,
    socialListening: true,
    ownApiKeys: false,
    whiteLabel: false,
    prioritySupport: false,
    webhooks: false,
    clientPortal: false,
    sortOrder: 1,
  },
  {
    plan: "business",
    displayName: "Business",
    description: "Full platform for serious business owners with advanced needs",
    maxClients: 3,
    maxContentPerMonth: 200,
    maxCampaigns: 15,
    maxTeamMembers: 5,
    maxPlatformConnections: 15,
    maxApiCallsPerMonth: 2000,
    priceMonthlyCents: 4900,
    priceAnnualCents: 47000,
    adManagement: true,
    trendIntelligence: true,
    socialListening: true,
    ownApiKeys: false,
    whiteLabel: false,
    prioritySupport: true,
    webhooks: true,
    clientPortal: false,
    sortOrder: 2,
  },
  // B2B Plans (Agencies / Freelancers)
  {
    plan: "agency_starter",
    displayName: "Agency Starter",
    description: "For freelancers and small agencies getting started",
    maxClients: 10,
    maxContentPerMonth: 50,
    maxCampaigns: 5,
    maxTeamMembers: 3,
    maxPlatformConnections: 15,
    maxApiCallsPerMonth: 1000,
    priceMonthlyCents: 2900,
    priceAnnualCents: 27800,
    adManagement: false,
    trendIntelligence: false,
    socialListening: false,
    ownApiKeys: false,
    whiteLabel: false,
    prioritySupport: false,
    webhooks: false,
    clientPortal: false,
    sortOrder: 10,
  },
  {
    plan: "agency_scale",
    displayName: "Agency Scale",
    description: "For growing agencies with multiple clients and teams",
    maxClients: 50,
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
    whiteLabel: false,
    prioritySupport: false,
    webhooks: true,
    clientPortal: true,
    sortOrder: 11,
  },
  {
    plan: "agency_unlimited",
    displayName: "Agency Unlimited",
    description: "Unlimited access with white-label, priority support, and full API",
    maxClients: null,
    maxContentPerMonth: null,
    maxCampaigns: null,
    maxTeamMembers: null,
    maxPlatformConnections: null,
    maxApiCallsPerMonth: null,
    priceMonthlyCents: 19900,
    priceAnnualCents: 190800,
    adManagement: true,
    trendIntelligence: true,
    socialListening: true,
    ownApiKeys: true,
    whiteLabel: true,
    prioritySupport: true,
    webhooks: true,
    clientPortal: true,
    sortOrder: 12,
  },
];

async function main() {
  for (const p of DEFAULT_PLANS) {
    await prisma.planLimit.upsert({
      where: { plan: p.plan },
      create: { ...p, isActive: true },
      update: {
        displayName: p.displayName,
        description: p.description,
        maxClients: p.maxClients,
        maxContentPerMonth: p.maxContentPerMonth,
        maxCampaigns: p.maxCampaigns,
        maxTeamMembers: p.maxTeamMembers,
        maxPlatformConnections: p.maxPlatformConnections,
        maxApiCallsPerMonth: p.maxApiCallsPerMonth,
        priceMonthlyCents: p.priceMonthlyCents,
        priceAnnualCents: p.priceAnnualCents,
        adManagement: p.adManagement,
        trendIntelligence: p.trendIntelligence,
        socialListening: p.socialListening,
        ownApiKeys: p.ownApiKeys,
        whiteLabel: p.whiteLabel,
        prioritySupport: p.prioritySupport,
        webhooks: p.webhooks,
        clientPortal: p.clientPortal,
        sortOrder: p.sortOrder,
      },
    });
    console.log(`Upserted plan: ${p.plan} (${p.displayName})`);
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
