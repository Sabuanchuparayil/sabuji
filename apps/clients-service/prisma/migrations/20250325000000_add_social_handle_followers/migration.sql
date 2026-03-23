-- AlterTable
ALTER TABLE "clients"."ClientSocialHandle" ADD COLUMN "followers" INTEGER;
ALTER TABLE "clients"."ClientSocialHandle" ADD COLUMN "followersUpdatedAt" TIMESTAMP(3);
