-- AlterTable
ALTER TABLE "platform"."Agency"
  ADD COLUMN IF NOT EXISTS "videoGenerationAddOn" BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE "platform"."PlanLimit"
  ADD COLUMN IF NOT EXISTS "videoTrialGenerationsPerMonth" INTEGER,
  ADD COLUMN IF NOT EXISTS "videoTrialMaxSeconds" INTEGER,
  ADD COLUMN IF NOT EXISTS "videoGenerationIncluded" BOOLEAN NOT NULL DEFAULT false;
