import { Router } from "express";
import { prisma } from "../lib/db";
import { canAccessClient, canEditAsAgency } from "../lib/access";

const router = Router({ mergeParams: true });

const VALID_STATUSES = ["pending", "in_progress", "completed", "cancelled"] as const;
const VALID_PRIORITIES = ["low", "medium", "high", "urgent"] as const;
const VALID_CATEGORIES = ["content", "strategy", "creative", "campaign", "admin", "general"] as const;

/** GET /clients/:clientId/tasks — list tasks (filterable by status, assigneeId, category, priority) */
router.get("/", async (req: any, res) => {
  const { clientId } = req.params;
  const allowed = await canAccessClient(req.user, clientId);
  if (!allowed) return res.status(404).json({ error: "Client not found" });

  const where: Record<string, unknown> = { clientId };
  if (req.query.status && VALID_STATUSES.includes(req.query.status)) where.status = req.query.status;
  if (req.query.assigneeId) where.assigneeId = req.query.assigneeId;
  if (req.query.category && VALID_CATEGORIES.includes(req.query.category)) where.category = req.query.category;
  if (req.query.priority && VALID_PRIORITIES.includes(req.query.priority)) where.priority = req.query.priority;

  const tasks = await prisma.teamTask.findMany({
    where,
    orderBy: { createdAt: "desc" },
    take: 100,
  });
  return res.json(tasks);
});

/** POST /clients/:clientId/tasks — create task (agency editors only) */
router.post("/", async (req: any, res) => {
  if (!canEditAsAgency(req.user)) return res.status(403).json({ error: "Only agency editors can create tasks" });
  const { clientId } = req.params;
  const allowed = await canAccessClient(req.user, clientId);
  if (!allowed) return res.status(404).json({ error: "Client not found" });

  const { title, description, assigneeId, priority, category, contentId, dueDate } = req.body ?? {};
  if (!title) return res.status(400).json({ error: "Title is required" });
  if (dueDate && isNaN(new Date(dueDate).getTime())) return res.status(400).json({ error: "Invalid date" });

  const task = await prisma.teamTask.create({
    data: {
      clientId,
      title: String(title).slice(0, 500),
      description: description ? String(description).slice(0, 5000) : null,
      assigneeId: assigneeId || null,
      assignedBy: req.user.sub,
      status: "pending",
      priority: VALID_PRIORITIES.includes(priority) ? priority : "medium",
      category: VALID_CATEGORIES.includes(category) ? category : "general",
      contentId: contentId || null,
      dueDate: dueDate ? new Date(dueDate) : null,
    },
  });
  return res.status(201).json(task);
});

/** PATCH /clients/:clientId/tasks/:taskId — update task */
router.patch("/:taskId", async (req: any, res) => {
  if (!canEditAsAgency(req.user)) return res.status(403).json({ error: "Only agency editors can update tasks" });
  const { clientId, taskId } = req.params;
  const allowed = await canAccessClient(req.user, clientId);
  if (!allowed) return res.status(404).json({ error: "Client not found" });

  const body = req.body ?? {};
  if (body.dueDate && isNaN(new Date(body.dueDate).getTime())) return res.status(400).json({ error: "Invalid date" });

  const data: Record<string, unknown> = {};

  if (body.status !== undefined && VALID_STATUSES.includes(body.status)) data.status = body.status;
  if (body.assigneeId !== undefined) data.assigneeId = body.assigneeId || null;
  if (body.priority !== undefined && VALID_PRIORITIES.includes(body.priority)) data.priority = body.priority;
  if (body.dueDate !== undefined) data.dueDate = body.dueDate ? new Date(body.dueDate) : null;
  if (body.description !== undefined) data.description = body.description ? String(body.description).slice(0, 5000) : null;
  if (body.title !== undefined) data.title = String(body.title).slice(0, 500);

  const updated = await prisma.teamTask.updateMany({
    where: { id: taskId, clientId },
    data: data as any,
  });
  if (updated.count === 0) return res.status(404).json({ error: "Task not found" });

  const task = await prisma.teamTask.findUnique({ where: { id: taskId } });
  return res.json(task);
});

/** DELETE /clients/:clientId/tasks/:taskId — delete task (agency editors only) */
router.delete("/:taskId", async (req: any, res) => {
  if (!canEditAsAgency(req.user)) return res.status(403).json({ error: "Only agency editors can delete tasks" });
  const { clientId, taskId } = req.params;
  const allowed = await canAccessClient(req.user, clientId);
  if (!allowed) return res.status(404).json({ error: "Client not found" });

  const deleted = await prisma.teamTask.deleteMany({ where: { id: taskId, clientId } });
  if (deleted.count === 0) return res.status(404).json({ error: "Task not found" });
  return res.json({ success: true });
});

/** POST /clients/:clientId/tasks/:taskId/complete — mark task as completed */
router.post("/:taskId/complete", async (req: any, res) => {
  if (!canEditAsAgency(req.user)) return res.status(403).json({ error: "Only agency editors can complete tasks" });
  const { clientId, taskId } = req.params;
  const allowed = await canAccessClient(req.user, clientId);
  if (!allowed) return res.status(404).json({ error: "Client not found" });

  const updated = await prisma.teamTask.updateMany({
    where: { id: taskId, clientId },
    data: { status: "completed", completedAt: new Date() },
  });
  if (updated.count === 0) return res.status(404).json({ error: "Task not found" });

  const task = await prisma.teamTask.findUnique({ where: { id: taskId } });
  return res.json(task);
});

export { router as taskRoutes };
