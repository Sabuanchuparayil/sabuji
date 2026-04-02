-- CreateTable
CREATE TABLE "clients"."CampaignRequirement" (
    "id" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "agencyId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "objective" TEXT NOT NULL,
    "description" TEXT,
    "targetAudience" TEXT,
    "platforms" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "startDate" TIMESTAMP(3),
    "endDate" TIMESTAMP(3),
    "budget" DOUBLE PRECISION,
    "culturalEventId" TEXT,
    "hashtags" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "tone" TEXT,
    "contentTypes" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "frequency" TEXT,
    "generatedContent" JSONB,
    "status" TEXT NOT NULL DEFAULT 'draft',
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CampaignRequirement_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "CampaignRequirement_clientId_idx" ON "clients"."CampaignRequirement"("clientId");

-- CreateIndex
CREATE INDEX "CampaignRequirement_agencyId_idx" ON "clients"."CampaignRequirement"("agencyId");

-- AddForeignKey
ALTER TABLE "clients"."CampaignRequirement" ADD CONSTRAINT "CampaignRequirement_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "clients"."Client"("id") ON DELETE CASCADE ON UPDATE CASCADE;
