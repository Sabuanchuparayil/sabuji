-- Repair deployments where 20260406000000_rename_mode_to_business_mode never ran:
-- Prisma expects column "business_mode" (@map on Agency.mode) but DB still has "mode".
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'platform'
      AND table_name = 'Agency'
      AND column_name = 'mode'
  ) AND NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'platform'
      AND table_name = 'Agency'
      AND column_name = 'business_mode'
  ) THEN
    ALTER TABLE "platform"."Agency" RENAME COLUMN "mode" TO "business_mode";
  END IF;
END $$;

-- Idempotent safety net (also in 20260406100000; harmless if already applied)
ALTER TABLE "platform"."Agency" ADD COLUMN IF NOT EXISTS "pulseBadgeEnabled" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "platform"."PlanLimit" ADD COLUMN IF NOT EXISTS "socialListening" BOOLEAN NOT NULL DEFAULT false;
