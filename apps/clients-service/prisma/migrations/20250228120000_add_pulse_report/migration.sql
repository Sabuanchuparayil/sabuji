-- Add pulseReport JSON column for detailed pulse report
ALTER TABLE "clients"."Client" ADD COLUMN IF NOT EXISTS "pulseReport" JSONB;
