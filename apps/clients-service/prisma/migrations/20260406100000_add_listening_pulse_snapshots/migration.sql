-- CreateTable
CREATE TABLE IF NOT EXISTS "clients"."PulseLead" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "phoneConfirmed" BOOLEAN NOT NULL DEFAULT false,
    "businessName" TEXT NOT NULL,
    "websiteUrl" TEXT,
    "socialUrl" TEXT,
    "industry" TEXT NOT NULL,
    "country" TEXT NOT NULL,
    "countryCode" TEXT NOT NULL DEFAULT '',
    "businessType" TEXT NOT NULL DEFAULT '',
    "status" TEXT NOT NULL DEFAULT 'pending',
    "agentName" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "confirmCode" TEXT,
    "confirmCodeExp" TIMESTAMP(3),
    "magicToken" TEXT,
    "magicLinkSentAt" TIMESTAMP(3),
    "adminNotes" TEXT,
    "reviewedBy" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "source" TEXT NOT NULL DEFAULT 'chatbot',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PulseLead_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "PulseLead_sessionId_key" ON "clients"."PulseLead"("sessionId");

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "PulseLead_magicToken_key" ON "clients"."PulseLead"("magicToken");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "PulseLead_status_idx" ON "clients"."PulseLead"("status");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "PulseLead_createdAt_idx" ON "clients"."PulseLead"("createdAt");

-- CreateTable
CREATE TABLE IF NOT EXISTS "clients"."BrandMention" (
    "id" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "agencyId" TEXT NOT NULL,
    "source" TEXT NOT NULL,
    "platform" TEXT,
    "query" TEXT NOT NULL,
    "title" TEXT,
    "snippet" TEXT NOT NULL,
    "url" TEXT,
    "author" TEXT,
    "authorHandle" TEXT,
    "publishedAt" TIMESTAMP(3) NOT NULL,
    "sentiment" TEXT NOT NULL,
    "sentimentScore" DOUBLE PRECISION NOT NULL,
    "metadata" JSONB NOT NULL DEFAULT '{}',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BrandMention_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX IF NOT EXISTS "BrandMention_clientId_createdAt_idx" ON "clients"."BrandMention"("clientId", "createdAt");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "BrandMention_clientId_sentiment_idx" ON "clients"."BrandMention"("clientId", "sentiment");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "BrandMention_clientId_source_idx" ON "clients"."BrandMention"("clientId", "source");

-- AddForeignKey
ALTER TABLE "clients"."BrandMention" ADD CONSTRAINT "BrandMention_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "clients"."Client"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- CreateTable
CREATE TABLE IF NOT EXISTS "clients"."ListeningKeyword" (
    "id" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "keyword" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ListeningKeyword_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "ListeningKeyword_clientId_keyword_key" ON "clients"."ListeningKeyword"("clientId", "keyword");

-- AddForeignKey
ALTER TABLE "clients"."ListeningKeyword" ADD CONSTRAINT "ListeningKeyword_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "clients"."Client"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- CreateTable
CREATE TABLE IF NOT EXISTS "clients"."CrisisAlert" (
    "id" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "agencyId" TEXT NOT NULL,
    "severity" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "mentionCount" INTEGER NOT NULL,
    "windowMinutes" INTEGER NOT NULL DEFAULT 60,
    "resolvedAt" TIMESTAMP(3),
    "data" JSONB NOT NULL DEFAULT '{}',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CrisisAlert_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "clients"."CrisisAlert" ADD CONSTRAINT "CrisisAlert_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "clients"."Client"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- CreateTable
CREATE TABLE IF NOT EXISTS "clients"."PulseSnapshot" (
    "id" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "agencyId" TEXT NOT NULL,
    "score" INTEGER NOT NULL,
    "breakdown" JSONB NOT NULL,
    "industry" TEXT NOT NULL,
    "market" TEXT NOT NULL,
    "snapshotMonth" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PulseSnapshot_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "PulseSnapshot_clientId_snapshotMonth_key" ON "clients"."PulseSnapshot"("clientId", "snapshotMonth");

-- AddForeignKey
ALTER TABLE "clients"."PulseSnapshot" ADD CONSTRAINT "PulseSnapshot_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "clients"."Client"("id") ON DELETE CASCADE ON UPDATE CASCADE;
