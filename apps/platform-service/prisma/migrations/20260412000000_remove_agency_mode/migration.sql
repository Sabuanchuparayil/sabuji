-- Remove the deprecated AgencyMode column and enum.
-- All feature gating now uses plan limits and PartnerType instead.

ALTER TABLE "platform"."Agency" DROP COLUMN IF EXISTS "business_mode";

DROP TYPE IF EXISTS "platform"."AgencyMode";
