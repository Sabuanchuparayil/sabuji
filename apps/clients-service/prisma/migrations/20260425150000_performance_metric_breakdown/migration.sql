-- AlterTable
ALTER TABLE "clients"."PerformanceMetric" ADD COLUMN IF NOT EXISTS "breakdown" JSONB;
