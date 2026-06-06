import { Router } from "express";
import { parsePaginationParams } from "@sabuji/shared";
import { prisma } from "../lib/db";
import { canAccessClient, canEditAsAgency } from "../lib/access";

const router = Router({ mergeParams: true });

/** GET /clients/:clientId/milestones — list milestones for this client's strategy */
router.get("/", async (req: any, res) => {
  const { clientId } = req.params;
  const allowed = await canAccessClient(req.user, clientId);
  if (!allowed) return res.status(404).json({ error: "Client not found" });

  const strategy = await prisma.marketingStrategy.findUnique({
    where: { clientId },
    select: { id: true },
  });
  if (!strategy) return res.status(404).json({ error: "No strategy found — generate a strategy first" });

  const { skip, limit } = parsePaginationParams(req.query as { page?: string; limit?: string }, {
    limit: 50,
    maxLimit: 200,
  });

  const milestones = await prisma.milestone.findMany({
    where: { strategyId: strategy.id },
    orderBy: { targetDate: "asc" },
    skip,
    take: limit,
  });

  const now = new Date();
  const completed = milestones.filter((m) => m.status === "completed").length;
  const total = milestones.length;
  const overdue = milestones.filter(
    (m) => m.status !== "completed" && m.targetDate < now
  ).length;

  return res.json({
    milestones,
    summary: {
      total,
      completed,
      overdue,
      completionRate: total > 0 ? Math.round((completed / total) * 100) : 0,
    },
  });
});

/** POST /clients/:clientId/milestones — create a milestone */
router.post("/", async (req: any, res) => {
  if (!canEditAsAgency(req.user))
    return res.status(403).json({ error: "Only agency editors can create milestones" });

  const { clientId } = req.params;
  const allowed = await canAccessClient(req.user, clientId);
  if (!allowed) return res.status(404).json({ error: "Client not found" });

  const strategy = await prisma.marketingStrategy.findUnique({
    where: { clientId },
    select: { id: true },
  });
  if (!strategy) return res.status(404).json({ error: "No strategy found" });

  const { title, description, targetDate, category, kpiTarget } = req.body ?? {};
  if (!title || !targetDate) {
    return res.status(400).json({ error: "title and targetDate are required" });
  }

  const milestone = await prisma.milestone.create({
    data: {
      strategyId: strategy.id,
      title: String(title).slice(0, 500),
      description: description ? String(description).slice(0, 2000) : null,
      targetDate: new Date(targetDate),
      category: category || "general",
      kpiTarget: kpiTarget && typeof kpiTarget === "object" ? kpiTarget : undefined,
    },
  });

  return res.status(201).json(milestone);
});

/** POST /clients/:clientId/milestones/auto-generate — create milestones from strategy keyMilestones */
router.post("/auto-generate", async (req: any, res) => {
  if (!canEditAsAgency(req.user))
    return res.status(403).json({ error: "Only agency editors can generate milestones" });

  const { clientId } = req.params;
  const allowed = await canAccessClient(req.user, clientId);
  if (!allowed) return res.status(404).json({ error: "Client not found" });

  const strategy = await prisma.marketingStrategy.findUnique({
    where: { clientId },
    include: { milestones: { select: { id: true } } },
  });
  if (!strategy) return res.status(404).json({ error: "No strategy found" });

  if (strategy.milestones.length > 0) {
    return res.status(409).json({
      error: "Milestones already exist. Delete existing ones first or add individually.",
      existingCount: strategy.milestones.length,
    });
  }

  const horizonDays = strategy.horizonDays || 90;
  const startDate = strategy.startedAt ?? strategy.createdAt;
  const milestoneTexts = strategy.keyMilestones;
  if (!milestoneTexts.length) {
    return res.status(400).json({ error: "Strategy has no keyMilestones to generate from" });
  }

  const interval = Math.floor(horizonDays / milestoneTexts.length);
  const created = [];
  for (let i = 0; i < milestoneTexts.length; i++) {
    const targetDate = new Date(startDate);
    targetDate.setDate(targetDate.getDate() + interval * (i + 1));

    const milestone = await prisma.milestone.create({
      data: {
        strategyId: strategy.id,
        title: String(milestoneTexts[i]).slice(0, 500),
        targetDate,
        category: inferCategory(milestoneTexts[i]),
      },
    });
    created.push(milestone);
  }

  return res.status(201).json({ milestones: created, count: created.length });
});

/** PATCH /clients/:clientId/milestones/:milestoneId — update milestone status/KPI */
router.patch("/:milestoneId", async (req: any, res) => {
  if (!canEditAsAgency(req.user))
    return res.status(403).json({ error: "Only agency editors can update milestones" });

  const { clientId, milestoneId } = req.params;
  const allowed = await canAccessClient(req.user, clientId);
  if (!allowed) return res.status(404).json({ error: "Client not found" });

  const { status, kpiActual, completedAt } = req.body ?? {};
  const data: Record<string, unknown> = {};

  if (status) data.status = String(status).slice(0, 32);
  if (status === "completed") data.completedAt = completedAt ? new Date(completedAt) : new Date();
  if (kpiActual && typeof kpiActual === "object") data.kpiActual = kpiActual;

  const updated = await prisma.milestone.update({
    where: { id: milestoneId },
    data: data as any,
  });
  return res.json(updated);
});

/** DELETE /clients/:clientId/milestones/:milestoneId */
router.delete("/:milestoneId", async (req: any, res) => {
  if (!canEditAsAgency(req.user))
    return res.status(403).json({ error: "Only agency editors can delete milestones" });

  const { clientId, milestoneId } = req.params;
  const allowed = await canAccessClient(req.user, clientId);
  if (!allowed) return res.status(404).json({ error: "Client not found" });

  await prisma.milestone.delete({ where: { id: milestoneId } });
  return res.json({ success: true });
});

function inferCategory(text: string): string {
  const lower = text.toLowerCase();
  if (lower.includes("content") || lower.includes("post") || lower.includes("publish"))
    return "content";
  if (lower.includes("engage") || lower.includes("comment") || lower.includes("interact"))
    return "engagement";
  if (lower.includes("follow") || lower.includes("grow") || lower.includes("reach") || lower.includes("audience"))
    return "growth";
  if (lower.includes("brand") || lower.includes("voice") || lower.includes("identity"))
    return "brand";
  if (lower.includes("campaign") || lower.includes("launch") || lower.includes("ad"))
    return "campaign";
  return "general";
}

export { router as milestonesRoutes };
