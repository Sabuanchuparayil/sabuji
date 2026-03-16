-- Add ContentStatus enum
CREATE TYPE "clients"."ContentStatus" AS ENUM ('draft', 'scheduled', 'in_review', 'approved', 'publishing', 'published', 'failed');

-- Add missing columns to ContentItem (table already exists but missing newer columns)
ALTER TABLE "clients"."ContentItem" ADD COLUMN IF NOT EXISTS "status" "clients"."ContentStatus" NOT NULL DEFAULT 'draft';
ALTER TABLE "clients"."ContentItem" ADD COLUMN IF NOT EXISTS "publishError" TEXT;
ALTER TABLE "clients"."ContentItem" ADD COLUMN IF NOT EXISTS "commerceLinks" JSONB;

-- Create index on ContentItem(clientId, status)
CREATE INDEX IF NOT EXISTS "ContentItem_clientId_status_idx" ON "clients"."ContentItem"("clientId", "status");
-- Create index on ContentItem(clientId, scheduledFor)
CREATE INDEX IF NOT EXISTS "ContentItem_clientId_scheduledFor_idx" ON "clients"."ContentItem"("clientId", "scheduledFor");

-- Milestone table
CREATE TABLE IF NOT EXISTS "clients"."Milestone" (
    "id" TEXT NOT NULL,
    "strategyId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "targetDate" TIMESTAMP(3) NOT NULL,
    "completedAt" TIMESTAMP(3),
    "status" TEXT NOT NULL DEFAULT 'pending',
    "category" TEXT NOT NULL DEFAULT 'general',
    "kpiTarget" JSONB,
    "kpiActual" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "Milestone_pkey" PRIMARY KEY ("id")
);
ALTER TABLE "clients"."Milestone" ADD CONSTRAINT "Milestone_strategyId_fkey" FOREIGN KEY ("strategyId") REFERENCES "clients"."MarketingStrategy"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- ContentVariation table
CREATE TABLE IF NOT EXISTS "clients"."ContentVariation" (
    "id" TEXT NOT NULL,
    "contentItemId" TEXT,
    "clientId" TEXT NOT NULL,
    "swipeSessionId" TEXT NOT NULL,
    "variantIndex" INTEGER NOT NULL,
    "caption" TEXT NOT NULL,
    "cta" TEXT,
    "hashtags" TEXT[],
    "language" TEXT NOT NULL DEFAULT 'en',
    "platform" TEXT NOT NULL,
    "contentTheme" TEXT NOT NULL,
    "voiceScore" INTEGER,
    "voiceNotes" TEXT,
    "decision" TEXT NOT NULL DEFAULT 'pending',
    "decidedAt" TIMESTAMP(3),
    "decidedBy" TEXT,
    "editedCaption" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "ContentVariation_pkey" PRIMARY KEY ("id")
);
ALTER TABLE "clients"."ContentVariation" ADD CONSTRAINT "ContentVariation_contentItemId_fkey" FOREIGN KEY ("contentItemId") REFERENCES "clients"."ContentItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "clients"."ContentVariation" ADD CONSTRAINT "ContentVariation_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "clients"."Client"("id") ON DELETE CASCADE ON UPDATE CASCADE;
CREATE INDEX IF NOT EXISTS "ContentVariation_clientId_swipeSessionId_idx" ON "clients"."ContentVariation"("clientId", "swipeSessionId");

-- ContentVersion table
CREATE TABLE IF NOT EXISTS "clients"."ContentVersion" (
    "id" TEXT NOT NULL,
    "contentItemId" TEXT NOT NULL,
    "version" INTEGER NOT NULL,
    "caption" TEXT NOT NULL,
    "title" TEXT,
    "imageUrl" TEXT,
    "videoUrl" TEXT,
    "cta" TEXT,
    "hashtags" TEXT[],
    "editedBy" TEXT NOT NULL,
    "changeNote" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ContentVersion_pkey" PRIMARY KEY ("id")
);
ALTER TABLE "clients"."ContentVersion" ADD CONSTRAINT "ContentVersion_contentItemId_fkey" FOREIGN KEY ("contentItemId") REFERENCES "clients"."ContentItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;
CREATE UNIQUE INDEX IF NOT EXISTS "ContentVersion_contentItemId_version_key" ON "clients"."ContentVersion"("contentItemId", "version");

-- ContentComment table
CREATE TABLE IF NOT EXISTS "clients"."ContentComment" (
    "id" TEXT NOT NULL,
    "contentItemId" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "parentId" TEXT,
    "resolvedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "ContentComment_pkey" PRIMARY KEY ("id")
);
ALTER TABLE "clients"."ContentComment" ADD CONSTRAINT "ContentComment_contentItemId_fkey" FOREIGN KEY ("contentItemId") REFERENCES "clients"."ContentItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;
CREATE INDEX IF NOT EXISTS "ContentComment_contentItemId_idx" ON "clients"."ContentComment"("contentItemId");

-- CompetitorAlert table
CREATE TABLE IF NOT EXISTS "clients"."CompetitorAlert" (
    "id" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "competitorUrl" TEXT NOT NULL,
    "alertType" TEXT NOT NULL,
    "severity" TEXT NOT NULL DEFAULT 'medium',
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "data" JSONB,
    "readAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "CompetitorAlert_pkey" PRIMARY KEY ("id")
);
ALTER TABLE "clients"."CompetitorAlert" ADD CONSTRAINT "CompetitorAlert_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "clients"."Client"("id") ON DELETE CASCADE ON UPDATE CASCADE;
CREATE INDEX IF NOT EXISTS "CompetitorAlert_clientId_readAt_idx" ON "clients"."CompetitorAlert"("clientId", "readAt");
CREATE INDEX IF NOT EXISTS "CompetitorAlert_clientId_alertType_idx" ON "clients"."CompetitorAlert"("clientId", "alertType");

-- TeamTask table
CREATE TABLE IF NOT EXISTS "clients"."TeamTask" (
    "id" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "assigneeId" TEXT,
    "assignedBy" TEXT,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "priority" TEXT NOT NULL DEFAULT 'medium',
    "category" TEXT NOT NULL DEFAULT 'general',
    "contentId" TEXT,
    "dueDate" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "TeamTask_pkey" PRIMARY KEY ("id")
);
ALTER TABLE "clients"."TeamTask" ADD CONSTRAINT "TeamTask_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "clients"."Client"("id") ON DELETE CASCADE ON UPDATE CASCADE;
CREATE INDEX IF NOT EXISTS "TeamTask_clientId_status_idx" ON "clients"."TeamTask"("clientId", "status");
CREATE INDEX IF NOT EXISTS "TeamTask_assigneeId_status_idx" ON "clients"."TeamTask"("assigneeId", "status");

-- HashtagSet table
CREATE TABLE IF NOT EXISTS "clients"."HashtagSet" (
    "id" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "hashtags" TEXT[],
    "platform" TEXT,
    "category" TEXT,
    "usageCount" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "HashtagSet_pkey" PRIMARY KEY ("id")
);
ALTER TABLE "clients"."HashtagSet" ADD CONSTRAINT "HashtagSet_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "clients"."Client"("id") ON DELETE CASCADE ON UPDATE CASCADE;
CREATE INDEX IF NOT EXISTS "HashtagSet_clientId_idx" ON "clients"."HashtagSet"("clientId");

-- CulturalEvent table
CREATE TABLE IF NOT EXISTS "clients"."CulturalEvent" (
    "id" TEXT NOT NULL,
    "agencyId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,
    "endDate" TIMESTAMP(3),
    "type" TEXT NOT NULL,
    "markets" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "commercialOpportunity" TEXT,
    "leadTimeDays" INTEGER NOT NULL DEFAULT 14,
    "hashtags" TEXT[],
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "CulturalEvent_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "CulturalEvent_agencyId_idx" ON "clients"."CulturalEvent"("agencyId");
CREATE INDEX IF NOT EXISTS "CulturalEvent_date_idx" ON "clients"."CulturalEvent"("date");

-- ClientCreditAllocation table
CREATE TABLE IF NOT EXISTS "clients"."ClientCreditAllocation" (
    "id" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "monthlyBudget" INTEGER,
    "spentThisMonth" INTEGER NOT NULL DEFAULT 0,
    "alertThreshold" INTEGER,
    "resetDay" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "ClientCreditAllocation_pkey" PRIMARY KEY ("id")
);
ALTER TABLE "clients"."ClientCreditAllocation" ADD CONSTRAINT "ClientCreditAllocation_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "clients"."Client"("id") ON DELETE CASCADE ON UPDATE CASCADE;
CREATE UNIQUE INDEX IF NOT EXISTS "ClientCreditAllocation_clientId_key" ON "clients"."ClientCreditAllocation"("clientId");

-- WebhookEndpoint table
CREATE TABLE IF NOT EXISTS "clients"."WebhookEndpoint" (
    "id" TEXT NOT NULL,
    "agencyId" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "events" TEXT[],
    "secret" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "failCount" INTEGER NOT NULL DEFAULT 0,
    "lastSentAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "WebhookEndpoint_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "WebhookEndpoint_agencyId_isActive_idx" ON "clients"."WebhookEndpoint"("agencyId", "isActive");
