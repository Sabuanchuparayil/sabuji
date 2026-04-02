-- CreateEnum
DO $$ BEGIN
  CREATE TYPE "platform"."AgencyMode" AS ENUM ('BUSINESS', 'AGENCY');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- AlterTable: add mode and add-on columns to Agency
ALTER TABLE "platform"."Agency"
  ADD COLUMN IF NOT EXISTS "mode" "platform"."AgencyMode" NOT NULL DEFAULT 'AGENCY',
  ADD COLUMN IF NOT EXISTS "seoToolsAddOn" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "googleIntegrationAddOn" BOOLEAN NOT NULL DEFAULT false;

-- Remove marketplace column from PlanLimit if it exists (Phase 0 cleanup)
ALTER TABLE "platform"."PlanLimit" DROP COLUMN IF EXISTS "marketplace";
