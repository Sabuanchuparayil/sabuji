-- CreateTable
CREATE TABLE "platform"."DiscountCoupon" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "description" TEXT,
    "discountType" TEXT NOT NULL DEFAULT 'percent',
    "discountValue" DOUBLE PRECISION NOT NULL,
    "applicablePlans" TEXT,
    "applicableTo" TEXT NOT NULL DEFAULT 'all',
    "maxRedemptions" INTEGER,
    "redemptionCount" INTEGER NOT NULL DEFAULT 0,
    "maxPerAgency" INTEGER DEFAULT 1,
    "expiresAt" TIMESTAMP(3),
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "stripeCouponId" TEXT,
    "createdBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DiscountCoupon_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "platform"."CouponRedemption" (
    "id" TEXT NOT NULL,
    "couponId" TEXT NOT NULL,
    "agencyId" TEXT NOT NULL,
    "appliedTo" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CouponRedemption_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "DiscountCoupon_code_key" ON "platform"."DiscountCoupon"("code");

-- CreateIndex
CREATE INDEX "DiscountCoupon_code_idx" ON "platform"."DiscountCoupon"("code");

-- CreateIndex
CREATE INDEX "CouponRedemption_agencyId_idx" ON "platform"."CouponRedemption"("agencyId");

-- CreateIndex
CREATE UNIQUE INDEX "CouponRedemption_couponId_agencyId_key" ON "platform"."CouponRedemption"("couponId", "agencyId");

-- CreateTable (idempotent — skip if already exists)
CREATE TABLE IF NOT EXISTS "platform"."ProcessedWebhookEvent" (
    "id" TEXT NOT NULL,
    "eventType" TEXT NOT NULL,
    "processedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ProcessedWebhookEvent_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ProcessedWebhookEvent_processedAt_idx" ON "platform"."ProcessedWebhookEvent"("processedAt");

-- AddForeignKey
ALTER TABLE "platform"."CouponRedemption" ADD CONSTRAINT "CouponRedemption_couponId_fkey" FOREIGN KEY ("couponId") REFERENCES "platform"."DiscountCoupon"("id") ON DELETE CASCADE ON UPDATE CASCADE;
