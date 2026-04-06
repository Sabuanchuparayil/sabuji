-- AlterTable: add pulseBadgeEnabled to Agency
ALTER TABLE "platform"."Agency" ADD COLUMN IF NOT EXISTS "pulseBadgeEnabled" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable: add socialListening to PlanLimit
ALTER TABLE "platform"."PlanLimit" ADD COLUMN IF NOT EXISTS "socialListening" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE IF NOT EXISTS "platform"."PulseBenchmark" (
    "id" TEXT NOT NULL,
    "industry" TEXT NOT NULL,
    "market" TEXT NOT NULL,
    "avgScore" DOUBLE PRECISION NOT NULL,
    "percentile25" DOUBLE PRECISION NOT NULL,
    "percentile50" DOUBLE PRECISION NOT NULL,
    "percentile75" DOUBLE PRECISION NOT NULL,
    "sampleSize" INTEGER NOT NULL,
    "snapshotMonth" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PulseBenchmark_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "PulseBenchmark_industry_market_snapshotMonth_key" ON "platform"."PulseBenchmark"("industry", "market", "snapshotMonth");

-- CreateTable
CREATE TABLE IF NOT EXISTS "platform"."LeaderboardOptIn" (
    "id" TEXT NOT NULL,
    "agencyId" TEXT NOT NULL,
    "optedIn" BOOLEAN NOT NULL DEFAULT false,
    "optedInAt" TIMESTAMP(3),
    "displayName" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LeaderboardOptIn_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "LeaderboardOptIn_agencyId_key" ON "platform"."LeaderboardOptIn"("agencyId");

-- AddForeignKey
ALTER TABLE "platform"."LeaderboardOptIn" ADD CONSTRAINT "LeaderboardOptIn_agencyId_fkey" FOREIGN KEY ("agencyId") REFERENCES "platform"."Agency"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- CreateTable
CREATE TABLE IF NOT EXISTS "platform"."ProspectScan" (
    "id" TEXT NOT NULL,
    "agencyId" TEXT,
    "websiteUrl" TEXT NOT NULL,
    "email" TEXT,
    "businessName" TEXT,
    "industry" TEXT,
    "market" TEXT,
    "pulseScore" INTEGER,
    "breakdown" JSONB,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "ipAddress" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ProspectScan_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ProspectScan_agencyId_idx" ON "platform"."ProspectScan"("agencyId");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ProspectScan_email_idx" ON "platform"."ProspectScan"("email");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ProspectScan_ipAddress_createdAt_idx" ON "platform"."ProspectScan"("ipAddress", "createdAt");

-- AddForeignKey
ALTER TABLE "platform"."ProspectScan" ADD CONSTRAINT "ProspectScan_agencyId_fkey" FOREIGN KEY ("agencyId") REFERENCES "platform"."Agency"("id") ON DELETE SET NULL ON UPDATE CASCADE;
