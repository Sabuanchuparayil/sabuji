import { Router } from "express";
import { requireAuth } from "../middleware/tenant";
import { requireInternalToken as requireInternalTokenMiddleware } from "../middleware/internal";
import { prisma } from "../lib/db";

const router = Router();

/** GET /coupons/validate/:code — public validation (no auth required).
 *  Returns uniform error shape to prevent coupon enumeration. */
router.get("/validate/:code", async (req, res) => {
  const code = req.params.code.trim().toUpperCase();
  const invalidResponse = { valid: false, error: "Invalid or expired coupon" };

  const coupon = await prisma.discountCoupon.findUnique({ where: { code } });
  if (!coupon) return res.status(404).json(invalidResponse);
  if (!coupon.isActive) return res.status(404).json(invalidResponse);
  if (coupon.expiresAt && coupon.expiresAt < new Date()) {
    return res.status(404).json(invalidResponse);
  }
  if (coupon.maxRedemptions != null && coupon.redemptionCount >= coupon.maxRedemptions) {
    return res.status(404).json(invalidResponse);
  }

  return res.json({
    valid: true,
    code: coupon.code,
    description: coupon.description,
    discountType: coupon.discountType,
    discountValue: coupon.discountValue,
    applicableTo: coupon.applicableTo,
    applicablePlans: coupon.applicablePlans,
    billingCycle: coupon.billingCycle,
  });
});

/** POST /coupons/validate — validate for a specific agency (auth required).
 *  Body: { code, agencyId? }. Checks per-agency limit. */
router.post("/validate", requireAuth, async (req: any, res) => {
  const { code: rawCode } = req.body ?? {};
  if (!rawCode || typeof rawCode !== "string") {
    return res.status(400).json({ valid: false, error: "code required" });
  }
  const code = rawCode.trim().toUpperCase();
  const agencyId = req.user.agencyId;

  const coupon = await prisma.discountCoupon.findUnique({ where: { code } });
  if (!coupon) return res.status(404).json({ valid: false, error: "Coupon not found" });
  if (!coupon.isActive) return res.status(410).json({ valid: false, error: "Coupon is no longer active" });
  if (coupon.expiresAt && coupon.expiresAt < new Date()) {
    return res.status(410).json({ valid: false, error: "Coupon has expired" });
  }
  if (coupon.maxRedemptions != null && coupon.redemptionCount >= coupon.maxRedemptions) {
    return res.status(410).json({ valid: false, error: "Coupon usage limit reached" });
  }

  if (agencyId && coupon.maxPerAgency != null) {
    const existing = await prisma.couponRedemption.count({
      where: { couponId: coupon.id, agencyId },
    });
    if (existing >= coupon.maxPerAgency) {
      return res.status(410).json({ valid: false, error: "You have already used this coupon" });
    }
  }

  return res.json({
    valid: true,
    code: coupon.code,
    description: coupon.description,
    discountType: coupon.discountType,
    discountValue: coupon.discountValue,
    applicableTo: coupon.applicableTo,
    applicablePlans: coupon.applicablePlans,
    billingCycle: coupon.billingCycle,
  });
});

/** POST /coupons/redeem — record a coupon redemption. Internal use only (called by BFF/webhook after Stripe checkout).
 *  Body: { code, agencyId, appliedTo? } */
router.post("/redeem", requireInternalTokenMiddleware, async (req, res) => {
  const { code: rawCode, agencyId, appliedTo } = req.body ?? {};
  if (!rawCode || !agencyId) {
    return res.status(400).json({ error: "code and agencyId required" });
  }
  const code = String(rawCode).trim().toUpperCase();
  const coupon = await prisma.discountCoupon.findUnique({ where: { code } });
  if (!coupon || !coupon.isActive) {
    return res.status(404).json({ error: "Invalid coupon" });
  }

  try {
    await prisma.couponRedemption.create({
      data: { couponId: coupon.id, agencyId, appliedTo: appliedTo ?? null },
    });
  } catch (e: any) {
    if (e?.code === "P2002") {
      return res.status(409).json({ error: "Already redeemed" });
    }
    throw e;
  }

  await prisma.discountCoupon.update({
    where: { id: coupon.id },
    data: { redemptionCount: { increment: 1 } },
  });

  if (coupon.discountType === "credits") {
    await prisma.agency.update({
      where: { id: agencyId },
      data: { credits: { increment: Math.floor(coupon.discountValue) } },
    });
  }

  return res.json({ ok: true, discountType: coupon.discountType, discountValue: coupon.discountValue });
});

// --- Admin routes (below require auth + isPlatformAdmin) ---

/** GET /coupons — list all coupons (admin only) */
router.get("/", requireAuth, async (req: any, res) => {
  if (!req.user.isPlatformAdmin) return res.status(403).json({ error: "Admin only" });
  const coupons = await prisma.discountCoupon.findMany({
    orderBy: { createdAt: "desc" },
    take: 200,
  });
  return res.json(coupons);
});

/** POST /coupons — create a new coupon (admin only) */
router.post("/", requireAuth, async (req: any, res) => {
  if (!req.user.isPlatformAdmin) return res.status(403).json({ error: "Admin only" });

  const {
    code: rawCode,
    description,
    discountType = "percent",
    discountValue,
    applicablePlans,
    applicableTo = "all",
    billingCycle = "all",
    maxRedemptions,
    maxPerAgency = 1,
    expiresAt,
  } = req.body ?? {};

  if (!rawCode || discountValue == null) {
    return res.status(400).json({ error: "code and discountValue required" });
  }

  const code = String(rawCode).trim().toUpperCase().replace(/[^A-Z0-9_-]/g, "");
  if (code.length < 3 || code.length > 30) {
    return res.status(400).json({ error: "Code must be 3–30 alphanumeric characters" });
  }

  const existing = await prisma.discountCoupon.findUnique({ where: { code } });
  if (existing) return res.status(409).json({ error: "Coupon code already exists" });

  const validCycles = ["all", "monthly", "annual"];
  const cycle = validCycles.includes(billingCycle) ? billingCycle : "all";

  const coupon = await prisma.discountCoupon.create({
    data: {
      code,
      description: description ?? null,
      discountType,
      discountValue: Number(discountValue),
      applicablePlans: applicablePlans ?? null,
      applicableTo,
      billingCycle: cycle,
      maxRedemptions: maxRedemptions != null ? Number(maxRedemptions) : null,
      maxPerAgency: maxPerAgency != null ? Number(maxPerAgency) : 1,
      expiresAt: expiresAt ? new Date(expiresAt) : null,
      createdBy: req.user.sub,
    },
  });

  return res.status(201).json(coupon);
});

/** PATCH /coupons/:id — update a coupon (admin only) */
router.patch("/:id", requireAuth, async (req: any, res) => {
  if (!req.user.isPlatformAdmin) return res.status(403).json({ error: "Admin only" });

  const { id } = req.params;
  const body = req.body ?? {};
  const data: Record<string, unknown> = {};
  if (body.description !== undefined) data.description = body.description;
  if (body.isActive !== undefined) data.isActive = !!body.isActive;
  if (body.maxRedemptions !== undefined) data.maxRedemptions = body.maxRedemptions != null ? Number(body.maxRedemptions) : null;
  if (body.maxPerAgency !== undefined) data.maxPerAgency = body.maxPerAgency != null ? Number(body.maxPerAgency) : null;
  if (body.expiresAt !== undefined) data.expiresAt = body.expiresAt ? new Date(body.expiresAt) : null;
  if (body.applicablePlans !== undefined) data.applicablePlans = body.applicablePlans;
  if (body.applicableTo !== undefined) data.applicableTo = body.applicableTo;
  if (body.billingCycle !== undefined) {
    const validCycles = ["all", "monthly", "annual"];
    data.billingCycle = validCycles.includes(body.billingCycle) ? body.billingCycle : "all";
  }

  const updated = await prisma.discountCoupon.update({ where: { id }, data: data as any });
  return res.json(updated);
});

/** DELETE /coupons/:id — deactivate a coupon (admin only) */
router.delete("/:id", requireAuth, async (req: any, res) => {
  if (!req.user.isPlatformAdmin) return res.status(403).json({ error: "Admin only" });
  await prisma.discountCoupon.update({ where: { id: req.params.id }, data: { isActive: false } });
  return res.json({ ok: true });
});

export { router as couponRoutes };
