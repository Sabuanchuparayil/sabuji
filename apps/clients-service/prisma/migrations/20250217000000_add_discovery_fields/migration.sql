-- AlterTable
ALTER TABLE "Client" ADD COLUMN "preferredPlatforms" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN "brandTone" TEXT,
ADD COLUMN "painPoints" TEXT[] DEFAULT ARRAY[]::TEXT[];
