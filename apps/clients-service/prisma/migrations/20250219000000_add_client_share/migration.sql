-- CreateTable
CREATE TABLE "clients"."ClientShare" (
    "id" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "resourceType" TEXT NOT NULL,
    "resourceId" TEXT NOT NULL,
    "title" TEXT,
    "notes" TEXT,
    "sharedBy" TEXT NOT NULL,
    "sharedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ClientShare_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ClientShare_clientId_resourceType_resourceId_key" ON "clients"."ClientShare"("clientId", "resourceType", "resourceId");

-- AddForeignKey
ALTER TABLE "clients"."ClientShare" ADD CONSTRAINT "ClientShare_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "clients"."Client"("id") ON DELETE CASCADE ON UPDATE CASCADE;
