-- Brand Vault: review gate for auto-extracted assets + default creative flag
ALTER TABLE "clients"."ClientBrandAsset" ADD COLUMN IF NOT EXISTS "status" TEXT NOT NULL DEFAULT 'approved';
ALTER TABLE "clients"."ClientBrandAsset" ADD COLUMN IF NOT EXISTS "isDefaultCreative" BOOLEAN NOT NULL DEFAULT false;

CREATE INDEX IF NOT EXISTS "ClientBrandAsset_clientId_status_idx" ON "clients"."ClientBrandAsset" ("clientId", "status");

-- Existing crawler rows were saved with notes = auto-extracted; move them to pending review
UPDATE "clients"."ClientBrandAsset" SET "status" = 'pending_review' WHERE "notes" = 'auto-extracted';
