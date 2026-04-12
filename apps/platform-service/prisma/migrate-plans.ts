/**
 * Data migration: renames old plans, consolidates add-ons.
 * Run: npx tsx prisma/migrate-plans.ts
 *
 * Safe to run multiple times (idempotent).
 */
import "dotenv/config";
import { PrismaClient } from "../src/generated/platform-client/client";
import { PrismaPg } from "@prisma/adapter-pg";

const connectionString = process.env.PLATFORM_DATABASE_URL ?? "";
const adapter = new PrismaPg({ connectionString });
const prisma = new PrismaClient({ adapter });

const PLAN_RENAMES: Record<string, string> = {
  free: "starter",
  pro: "agency_scale",
  enterprise: "agency_unlimited",
};

async function main() {
  console.log("=== Plan Data Migration ===\n");

  // 1. Rename old plan slugs on PlanLimit rows
  for (const [oldPlan, newPlan] of Object.entries(PLAN_RENAMES)) {
    const existing = await prisma.planLimit.findUnique({ where: { plan: oldPlan } });
    if (existing) {
      const target = await prisma.planLimit.findUnique({ where: { plan: newPlan } });
      if (target) {
        console.log(`  PlanLimit "${oldPlan}" -> "${newPlan}" already exists, deleting old row`);
        await prisma.planLimit.delete({ where: { plan: oldPlan } });
      } else {
        await prisma.planLimit.update({
          where: { plan: oldPlan },
          data: { plan: newPlan },
        });
        console.log(`  PlanLimit renamed: "${oldPlan}" -> "${newPlan}"`);
      }
    } else {
      console.log(`  PlanLimit "${oldPlan}" not found (already migrated or never existed)`);
    }
  }

  // 2. Merge apiAccess into ownApiKeys on all PlanLimit rows (if column still exists)
  try {
    const allPlans = await prisma.planLimit.findMany();
    for (const p of allPlans) {
      const raw = p as Record<string, unknown>;
      if (raw.apiAccess && !raw.ownApiKeys) {
        await prisma.planLimit.update({
          where: { id: p.id },
          data: { ownApiKeys: true },
        });
        console.log(`  PlanLimit "${p.plan}": merged apiAccess -> ownApiKeys`);
      }
    }
  } catch {
    console.log("  apiAccess column already removed from schema, skipping merge step");
  }

  // 3. Rename plans on Agency records and consolidate client portal
  const agencies = await prisma.agency.findMany({
    select: { id: true, plan: true, clientPortalGrandfathered: true, clientPortalAddOn: true },
  });

  let planRenameCount = 0;
  let portalMergeCount = 0;

  for (const a of agencies) {
    const updates: Record<string, unknown> = {};

    const newPlan = PLAN_RENAMES[a.plan];
    if (newPlan) {
      updates.plan = newPlan;
      planRenameCount++;
    }

    if (a.clientPortalGrandfathered && !a.clientPortalAddOn) {
      updates.clientPortalAddOn = true;
      portalMergeCount++;
    }

    if (Object.keys(updates).length > 0) {
      await prisma.agency.update({
        where: { id: a.id },
        data: updates as any,
      });
    }
  }

  console.log(`\n  Agencies processed: ${agencies.length}`);
  console.log(`  Plans renamed: ${planRenameCount}`);
  console.log(`  Client portal merged: ${portalMergeCount}`);

  console.log("\n=== Migration complete ===");
}

main()
  .catch((e) => {
    console.error("Migration failed:", e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
