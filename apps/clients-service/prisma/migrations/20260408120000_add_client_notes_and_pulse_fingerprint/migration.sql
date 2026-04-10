-- AlterTable: add clientNotes for free-form discovery context and pulseInputFingerprint for Pulse cache
ALTER TABLE "clients"."Client" ADD COLUMN IF NOT EXISTS "clientNotes" TEXT;
ALTER TABLE "clients"."Client" ADD COLUMN IF NOT EXISTS "pulseInputFingerprint" TEXT;
