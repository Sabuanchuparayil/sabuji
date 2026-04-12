-- CreateTable
CREATE TABLE IF NOT EXISTS "clients"."VideoGenerationJob" (
    "id" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "agencyId" TEXT NOT NULL,
    "createdByUserId" TEXT,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "prompt" TEXT NOT NULL,
    "aspectRatio" TEXT NOT NULL DEFAULT '16:9',
    "durationSeconds" INTEGER NOT NULL DEFAULT 5,
    "referenceCreativeId" TEXT,
    "billingMode" TEXT NOT NULL DEFAULT 'addon',
    "creditCost" INTEGER NOT NULL DEFAULT 0,
    "outputCreativeId" TEXT,
    "errorMessage" TEXT,
    "source" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "VideoGenerationJob_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX IF NOT EXISTS "VideoGenerationJob_clientId_status_idx" ON "clients"."VideoGenerationJob"("clientId", "status");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "VideoGenerationJob_agencyId_status_idx" ON "clients"."VideoGenerationJob"("agencyId", "status");

-- AddForeignKey
DO $$ BEGIN
  ALTER TABLE "clients"."VideoGenerationJob" ADD CONSTRAINT "VideoGenerationJob_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "clients"."Client"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
