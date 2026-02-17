import { Router } from "express";
import { requireAuth, requireAgencyOrPortal } from "../middleware/tenant";
import { prisma } from "../lib/db";
import { addPublishJob } from "../lib/queue";

const router = Router();
router.use(requireAuth);
router.use(requireAgencyOrPortal);

function canAccessClient(user: { agencyId?: string | null; isPlatformAdmin?: boolean; stakeholderClients?: { clientId: string }[] }, clientId: string): boolean {
  if (user.isPlatformAdmin) return true;
  if (user.agencyId) return true;
  if (user.stakeholderClients?.some((s) => s.clientId === clientId)) return true;
  return false;
}

/** POST /publish — queue content for publishing */
router.post("/", async (req, res) => {
  const body = req.body ?? {};
  const { contentItemId, connectionId, scheduledFor } = body as { contentItemId: string; connectionId: string; scheduledFor?: string };
  if (!contentItemId || !connectionId) return res.status(400).json({ error: "contentItemId and connectionId required" });
  const conn = await prisma.platformConnection.findUnique({ where: { id: connectionId } });
  if (!conn) return res.status(404).json({ error: "Connection not found" });
  if (!canAccessClient(req.user!, conn.clientId)) return res.status(403).json({ error: "Forbidden" });
  if (!conn.isActive) return res.status(400).json({ error: "Connection is inactive" });
  const job = await prisma.publishJob.create({
    data: {
      clientId: conn.clientId,
      connectionId,
      contentItemId,
      platform: conn.platform,
      status: "queued",
      scheduledFor: scheduledFor ? new Date(scheduledFor) : null,
    },
  });
  const delay = scheduledFor ? Math.max(0, new Date(scheduledFor).getTime() - Date.now()) : 0;
  await addPublishJob(job.id, delay > 0 ? { delay } : undefined);
  res.status(201).json({ jobId: job.id, status: "queued", scheduledFor: job.scheduledFor });
});

/** GET /publish/:jobId — job status */
router.get("/:jobId", async (req, res) => {
  const jobId = req.params.jobId;
  const job = await prisma.publishJob.findUnique({
    where: { id: jobId },
    include: { connection: { select: { platform: true, accountName: true } } },
  });
  if (!job) return res.status(404).json({ error: "Job not found" });
  if (!canAccessClient(req.user!, job.clientId)) return res.status(403).json({ error: "Forbidden" });
  res.json({
    id: job.id,
    status: job.status,
    platform: job.platform,
    accountName: job.connection?.accountName,
    scheduledFor: job.scheduledFor,
    publishedAt: job.publishedAt,
    platformPostUrl: job.platformPostUrl,
    error: job.error,
  });
});

/** DELETE /publish/:jobId — cancel scheduled job */
router.delete("/:jobId", async (req, res) => {
  const jobId = req.params.jobId;
  const job = await prisma.publishJob.findUnique({ where: { id: jobId } });
  if (!job) return res.status(404).json({ error: "Job not found" });
  if (!canAccessClient(req.user!, job.clientId)) return res.status(403).json({ error: "Forbidden" });
  if (job.status !== "pending" && job.status !== "queued") return res.status(400).json({ error: "Job cannot be cancelled" });
  await prisma.publishJob.update({ where: { id: jobId }, data: { status: "cancelled" } });
  res.json({ ok: true });
});

/** GET /publish/client/:clientId — list jobs for client */
router.get("/client/:clientId", async (req, res) => {
  const clientId = req.params.clientId;
  if (!canAccessClient(req.user!, clientId)) return res.status(403).json({ error: "Forbidden" });
  const jobs = await prisma.publishJob.findMany({
    where: { clientId },
    orderBy: { createdAt: "desc" },
    take: 100,
    include: { connection: { select: { platform: true, accountName: true } } },
  });
  res.json(jobs.map((j) => ({
    id: j.id,
    contentItemId: j.contentItemId,
    platform: j.platform,
    accountName: j.connection?.accountName,
    status: j.status,
    scheduledFor: j.scheduledFor,
    publishedAt: j.publishedAt,
    platformPostUrl: j.platformPostUrl,
    error: j.error,
    createdAt: j.createdAt,
  })));
});

export { router as publishingRoutes };
