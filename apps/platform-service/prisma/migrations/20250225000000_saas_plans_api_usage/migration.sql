-- AlterTable Agency: Add Stripe & white-label
ALTER TABLE "platform"."Agency" ADD COLUMN IF NOT EXISTS "stripeCustomerId" TEXT;
ALTER TABLE "platform"."Agency" ADD COLUMN IF NOT EXISTS "stripeSubscriptionId" TEXT;
ALTER TABLE "platform"."Agency" ADD COLUMN IF NOT EXISTS "whiteLabelConfig" JSONB;

-- AlterTable PlanLimit: Add SaaS parameters
ALTER TABLE "platform"."PlanLimit" ADD COLUMN IF NOT EXISTS "description" TEXT;
ALTER TABLE "platform"."PlanLimit" ADD COLUMN IF NOT EXISTS "maxCampaigns" INTEGER;
ALTER TABLE "platform"."PlanLimit" ADD COLUMN IF NOT EXISTS "maxTeamMembers" INTEGER;
ALTER TABLE "platform"."PlanLimit" ADD COLUMN IF NOT EXISTS "maxPlatformConnections" INTEGER;
ALTER TABLE "platform"."PlanLimit" ADD COLUMN IF NOT EXISTS "maxApiCallsPerMonth" INTEGER;
ALTER TABLE "platform"."PlanLimit" ADD COLUMN IF NOT EXISTS "priceMonthlyCents" INTEGER;
ALTER TABLE "platform"."PlanLimit" ADD COLUMN IF NOT EXISTS "priceAnnualCents" INTEGER;
ALTER TABLE "platform"."PlanLimit" ADD COLUMN IF NOT EXISTS "stripePriceIdMonthly" TEXT;
ALTER TABLE "platform"."PlanLimit" ADD COLUMN IF NOT EXISTS "stripePriceIdAnnual" TEXT;
ALTER TABLE "platform"."PlanLimit" ADD COLUMN IF NOT EXISTS "adManagement" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "platform"."PlanLimit" ADD COLUMN IF NOT EXISTS "trendIntelligence" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "platform"."PlanLimit" ADD COLUMN IF NOT EXISTS "ownApiKeys" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "platform"."PlanLimit" ADD COLUMN IF NOT EXISTS "apiAccess" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "platform"."PlanLimit" ADD COLUMN IF NOT EXISTS "whiteLabel" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "platform"."PlanLimit" ADD COLUMN IF NOT EXISTS "prioritySupport" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable AgencyPlanOverride: Add SaaS parameters
ALTER TABLE "platform"."AgencyPlanOverride" ADD COLUMN IF NOT EXISTS "maxCampaigns" INTEGER;
ALTER TABLE "platform"."AgencyPlanOverride" ADD COLUMN IF NOT EXISTS "maxTeamMembers" INTEGER;
ALTER TABLE "platform"."AgencyPlanOverride" ADD COLUMN IF NOT EXISTS "maxPlatformConnections" INTEGER;
ALTER TABLE "platform"."AgencyPlanOverride" ADD COLUMN IF NOT EXISTS "maxApiCallsPerMonth" INTEGER;

-- CreateTable ApiUsage
CREATE TABLE IF NOT EXISTS "platform"."ApiUsage" (
    "id" TEXT NOT NULL,
    "agencyId" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "count" INTEGER NOT NULL DEFAULT 1,
    "month" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ApiUsage_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "ApiUsage_agencyId_action_month_key" ON "platform"."ApiUsage"("agencyId", "action", "month");
CREATE INDEX IF NOT EXISTS "ApiUsage_agencyId_month_idx" ON "platform"."ApiUsage"("agencyId", "month");
