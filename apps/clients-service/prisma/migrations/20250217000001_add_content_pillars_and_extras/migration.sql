-- AlterTable (contentPillars on MarketingStrategy)
ALTER TABLE "MarketingStrategy" ADD COLUMN "contentPillars" JSONB;

-- AlterTable (discoveryExtras on Client)
ALTER TABLE "Client" ADD COLUMN "discoveryExtras" JSONB;
