-- Add GDPR consent tracking to User and ConsentLog audit table

ALTER TABLE "auth"."User" ADD COLUMN "gdprConsentAt" TIMESTAMP(3);
ALTER TABLE "auth"."User" ADD COLUMN "termsAcceptedAt" TIMESTAMP(3);

CREATE TABLE "auth"."ConsentLog" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "ip" TEXT,
    "userAgent" TEXT,
    "metadata" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ConsentLog_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "ConsentLog_userId_createdAt_idx" ON "auth"."ConsentLog"("userId", "createdAt");

ALTER TABLE "auth"."ConsentLog" ADD CONSTRAINT "ConsentLog_userId_fkey" FOREIGN KEY ("userId") REFERENCES "auth"."User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
