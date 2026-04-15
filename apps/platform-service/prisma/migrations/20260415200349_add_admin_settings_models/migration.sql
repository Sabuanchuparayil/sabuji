-- AlterTable
ALTER TABLE "platform"."Agency" ADD COLUMN "auditLogs" TEXT,
ADD COLUMN "webhooks" TEXT,
ADD COLUMN "socialIntegrations" TEXT,
ADD COLUMN "validationRules" TEXT;

-- CreateTable
CREATE TABLE "platform"."PlatformSettingAuditLog" (
    "id" TEXT NOT NULL,
    "agencyId" TEXT NOT NULL,
    "settingKey" TEXT NOT NULL,
    "settingGroup" TEXT NOT NULL,
    "oldValue" TEXT,
    "newValue" TEXT,
    "changeType" TEXT NOT NULL,
    "changedBy" TEXT NOT NULL,
    "changedByName" TEXT,
    "reason" TEXT,
    "ipAddress" TEXT,
    "userAgent" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PlatformSettingAuditLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "platform"."WebhookConfig" (
    "id" TEXT NOT NULL,
    "agencyId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "eventTypes" TEXT NOT NULL,
    "platform" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "retryCount" INTEGER NOT NULL DEFAULT 3,
    "retryDelay" INTEGER NOT NULL DEFAULT 5000,
    "secret" TEXT,
    "headers" JSONB,
    "createdBy" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "WebhookConfig_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "platform"."WebhookLog" (
    "id" TEXT NOT NULL,
    "webhookId" TEXT NOT NULL,
    "eventType" TEXT NOT NULL,
    "triggerData" JSONB,
    "statusCode" INTEGER,
    "responseBody" TEXT,
    "error" TEXT,
    "retryAttempt" INTEGER NOT NULL DEFAULT 0,
    "duration" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "WebhookLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "platform"."SocialMediaIntegration" (
    "id" TEXT NOT NULL,
    "agencyId" TEXT NOT NULL,
    "platform" TEXT NOT NULL,
    "apiKey" TEXT NOT NULL,
    "apiSecret" TEXT,
    "accessToken" TEXT,
    "refreshToken" TEXT,
    "expiresAt" TIMESTAMP(3),
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "accountHandle" TEXT,
    "metadata" JSONB,
    "lastSyncedAt" TIMESTAMP(3),
    "createdBy" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SocialMediaIntegration_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "platform"."SettingValidationRule" (
    "id" TEXT NOT NULL,
    "agencyId" TEXT,
    "settingKey" TEXT NOT NULL,
    "validationType" TEXT NOT NULL,
    "validationValue" TEXT NOT NULL,
    "isAlert" BOOLEAN NOT NULL DEFAULT false,
    "alertSeverity" TEXT NOT NULL DEFAULT 'warning',
    "description" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SettingValidationRule_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "PlatformSettingAuditLog_agencyId_createdAt_idx" ON "platform"."PlatformSettingAuditLog"("agencyId", "createdAt");

-- CreateIndex
CREATE INDEX "PlatformSettingAuditLog_settingKey_idx" ON "platform"."PlatformSettingAuditLog"("settingKey");

-- CreateIndex
CREATE INDEX "PlatformSettingAuditLog_settingGroup_idx" ON "platform"."PlatformSettingAuditLog"("settingGroup");

-- CreateIndex
CREATE INDEX "WebhookConfig_agencyId_idx" ON "platform"."WebhookConfig"("agencyId");

-- CreateIndex
CREATE INDEX "WebhookConfig_isActive_idx" ON "platform"."WebhookConfig"("isActive");

-- CreateIndex
CREATE INDEX "WebhookLog_webhookId_createdAt_idx" ON "platform"."WebhookLog"("webhookId", "createdAt");

-- CreateIndex
CREATE INDEX "WebhookLog_eventType_idx" ON "platform"."WebhookLog"("eventType");

-- CreateIndex
CREATE UNIQUE INDEX "SocialMediaIntegration_agencyId_platform_key" ON "platform"."SocialMediaIntegration"("agencyId", "platform");

-- CreateIndex
CREATE INDEX "SocialMediaIntegration_agencyId_idx" ON "platform"."SocialMediaIntegration"("agencyId");

-- CreateIndex
CREATE INDEX "SocialMediaIntegration_platform_idx" ON "platform"."SocialMediaIntegration"("platform");

-- CreateIndex
CREATE INDEX "SettingValidationRule_agencyId_idx" ON "platform"."SettingValidationRule"("agencyId");

-- CreateIndex
CREATE INDEX "SettingValidationRule_settingKey_idx" ON "platform"."SettingValidationRule"("settingKey");

-- AddForeignKey
ALTER TABLE "platform"."PlatformSettingAuditLog" ADD CONSTRAINT "PlatformSettingAuditLog_agencyId_fkey" FOREIGN KEY ("agencyId") REFERENCES "platform"."Agency"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "platform"."WebhookConfig" ADD CONSTRAINT "WebhookConfig_agencyId_fkey" FOREIGN KEY ("agencyId") REFERENCES "platform"."Agency"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "platform"."WebhookLog" ADD CONSTRAINT "WebhookLog_webhookId_fkey" FOREIGN KEY ("webhookId") REFERENCES "platform"."WebhookConfig"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "platform"."SocialMediaIntegration" ADD CONSTRAINT "SocialMediaIntegration_agencyId_fkey" FOREIGN KEY ("agencyId") REFERENCES "platform"."Agency"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "platform"."SettingValidationRule" ADD CONSTRAINT "SettingValidationRule_agencyId_fkey" FOREIGN KEY ("agencyId") REFERENCES "platform"."Agency"("id") ON DELETE CASCADE ON UPDATE CASCADE;
