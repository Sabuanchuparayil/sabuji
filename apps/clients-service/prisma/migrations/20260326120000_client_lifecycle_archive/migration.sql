-- Brand lifecycle: partners can archive inactive businesses
ALTER TABLE "clients"."Client" ADD COLUMN IF NOT EXISTS "lifecycleStatus" TEXT NOT NULL DEFAULT 'active';
ALTER TABLE "clients"."Client" ADD COLUMN IF NOT EXISTS "archivedAt" TIMESTAMP(3);
