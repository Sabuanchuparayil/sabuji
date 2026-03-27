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
  {
    plan: "free",
    displayName: "Free",
    description: "Get started with basic social media management",
    maxClients: 3,
    maxContentPerMonth: 10,
    maxCampaigns: 0,
    maxTeamMembers: 1,
    maxPlatformConnections: 3,
    maxApiCallsPerMonth: 100,
    priceMonthlyCents: 0,
    priceAnnualCents: 0,
    adManagement: false,
    trendIntelligence: false,
    ownApiKeys: false,
    apiAccess: false,
    whiteLabel: false,
    prioritySupport: false,
    marketplace: false,
    webhooks: false,
    clientPortal: false,
    sortOrder: 0,
  },
  {
    plan: "starter",
    displayName: "Starter",
    description: "For freelancers and small agencies getting started",
    maxClients: 10,
    maxContentPerMonth: 50,
    maxCampaigns: 5,
    maxTeamMembers: 3,
    maxPlatformConnections: 10,
    maxApiCallsPerMonth: 1000,
    priceMonthlyCents: 2900,
    priceAnnualCents: 27900,
    adManagement: false,
    trendIntelligence: false,
    ownApiKeys: false,
    apiAccess: false,
    whiteLabel: false,
    prioritySupport: false,
    marketplace: false,
    webhooks: false,
    clientPortal: false,
    sortOrder: 1,
  },
  {
    plan: "pro",
    displayName: "Pro",
    description: "For growing agencies with multiple clients",
    maxClients: 50,
    maxContentPerMonth: 200,
    maxCampaigns: 25,
    maxTeamMembers: 10,
    maxPlatformConnections: 50,
    maxApiCallsPerMonth: 10000,
    priceMonthlyCents: 7900,
    priceAnnualCents: 75900,
    adManagement: true,
    trendIntelligence: true,
    ownApiKeys: true,
    apiAccess: true,
    whiteLabel: false,
    prioritySupport: false,
    marketplace: true,
    webhooks: true,
    clientPortal: false,
    sortOrder: 2,
  },
  {
    plan: "enterprise",
    displayName: "Enterprise",
    description: "Unlimited access with white-label and priority support",
    maxClients: null,
    maxContentPerMonth: null,
    maxCampaigns: null,
    maxTeamMembers: null,
    maxPlatformConnections: null,
    maxApiCallsPerMonth: null,
    priceMonthlyCents: 19900,
    priceAnnualCents: 190900,
    adManagement: true,
    trendIntelligence: true,
    ownApiKeys: true,
    apiAccess: true,
    whiteLabel: true,
    prioritySupport: true,
    marketplace: true,
    webhooks: true,
    clientPortal: true,
    sortOrder: 3,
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
        ownApiKeys: p.ownApiKeys,
        apiAccess: p.apiAccess,
        whiteLabel: p.whiteLabel,
        prioritySupport: p.prioritySupport,
        marketplace: p.marketplace,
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
