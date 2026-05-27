import { Router } from "express";
import crypto from "crypto";
import { requireAuth } from "../middleware/tenant";
import { prisma } from "../lib/db";
import { publicAppOrigin } from "@sabuji/shared";

const router = Router();
router.use(requireAuth);

/** GET /referrals/code — get or generate the agency's referral code */
router.get("/code", async (req: any, res) => {
  const { agencyId } = req.user;
  if (!agencyId) return res.status(403).json({ error: "Agency context required" });

  const agency = await prisma.agency.findUnique({
    where: { id: agencyId },
    select: { id: true, slug: true, commissionPercent: true, commissionModel: true, partnerType: true },
  });
  if (!agency) return res.status(404).json({ error: "Agency not found" });

  const baseUrl = publicAppOrigin();
  return res.json({
    referralCode: agency.slug,
    referralUrl: `${baseUrl}/ref/${agency.slug}`,
    commissionPercent: agency.commissionPercent ?? 0,
    commissionModel: agency.commissionModel ?? "per_client",
    partnerType: agency.partnerType,
  });
});

/** GET /referrals/summary — agency's referral performance summary */
router.get("/summary", async (req: any, res) => {
  const { agencyId } = req.user;
  if (!agencyId) return res.status(403).json({ error: "Agency context required" });

  const [total, converted, paid, pendingCommission, paidCommission] = await Promise.all([
    prisma.referral.count({ where: { referrerAgencyId: agencyId } }),
    prisma.referral.count({ where: { referrerAgencyId: agencyId, status: "converted" } }),
    prisma.referral.count({ where: { referrerAgencyId: agencyId, status: "paid" } }),
    prisma.referral.aggregate({
      where: { referrerAgencyId: agencyId, status: "converted", commissionAmount: { not: null } },
      _sum: { commissionAmount: true },
    }),
    prisma.referral.aggregate({
      where: { referrerAgencyId: agencyId, status: "paid", commissionAmount: { not: null } },
      _sum: { commissionAmount: true },
    }),
  ]);

  return res.json({
    totalReferrals: total,
    converted,
    paid,
    pending: total - converted - paid,
    pendingCommission: pendingCommission._sum.commissionAmount ?? 0,
    paidCommission: paidCommission._sum.commissionAmount ?? 0,
    conversionRate: total > 0 ? Math.round((converted / total) * 100) : 0,
  });
});

/** GET /referrals — list all referrals for the agency */
router.get("/", async (req: any, res) => {
  const { agencyId } = req.user;
  if (!agencyId) return res.status(403).json({ error: "Agency context required" });

  const status = typeof req.query.status === "string" ? req.query.status : undefined;
  const where: Record<string, unknown> = { referrerAgencyId: agencyId };
  if (status) where.status = status;

  const rows = await prisma.referral.findMany({
    where: where as any,
    orderBy: { createdAt: "desc" },
    take: Math.min(Number(req.query.limit) || 50, 100),
    skip: Math.max(Number(req.query.offset) || 0, 0),
    include: {
      referredAgency: { select: { name: true, slug: true } },
    },
  });

  const referrals = rows.map((r: any) => ({
    id: r.id,
    referredAgencyName: r.referredAgency?.name ?? null,
    status: r.status === "converted" ? "completed" : r.status,
    reward: r.commissionAmount ?? 0,
    createdAt: r.createdAt,
    completedAt: r.convertedAt ?? r.paidAt ?? null,
    referralCode: r.referralCode,
    source: r.source,
  }));

  return res.json({ referrals, count: referrals.length });
});

/** POST /referrals/track — track a new referral (internal/admin use) */
router.post("/track", async (req: any, res) => {
  if (!req.user.isPlatformAdmin) return res.status(403).json({ error: "Admin only" });

  const { referrerAgencyId, referredAgencyId, referredClientId, referralCode, source, commissionAmount } = req.body ?? {};
  if (!referrerAgencyId || !referralCode) {
    return res.status(400).json({ error: "referrerAgencyId and referralCode are required" });
  }

  const referral = await prisma.referral.create({
    data: {
      referrerAgencyId,
      referredAgencyId: referredAgencyId ?? null,
      referredClientId: referredClientId ?? null,
      referralCode: String(referralCode),
      source: source ?? "manual",
      commissionAmount: commissionAmount ? Number(commissionAmount) : null,
    },
  });

  return res.status(201).json(referral);
});

/** PATCH /referrals/:referralId — update referral status (admin) */
router.patch("/:referralId", async (req: any, res) => {
  if (!req.user.isPlatformAdmin) return res.status(403).json({ error: "Admin only" });

  const { status, commissionAmount, paidAt } = req.body ?? {};
  const data: Record<string, unknown> = {};
  if (status) data.status = status;
  if (status === "converted") data.convertedAt = new Date();
  if (status === "paid") data.paidAt = paidAt ? new Date(paidAt) : new Date();
  if (commissionAmount !== undefined) data.commissionAmount = Number(commissionAmount);

  const updated = await prisma.referral.update({
    where: { id: req.params.referralId },
    data: data as any,
  });
  return res.json(updated);
});

export { router as referralRoutes };
