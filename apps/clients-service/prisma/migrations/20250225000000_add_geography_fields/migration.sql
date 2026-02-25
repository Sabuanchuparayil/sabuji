-- AlterTable: Add geography & market fields to Client
ALTER TABLE "clients"."Client" ADD COLUMN IF NOT EXISTS "businessLocation" TEXT;
ALTER TABLE "clients"."Client" ADD COLUMN IF NOT EXISTS "serviceArea" TEXT;
ALTER TABLE "clients"."Client" ADD COLUMN IF NOT EXISTS "targetGeographies" TEXT[] DEFAULT ARRAY[]::TEXT[];
ALTER TABLE "clients"."Client" ADD COLUMN IF NOT EXISTS "languages" TEXT[] DEFAULT ARRAY[]::TEXT[];
ALTER TABLE "clients"."Client" ADD COLUMN IF NOT EXISTS "currency" TEXT DEFAULT 'USD';
ALTER TABLE "clients"."Client" ADD COLUMN IF NOT EXISTS "timezone" TEXT DEFAULT 'UTC';
