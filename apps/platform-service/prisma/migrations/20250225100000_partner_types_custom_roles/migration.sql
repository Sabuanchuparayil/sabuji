-- CreateEnum PartnerType
DO $$ BEGIN
  CREATE TYPE "platform"."PartnerType" AS ENUM ('AGENCY', 'FREELANCER', 'RESELLER', 'AFFILIATE');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

-- AlterTable Agency: Add partner fields
ALTER TABLE "platform"."Agency" ADD COLUMN IF NOT EXISTS "partnerType" "platform"."PartnerType" NOT NULL DEFAULT 'AGENCY';
ALTER TABLE "platform"."Agency" ADD COLUMN IF NOT EXISTS "referredBy" TEXT;
ALTER TABLE "platform"."Agency" ADD COLUMN IF NOT EXISTS "commissionPercent" DOUBLE PRECISION;
ALTER TABLE "platform"."Agency" ADD COLUMN IF NOT EXISTS "commissionModel" TEXT;
ALTER TABLE "platform"."Agency" ADD COLUMN IF NOT EXISTS "onboardedAt" TIMESTAMP(3);
ALTER TABLE "platform"."Agency" ADD COLUMN IF NOT EXISTS "partnerStatus" TEXT DEFAULT 'active';

-- CreateTable CustomRole
CREATE TABLE IF NOT EXISTS "platform"."CustomRole" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "tier" TEXT NOT NULL,
    "baseTemplate" TEXT,
    "permissions" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "agencyId" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CustomRole_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "CustomRole_agencyId_name_key" ON "platform"."CustomRole"("agencyId", "name");

-- AddForeignKey CustomRole -> Agency
DO $$ BEGIN
  ALTER TABLE "platform"."CustomRole" ADD CONSTRAINT "CustomRole_agencyId_fkey" FOREIGN KEY ("agencyId") REFERENCES "platform"."Agency"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

-- AlterTable AgencyInvite: Add customRoleId
ALTER TABLE "platform"."AgencyInvite" ADD COLUMN IF NOT EXISTS "customRoleId" TEXT;

-- AddForeignKey ApiUsage -> Agency (missing from previous migration)
DO $$ BEGIN
  ALTER TABLE "platform"."ApiUsage" ADD CONSTRAINT "ApiUsage_agencyId_fkey" FOREIGN KEY ("agencyId") REFERENCES "platform"."Agency"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;
