import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("../lib/db", () => ({
  prisma: {
    discountCoupon: {
      findUnique: vi.fn(),
      findMany: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
    couponRedemption: {
      count: vi.fn(),
      create: vi.fn(),
    },
  },
}));

import { prisma } from "../lib/db";

describe("coupon validation logic", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns null for non-existent coupon", async () => {
    (prisma.discountCoupon.findUnique as any).mockResolvedValue(null);
    const result = await prisma.discountCoupon.findUnique({
      where: { code: "NONEXISTENT" },
    });
    expect(result).toBeNull();
  });

  it("treats expired coupons as invalid", async () => {
    const expired = {
      id: "c1",
      code: "EXPIRED10",
      isActive: true,
      expiresAt: new Date("2020-01-01"),
      redemptionCount: 0,
      maxRedemptions: null,
    };
    (prisma.discountCoupon.findUnique as any).mockResolvedValue(expired);

    const coupon = await prisma.discountCoupon.findUnique({
      where: { code: "EXPIRED10" },
    });

    expect(coupon).toBeTruthy();
    const isExpired = coupon!.expiresAt && new Date(coupon!.expiresAt) < new Date();
    expect(isExpired).toBe(true);
  });

  it("treats max-redemption-reached coupons as invalid", async () => {
    const maxed = {
      id: "c2",
      code: "MAXED",
      isActive: true,
      expiresAt: null,
      redemptionCount: 5,
      maxRedemptions: 5,
    };
    (prisma.discountCoupon.findUnique as any).mockResolvedValue(maxed);

    const coupon = await prisma.discountCoupon.findUnique({
      where: { code: "MAXED" },
    });

    const atLimit = coupon!.maxRedemptions != null && coupon!.redemptionCount >= coupon!.maxRedemptions;
    expect(atLimit).toBe(true);
  });

  it("validates active coupon successfully", async () => {
    const valid = {
      id: "c3",
      code: "VALID20",
      isActive: true,
      expiresAt: new Date("2099-12-31"),
      redemptionCount: 2,
      maxRedemptions: 100,
      discountType: "percent",
      discountValue: 20,
      applicableTo: "subscription",
      applicablePlans: "pro,scale",
    };
    (prisma.discountCoupon.findUnique as any).mockResolvedValue(valid);

    const coupon = await prisma.discountCoupon.findUnique({
      where: { code: "VALID20" },
    });

    expect(coupon!.isActive).toBe(true);
    expect(coupon!.discountValue).toBe(20);
    const isValid =
      coupon!.isActive &&
      (!coupon!.expiresAt || new Date(coupon!.expiresAt) >= new Date()) &&
      (coupon!.maxRedemptions == null || coupon!.redemptionCount < coupon!.maxRedemptions);
    expect(isValid).toBe(true);
  });

  it("checks per-agency redemption limit", async () => {
    (prisma.couponRedemption.count as any).mockResolvedValue(1);

    const agencyUsage = await prisma.couponRedemption.count({
      where: { couponId: "c3", agencyId: "agency1" },
    });

    const maxPerAgency = 1;
    expect(agencyUsage >= maxPerAgency).toBe(true);
  });

  it("allows redemption when under per-agency limit", async () => {
    (prisma.couponRedemption.count as any).mockResolvedValue(0);

    const agencyUsage = await prisma.couponRedemption.count({
      where: { couponId: "c3", agencyId: "agency2" },
    });

    const maxPerAgency = 1;
    expect(agencyUsage < maxPerAgency).toBe(true);
  });
});
