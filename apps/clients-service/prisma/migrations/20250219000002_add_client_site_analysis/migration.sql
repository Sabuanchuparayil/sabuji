-- CreateTable
CREATE TABLE "clients"."ClientSiteAnalysis" (
    "id" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "title" TEXT,
    "metaDescription" TEXT,
    "ogImage" TEXT,
    "statusCode" INTEGER,
    "seoScore" INTEGER,
    "seoNotes" JSONB,
    "crawledAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ClientSiteAnalysis_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ClientSiteAnalysis_clientId_url_key" ON "clients"."ClientSiteAnalysis"("clientId", "url");

-- AddForeignKey
ALTER TABLE "clients"."ClientSiteAnalysis" ADD CONSTRAINT "ClientSiteAnalysis_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "clients"."Client"("id") ON DELETE CASCADE ON UPDATE CASCADE;
