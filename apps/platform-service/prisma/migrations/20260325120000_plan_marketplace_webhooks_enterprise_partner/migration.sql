-- AlterEnum: add ENTERPRISE to PartnerType (idempotent: ignore if already exists in dev)
DO $$ BEGIN
  ALTER TYPE "platform"."PartnerType" ADD VALUE 'ENTERPRISE';
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- AlterTable PlanLimit: marketplace + webhooks feature flags
ALTER TABLE "platform"."PlanLimit" ADD COLUMN IF NOT EXISTS "marketplace" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "platform"."PlanLimit" ADD COLUMN IF NOT EXISTS "webhooks" BOOLEAN NOT NULL DEFAULT false;
