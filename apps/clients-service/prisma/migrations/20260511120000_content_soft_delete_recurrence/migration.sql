-- ContentItem soft-delete + optional recurrence hint
ALTER TABLE "clients"."ContentItem" ADD COLUMN IF NOT EXISTS "recurrenceRule" TEXT;
ALTER TABLE "clients"."ContentItem" ADD COLUMN IF NOT EXISTS "deletedAt" TIMESTAMP(3);

CREATE INDEX IF NOT EXISTS "ContentItem_clientId_deletedAt_idx" ON "clients"."ContentItem" ("clientId", "deletedAt");
