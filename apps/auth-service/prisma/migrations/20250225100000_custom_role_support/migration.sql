-- Add PLATFORM_SUPPORT to AgencyRole enum
DO $$ BEGIN
  ALTER TYPE "auth"."AgencyRole" ADD VALUE IF NOT EXISTS 'PLATFORM_SUPPORT' AFTER 'PLATFORM_ADMIN';
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

-- AlterTable User: Add customRoleId
ALTER TABLE "auth"."User" ADD COLUMN IF NOT EXISTS "customRoleId" TEXT;
