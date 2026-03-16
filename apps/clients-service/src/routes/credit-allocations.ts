import { Router } from "express";
import { prisma } from "../lib/db";
import { canAccessClient, canEditAsAgency } from "../lib/access";
import { getCreditWeight } from "../lib/credit-weights";

const router = Router({ mergeParams: true });

function startOfMonth(resetDay: number = 1): Date {
  const now = new Date();
  const year = now.getUTCFullYear();
  const month = now.getUTCMonth();
  const currentDay = now.getUTCDate();

  if (currentDay >= resetDay) {
    return new Date(Date.UTC(year, month, resetDay));
  }
  // Before reset day — the billing period started last month
  return new Date(Date.UTC(year, month - 1, resetDay));
}

/** GET /:clientId/credit-allocation — get credit allocation for client */
router.get("/", async (req: any, res) => {
  const { clientId } = req.params;
  const allowed = await canAccessClient(req.user, clientId);
  if (!allowed) return res.status(404).json({ error: "Client not found" });

  const allocation = await prisma.clientCreditAllocation.findUnique({
    where: { clientId },
  });

  if (!allocation) {
    return res.json({
      clientId,
      monthlyBudget: null,
      spentThisMonth: 0,
      alertThreshold: null,
      resetDay: 1,
      remaining: null,
    });
  }

  const remaining = allocation.monthlyBudget != null
    ? Math.max(0, allocation.monthlyBudget - allocation.spentThisMonth)
    : null;

  return res.json({ ...allocation, remaining });
});

/** PUT /:clientId/credit-allocation — set/update credit allocation */
router.put("/", async (req: any, res) => {
  if (!canEditAsAgency(req.user)) {
    return res.status(403).json({ error: "Only agency editors can manage credit allocations" });
  }
  const { clientId } = req.params;
  const allowed = await canAccessClient(req.user, clientId);
  if (!allowed) return res.status(404).json({ error: "Client not found" });

  const { monthlyBudget, alertThreshold, resetDay } = req.body ?? {};

  const data: Record<string, unknown> = {};
  if (monthlyBudget !== undefined) {
    data.monthlyBudget = monthlyBudget != null ? Math.max(0, Math.floor(Number(monthlyBudget))) : null;
  }
  if (alertThreshold !== undefined) {
    data.alertThreshold = alertThreshold != null ? Math.max(0, Math.floor(Number(alertThreshold))) : null;
  }
  if (resetDay !== undefined) {
    data.resetDay = Math.min(28, Math.max(1, Math.floor(Number(resetDay) || 1)));
  }

  const allocation = await prisma.clientCreditAllocation.upsert({
    where: { clientId },
    create: { clientId, ...data } as any,
    update: data as any,
  });

  const remaining = allocation.monthlyBudget != null
    ? Math.max(0, allocation.monthlyBudget - allocation.spentThisMonth)
    : null;

  return res.json({ ...allocation, remaining });
});

/** GET /:clientId/credit-allocation/usage — current month's usage breakdown */
router.get("/usage", async (req: any, res) => {
  const { clientId } = req.params;
  const allowed = await canAccessClient(req.user, clientId);
  if (!allowed) return res.status(404).json({ error: "Client not found" });

  const allocation = await prisma.clientCreditAllocation.findUnique({
    where: { clientId },
  });
  const resetDay = allocation?.resetDay ?? 1;
  const periodStart = startOfMonth(resetDay);

  const [contentCount, strategyCount, variationCount] = await Promise.all([
    prisma.contentItem.count({
      where: { clientId, createdAt: { gte: periodStart } },
    }),
    prisma.marketingStrategy.count({
      where: { clientId, createdAt: { gte: periodStart } },
    }),
    prisma.contentVariation.count({
      where: { clientId, createdAt: { gte: periodStart } },
    }),
  ]);

  const breakdown = {
    content: { count: contentCount, credits: contentCount * getCreditWeight("content") },
    strategy: { count: strategyCount, credits: strategyCount * getCreditWeight("strategy") },
    swipe: { count: variationCount, credits: variationCount * getCreditWeight("swipe") },
  };

  const totalCredits = Object.values(breakdown).reduce((sum, b) => sum + b.credits, 0);

  return res.json({
    clientId,
    periodStart: periodStart.toISOString(),
    breakdown,
    totalCredits,
    monthlyBudget: allocation?.monthlyBudget ?? null,
    remaining: allocation?.monthlyBudget != null
      ? Math.max(0, allocation.monthlyBudget - totalCredits)
      : null,
  });
});

/** POST /:clientId/credit-allocation/check — check if client has budget remaining */
router.post("/check", async (req: any, res) => {
  const { clientId } = req.params;
  const allowed = await canAccessClient(req.user, clientId);
  if (!allowed) return res.status(404).json({ error: "Client not found" });

  const { action, count } = req.body ?? {};
  const weight = getCreditWeight(action ?? "content");
  const required = weight * (Math.max(1, Number(count) || 1));

  const allocation = await prisma.clientCreditAllocation.findUnique({
    where: { clientId },
  });

  if (!allocation || allocation.monthlyBudget == null) {
    return res.json({ allowed: true, reason: "No budget limit set" });
  }

  const remaining = Math.max(0, allocation.monthlyBudget - allocation.spentThisMonth);
  if (remaining < required) {
    return res.json({
      allowed: false,
      reason: `Budget exhausted: ${remaining} credits remaining, ${required} required`,
      remaining,
      required,
    });
  }

  return res.json({ allowed: true, remaining, required });
});

export { router as creditAllocationRoutes };
