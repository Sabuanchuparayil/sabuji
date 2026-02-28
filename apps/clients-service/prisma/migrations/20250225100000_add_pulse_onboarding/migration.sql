-- Add onboarding, pulse, and strategy horizon fields
ALTER TABLE "clients"."Client" ADD COLUMN IF NOT EXISTS "onboardingStatus" TEXT NOT NULL DEFAULT 'kyc';
ALTER TABLE "clients"."Client" ADD COLUMN IF NOT EXISTS "presenceScore" INTEGER;
ALTER TABLE "clients"."Client" ADD COLUMN IF NOT EXISTS "presenceBreakdown" JSONB;
ALTER TABLE "clients"."Client" ADD COLUMN IF NOT EXISTS "pulseGeneratedAt" TIMESTAMP(3);
ALTER TABLE "clients"."Client" ADD COLUMN IF NOT EXISTS "contactEmail" TEXT;
ALTER TABLE "clients"."Client" ADD COLUMN IF NOT EXISTS "contactName" TEXT;
ALTER TABLE "clients"."Client" ADD COLUMN IF NOT EXISTS "legalName" TEXT;

ALTER TABLE "clients"."MarketingStrategy" ADD COLUMN IF NOT EXISTS "horizonDays" INTEGER NOT NULL DEFAULT 90;
ALTER TABLE "clients"."MarketingStrategy" ADD COLUMN IF NOT EXISTS "startedAt" TIMESTAMP(3);
