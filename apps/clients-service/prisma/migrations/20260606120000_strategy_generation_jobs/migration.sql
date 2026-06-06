-- CreateTable
CREATE TABLE IF NOT EXISTS "clients"."StrategyGenerationJob" (
    "id" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "agencyId" TEXT,
    "createdByUserId" TEXT,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "requestBody" JSONB,
    "creditCost" INTEGER NOT NULL DEFAULT 0,
    "strategyId" TEXT,
    "errorMessage" TEXT,
    "errorCode" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StrategyGenerationJob_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "StrategyGenerationJob_clientId_status_idx" ON "clients"."StrategyGenerationJob"("clientId", "status");
CREATE INDEX IF NOT EXISTS "StrategyGenerationJob_agencyId_status_idx" ON "clients"."StrategyGenerationJob"("agencyId", "status");

DO $$ BEGIN
  ALTER TABLE "clients"."StrategyGenerationJob" ADD CONSTRAINT "StrategyGenerationJob_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "clients"."Client"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
