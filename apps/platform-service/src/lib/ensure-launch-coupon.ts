import { prisma } from "./db";
import { svcLog } from "@sabuji/shared";

const LAUNCH_COUPON_CODE = "LAUNCH19";

/**
 * Ensures the Launch offer coupon exists ($10 off Pro monthly for 3 billing cycles → ~$19/mo).
 */
export async function ensureLaunchCouponSeeded(): Promise<void> {
  const existing = await prisma.discountCoupon.findUnique({ where: { code: LAUNCH_COUPON_CODE } });
  if (existing) return;

  await prisma.discountCoupon.create({
    data: {
      code: LAUNCH_COUPON_CODE,
      description: "Launch offer: $19/mo for 3 months (Pro plan, $10 off monthly)",
      discountType: "fixed_amount",
      discountValue: 1000,
      applicablePlans: "pro",
      applicableTo: "subscription",
      billingCycle: "monthly",
      maxRedemptions: null,
      maxPerAgency: 1,
      isActive: true,
    },
  });
  svcLog.info("[launch-coupon] Seeded LAUNCH19 coupon");
}
