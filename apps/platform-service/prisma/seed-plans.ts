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
  { plan: "free", displayName: "Free", maxClients: 3, maxContentPerMonth: 10, sortOrder: 0 },
  { plan: "starter", displayName: "Starter", maxClients: 10, maxContentPerMonth: 50, sortOrder: 1 },
  { plan: "pro", displayName: "Pro", maxClients: 50, maxContentPerMonth: 200, sortOrder: 2 },
  { plan: "enterprise", displayName: "Enterprise", maxClients: null, maxContentPerMonth: null, sortOrder: 3 },
];

async function main() {
  for (const p of DEFAULT_PLANS) {
    await prisma.planLimit.upsert({
      where: { plan: p.plan },
      create: { ...p, isActive: true },
      update: { displayName: p.displayName, maxClients: p.maxClients, maxContentPerMonth: p.maxContentPerMonth, sortOrder: p.sortOrder },
    });
    console.log(`Upserted plan: ${p.plan}`);
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
