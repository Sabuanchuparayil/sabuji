-- Add pulseSchedule column for automated recurring pulse scans
ALTER TABLE "clients"."Client" ADD COLUMN IF NOT EXISTS "pulseSchedule" TEXT DEFAULT 'off';
