-- Run this once against your clients DB if migrate deploy fails with P3005.
-- Then run: npx prisma migrate resolve --applied "20250217000000_add_discovery_fields"
--         npx prisma migrate resolve --applied "20250217000001_add_content_pillars_and_extras"

-- Migration 1: discovery fields on Client
ALTER TABLE "Client" ADD COLUMN IF NOT EXISTS "preferredPlatforms" TEXT[] DEFAULT ARRAY[]::TEXT[];
ALTER TABLE "Client" ADD COLUMN IF NOT EXISTS "brandTone" TEXT;
ALTER TABLE "Client" ADD COLUMN IF NOT EXISTS "painPoints" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- Migration 2: contentPillars and discoveryExtras
ALTER TABLE "MarketingStrategy" ADD COLUMN IF NOT EXISTS "contentPillars" JSONB;
ALTER TABLE "Client" ADD COLUMN IF NOT EXISTS "discoveryExtras" JSONB;
