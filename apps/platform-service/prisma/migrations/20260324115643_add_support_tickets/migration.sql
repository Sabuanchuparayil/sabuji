-- CreateTable
CREATE TABLE "platform"."OnboardingLink" (
    "id" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "agencyId" TEXT NOT NULL,
    "createdBy" TEXT NOT NULL,
    "label" TEXT,
    "defaultPlan" TEXT,
    "maxUses" INTEGER NOT NULL DEFAULT 0,
    "useCount" INTEGER NOT NULL DEFAULT 0,
    "expiresAt" TIMESTAMP(3),
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "OnboardingLink_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "platform"."Referral" (
    "id" TEXT NOT NULL,
    "referrerAgencyId" TEXT NOT NULL,
    "referredAgencyId" TEXT,
    "referredClientId" TEXT,
    "referralCode" TEXT NOT NULL,
    "source" TEXT,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "commissionAmount" DOUBLE PRECISION,
    "commissionCurrency" TEXT NOT NULL DEFAULT 'USD',
    "paidAt" TIMESTAMP(3),
    "convertedAt" TIMESTAMP(3),
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Referral_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "platform"."SupportTicket" (
    "id" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'open',
    "priority" TEXT NOT NULL DEFAULT 'normal',
    "category" TEXT,
    "createdByUserId" TEXT NOT NULL,
    "createdByEmail" TEXT NOT NULL,
    "createdByName" TEXT,
    "targetType" TEXT NOT NULL DEFAULT 'platform_admin',
    "agencyId" TEXT,
    "resolvedAt" TIMESTAMP(3),
    "resolvedByUserId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SupportTicket_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "platform"."SupportTicketMessage" (
    "id" TEXT NOT NULL,
    "ticketId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "userEmail" TEXT NOT NULL,
    "userName" TEXT,
    "message" TEXT NOT NULL,
    "isStaff" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SupportTicketMessage_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "OnboardingLink_token_key" ON "platform"."OnboardingLink"("token");

-- CreateIndex
CREATE INDEX "OnboardingLink_agencyId_idx" ON "platform"."OnboardingLink"("agencyId");

-- CreateIndex
CREATE INDEX "Referral_referrerAgencyId_idx" ON "platform"."Referral"("referrerAgencyId");

-- CreateIndex
CREATE INDEX "Referral_referralCode_idx" ON "platform"."Referral"("referralCode");

-- CreateIndex
CREATE INDEX "SupportTicket_createdByUserId_idx" ON "platform"."SupportTicket"("createdByUserId");

-- CreateIndex
CREATE INDEX "SupportTicket_agencyId_targetType_idx" ON "platform"."SupportTicket"("agencyId", "targetType");

-- CreateIndex
CREATE INDEX "SupportTicket_status_idx" ON "platform"."SupportTicket"("status");

-- CreateIndex
CREATE INDEX "SupportTicketMessage_ticketId_idx" ON "platform"."SupportTicketMessage"("ticketId");

-- AddForeignKey
ALTER TABLE "platform"."OnboardingLink" ADD CONSTRAINT "OnboardingLink_agencyId_fkey" FOREIGN KEY ("agencyId") REFERENCES "platform"."Agency"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "platform"."Referral" ADD CONSTRAINT "Referral_referrerAgencyId_fkey" FOREIGN KEY ("referrerAgencyId") REFERENCES "platform"."Agency"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "platform"."SupportTicketMessage" ADD CONSTRAINT "SupportTicketMessage_ticketId_fkey" FOREIGN KEY ("ticketId") REFERENCES "platform"."SupportTicket"("id") ON DELETE CASCADE ON UPDATE CASCADE;
