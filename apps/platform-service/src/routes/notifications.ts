import { Router } from "express";
import { requireAuth } from "../middleware/tenant";
import { prisma } from "../lib/db";

const router = Router();
router.use(requireAuth);

/** GET /notifications - list notifications for current user */
router.get("/", async (req: any, res) => {
  const userId = req.user?.sub;
  if (!userId) return res.status(401).json({ error: "Unauthorized" });
  const limit = Math.min(Number(req.query.limit) || 50, 100);
  const offset = Math.max(0, Number(req.query.offset) || 0);
  const unreadOnly = req.query.unread === "true";
  const where: { userId: string; readAt?: null } = { userId };
  if (unreadOnly) where.readAt = null;
  const list = await prisma.notification.findMany({
    where,
    orderBy: { createdAt: "desc" },
    take: limit,
    skip: offset,
  });
  return res.json(list);
});

/** GET /notifications/unread-count */
router.get("/unread-count", async (req: any, res) => {
  const userId = req.user?.sub;
  if (!userId) return res.status(401).json({ error: "Unauthorized" });
  const count = await prisma.notification.count({
    where: { userId, readAt: null },
  });
  return res.json({ count });
});

/** PATCH /notifications/read-all - mark all as read (must be before :id) */
router.patch("/read-all", async (req: any, res) => {
  const userId = req.user?.sub;
  if (!userId) return res.status(401).json({ error: "Unauthorized" });
  await prisma.notification.updateMany({
    where: { userId, readAt: null },
    data: { readAt: new Date() },
  });
  return res.json({ ok: true });
});

/** PATCH /notifications/:id/read - mark as read */
router.patch("/:id/read", async (req: any, res) => {
  const userId = req.user?.sub;
  if (!userId) return res.status(401).json({ error: "Unauthorized" });
  const { id } = req.params;
  const n = await prisma.notification.findFirst({ where: { id, userId } });
  if (!n) return res.status(404).json({ error: "Notification not found" });
  await prisma.notification.update({
    where: { id },
    data: { readAt: new Date() },
  });
  return res.json({ ok: true });
});

/** GET /notifications/stream - SSE real-time notification stream */
router.get("/stream", async (req: any, res) => {
  const userId = req.user?.sub;
  if (!userId) return res.status(401).json({ error: "Unauthorized" });

  res.writeHead(200, {
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-cache, no-transform",
    "Connection": "keep-alive",
    "X-Accel-Buffering": "no",
  });
  res.write(":ok\n\n");

  let lastCount = -1;

  const poll = async () => {
    try {
      const count = await prisma.notification.count({
        where: { userId, readAt: null },
      });
      if (count !== lastCount) {
        lastCount = count;
        res.write(`event: unread\ndata: ${JSON.stringify({ count })}\n\n`);
      }
    } catch {
      /* db error — skip this tick */
    }
  };

  void poll();
  const interval = setInterval(poll, 10_000);

  const heartbeat = setInterval(() => {
    res.write(":heartbeat\n\n");
  }, 30_000);

  req.on("close", () => {
    clearInterval(interval);
    clearInterval(heartbeat);
  });
});

export { router as notificationsRoutes };
