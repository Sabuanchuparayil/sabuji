-- CreateTable
CREATE TABLE "social"."FollowerSnapshot" (
    "id" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "agencyId" TEXT NOT NULL,
    "platform" TEXT NOT NULL,
    "handle" TEXT NOT NULL,
    "followers" INTEGER NOT NULL,
    "following" INTEGER,
    "posts" INTEGER,
    "engagement" DOUBLE PRECISION,
    "metadata" JSONB,
    "snapshotAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FollowerSnapshot_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "FollowerSnapshot_clientId_platform_idx" ON "social"."FollowerSnapshot"("clientId", "platform");

-- CreateIndex
CREATE INDEX "FollowerSnapshot_snapshotAt_idx" ON "social"."FollowerSnapshot"("snapshotAt");

-- CreateTable
CREATE TABLE "social"."GoogleIntegration" (
    "id" TEXT NOT NULL,
    "agencyId" TEXT NOT NULL,
    "clientId" TEXT,
    "type" TEXT NOT NULL,
    "propertyId" TEXT,
    "accountId" TEXT,
    "accessToken" TEXT NOT NULL,
    "refreshToken" TEXT,
    "tokenExpiresAt" TIMESTAMP(3),
    "email" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "GoogleIntegration_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "GoogleIntegration_agencyId_type_propertyId_key" ON "social"."GoogleIntegration"("agencyId", "type", "propertyId");

-- CreateTable
CREATE TABLE "social"."CompetitorAdSnapshot" (
    "id" TEXT NOT NULL,
    "agencyId" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "platform" TEXT NOT NULL,
    "advertiser" TEXT NOT NULL,
    "adId" TEXT,
    "headline" TEXT,
    "body" TEXT,
    "imageUrl" TEXT,
    "destinationUrl" TEXT,
    "startDate" TIMESTAMP(3),
    "endDate" TIMESTAMP(3),
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "metadata" JSONB,
    "capturedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CompetitorAdSnapshot_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "CompetitorAdSnapshot_clientId_platform_adId_key" ON "social"."CompetitorAdSnapshot"("clientId", "platform", "adId");

-- CreateIndex
CREATE INDEX "CompetitorAdSnapshot_clientId_platform_idx" ON "social"."CompetitorAdSnapshot"("clientId", "platform");

-- CreateIndex
CREATE INDEX "CompetitorAdSnapshot_advertiser_idx" ON "social"."CompetitorAdSnapshot"("advertiser");
