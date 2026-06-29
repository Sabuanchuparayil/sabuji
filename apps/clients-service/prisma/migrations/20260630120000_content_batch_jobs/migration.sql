-- CreateTable
CREATE TABLE IF NOT EXISTS "clients"."ContentBatchJob" (
    "id" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "agencyId" TEXT,
    "createdByUserId" TEXT,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "requestBody" JSONB,
    "creditCost" INTEGER NOT NULL DEFAULT 0,
    "createdCount" INTEGER NOT NULL DEFAULT 0,
    "errorMessage" TEXT,
    "errorCode" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ContentBatchJob_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "ContentBatchJob_clientId_status_idx" ON "clients"."ContentBatchJob"("clientId", "status");
CREATE INDEX IF NOT EXISTS "ContentBatchJob_agencyId_status_idx" ON "clients"."ContentBatchJob"("agencyId", "status");

ALTER TABLE "clients"."ContentBatchJob" ADD CONSTRAINT "ContentBatchJob_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "clients"."Client"("id") ON DELETE CASCADE ON UPDATE CASCADE;
