-- AlterTable
ALTER TABLE "clients"."PulseLead" ADD COLUMN IF NOT EXISTS "emailOtp" TEXT;
ALTER TABLE "clients"."PulseLead" ADD COLUMN IF NOT EXISTS "emailOtpExpiresAt" TIMESTAMP(3);
ALTER TABLE "clients"."PulseLead" ADD COLUMN IF NOT EXISTS "emailOtpAttempts" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "clients"."PulseLead" ADD COLUMN IF NOT EXISTS "emailOtpSendWindowStart" TIMESTAMP(3);
ALTER TABLE "clients"."PulseLead" ADD COLUMN IF NOT EXISTS "emailOtpSendCount" INTEGER NOT NULL DEFAULT 0;
