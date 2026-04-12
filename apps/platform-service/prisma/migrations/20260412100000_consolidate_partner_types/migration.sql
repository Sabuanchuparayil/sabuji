-- Consolidate PartnerType: migrate FREELANCER and AFFILIATE to AGENCY, then drop them.

UPDATE "platform"."Agency"
SET "partnerType" = 'AGENCY'
WHERE "partnerType" IN ('FREELANCER', 'AFFILIATE');

ALTER TYPE "platform"."PartnerType" RENAME TO "PartnerType_old";

CREATE TYPE "platform"."PartnerType" AS ENUM ('AGENCY', 'RESELLER', 'ENTERPRISE');

ALTER TABLE "platform"."Agency"
  ALTER COLUMN "partnerType" DROP DEFAULT,
  ALTER COLUMN "partnerType" TYPE "platform"."PartnerType" USING ("partnerType"::text::"platform"."PartnerType"),
  ALTER COLUMN "partnerType" SET DEFAULT 'AGENCY';

DROP TYPE "platform"."PartnerType_old";

-- Add foreign key for referredAgencyId -> Agency (enables join for referral list display)
ALTER TABLE "platform"."Referral"
  ADD CONSTRAINT "Referral_referredAgencyId_fkey"
  FOREIGN KEY ("referredAgencyId") REFERENCES "platform"."Agency"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;
