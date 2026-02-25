-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "platform";

-- CreateEnum
CREATE TYPE "platform"."AgencyRole" AS ENUM ('PLATFORM_ADMIN', 'AGENCY_SUPER_ADMIN', 'AGENCY_ADMIN', 'AGENCY_EDITOR', 'AGENCY_VIEWER');

-- CreateTable
CREATE TABLE "platform"."Agency" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "logoUrl" TEXT,
    "plan" TEXT NOT NULL DEFAULT 'free',
    "credits" INTEGER DEFAULT 0,
    "creditExempt" BOOLEAN NOT NULL DEFAULT false,
    "suspended" BOOLEAN NOT NULL DEFAULT false,
    "timezone" TEXT DEFAULT 'UTC',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Agency_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "platform"."PlanLimit" (
    "id" TEXT NOT NULL,
    "plan" TEXT NOT NULL,
    "displayName" TEXT NOT NULL,
    "maxClients" INTEGER,
    "maxContentPerMonth" INTEGER,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PlanLimit_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "platform"."AgencyPlanOverride" (
    "id" TEXT NOT NULL,
    "agencyId" TEXT NOT NULL,
    "maxClients" INTEGER,
    "maxContentPerMonth" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AgencyPlanOverride_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "platform"."AdminAuditLog" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "resourceType" TEXT NOT NULL,
    "resourceId" TEXT,
    "details" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AdminAuditLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "platform"."ApiProviderConfig" (
    "id" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "displayName" TEXT NOT NULL,
    "apiKey" TEXT NOT NULL,
    "model" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "priority" INTEGER NOT NULL DEFAULT 0,
    "maxTokens" INTEGER NOT NULL DEFAULT 4000,
    "costPer1kIn" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "costPer1kOut" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ApiProviderConfig_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "platform"."AiActionAssignment" (
    "id" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "configId" TEXT NOT NULL,
    "priority" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AiActionAssignment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "platform"."AgencyInvite" (
    "id" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "agencyId" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "agencyRole" "platform"."AgencyRole" NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdBy" TEXT NOT NULL,
    "usedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AgencyInvite_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "platform"."AgencyFeature" (
    "id" TEXT NOT NULL,
    "agencyId" TEXT NOT NULL,
    "feature" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AgencyFeature_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "platform"."AgencyApiConfig" (
    "id" TEXT NOT NULL,
    "agencyId" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "displayName" TEXT NOT NULL,
    "apiKey" TEXT NOT NULL,
    "model" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "maxTokens" INTEGER NOT NULL DEFAULT 4000,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AgencyApiConfig_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "platform"."Notification" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "agencyId" TEXT,
    "type" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT,
    "link" TEXT,
    "metadata" JSONB,
    "readAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Notification_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Agency_slug_key" ON "platform"."Agency"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "PlanLimit_plan_key" ON "platform"."PlanLimit"("plan");

-- CreateIndex
CREATE UNIQUE INDEX "AgencyPlanOverride_agencyId_key" ON "platform"."AgencyPlanOverride"("agencyId");

-- CreateIndex
CREATE UNIQUE INDEX "ApiProviderConfig_provider_key" ON "platform"."ApiProviderConfig"("provider");

-- CreateIndex
CREATE UNIQUE INDEX "AiActionAssignment_action_priority_key" ON "platform"."AiActionAssignment"("action", "priority");

-- CreateIndex
CREATE UNIQUE INDEX "AgencyInvite_token_key" ON "platform"."AgencyInvite"("token");

-- CreateIndex
CREATE UNIQUE INDEX "AgencyFeature_agencyId_feature_key" ON "platform"."AgencyFeature"("agencyId", "feature");

-- CreateIndex
CREATE UNIQUE INDEX "AgencyApiConfig_agencyId_provider_key" ON "platform"."AgencyApiConfig"("agencyId", "provider");

-- CreateIndex
CREATE INDEX "Notification_userId_readAt_idx" ON "platform"."Notification"("userId", "readAt");

-- AddForeignKey
ALTER TABLE "platform"."AgencyPlanOverride" ADD CONSTRAINT "AgencyPlanOverride_agencyId_fkey" FOREIGN KEY ("agencyId") REFERENCES "platform"."Agency"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "platform"."AiActionAssignment" ADD CONSTRAINT "AiActionAssignment_configId_fkey" FOREIGN KEY ("configId") REFERENCES "platform"."ApiProviderConfig"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "platform"."AgencyInvite" ADD CONSTRAINT "AgencyInvite_agencyId_fkey" FOREIGN KEY ("agencyId") REFERENCES "platform"."Agency"("id") ON DELETE CASCADE ON UPDATE CASCADE;

