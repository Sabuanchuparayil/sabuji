import { prisma } from "./db";
import { svcLog } from "@sabuji/shared";

/** REF-003: Referral-only Launch pricing — always valid for referred signups. */
export const REFERRAL_COUPON_CODE = "REFERRAL19";

/**
 * Ensures the referral Launch coupon exists ($10 off Pro monthly for 3 billing cycles).
 * Unlike LAUNCH19, this coupon has no public expiry — used only via referral links.
 */
export async function ensureReferralCouponSeeded(): Promise<void> {
  const existing = await prisma.discountCoupon.findUnique({ where: { code: REFERRAL_COUPON_CODE } });
  if (existing) return;

  await prisma.discountCoupon.create({
    data: {
      code: REFERRAL_COUPON_CODE,
      description: "Referral offer: $19/mo for 3 months (Pro plan, exclusive to referral signups)",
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
  svcLog.info("[referral-coupon] Seeded REFERRAL19 coupon");
}
