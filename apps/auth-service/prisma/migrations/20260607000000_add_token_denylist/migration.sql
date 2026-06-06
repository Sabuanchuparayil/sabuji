-- CreateTable
CREATE TABLE "auth"."TokenDenylist" (
    "jti" TEXT NOT NULL,
    "userId" TEXT,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "reason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TokenDenylist_pkey" PRIMARY KEY ("jti")
);

-- CreateIndex
CREATE INDEX "TokenDenylist_expiresAt_idx" ON "auth"."TokenDenylist"("expiresAt");
