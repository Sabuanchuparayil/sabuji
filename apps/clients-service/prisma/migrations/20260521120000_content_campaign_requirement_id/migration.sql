-- AlterTable
ALTER TABLE "clients"."ContentItem" ADD COLUMN "campaignRequirementId" TEXT;

-- CreateIndex
CREATE INDEX "ContentItem_campaignRequirementId_idx" ON "clients"."ContentItem"("campaignRequirementId");

-- AddForeignKey
ALTER TABLE "clients"."ContentItem" ADD CONSTRAINT "ContentItem_campaignRequirementId_fkey" FOREIGN KEY ("campaignRequirementId") REFERENCES "clients"."CampaignRequirement"("id") ON DELETE SET NULL ON UPDATE CASCADE;
