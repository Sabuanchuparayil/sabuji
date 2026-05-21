import { Router } from "express";
import { requireAuth, requireAgencyOrPortal, requireWriteAccess, requirePermission } from "../middleware/tenant";
import { prisma } from "../lib/db";
import { addPublishJob } from "../lib/queue";
import { verifyClientAccess } from "../lib/verify-client-access";

const router = Router();
router.use(requireAuth);
router.use(requireAgencyOrPortal);

/** POST /publish — queue content for publishing (editors only). Set needsApproval: true to require client approval before publish. */
router.post("/", requireWriteAccess, requirePermission("content.publish"), async (req, res) => {
  const body = req.body ?? {};
  const { contentItemId, connectionId, scheduledFor, needsApproval } = body as { contentItemId: string; connectionId: string; scheduledFor?: string; needsApproval?: boolean };
  if (!contentItemId || !connectionId) return res.status(400).json({ error: "contentItemId and connectionId required" });
  const conn = await prisma.platformConnection.findUnique({ where: { id: connectionId } });
  if (!conn) return res.status(404).json({ error: "Connection not found" });
  const allowed = await verifyClientAccess(req.user!, conn.clientId);
  if (!allowed) return res.status(403).json({ error: "Forbidden" });
  if (!conn.isActive) return res.status(400).json({ error: "Connection is inactive" });

  const { internalFetch: iFetch } = await import("../lib/internal-fetch");
  const { getServiceUrl: getSvcUrl } = await import("../lib/env");
  const contentCheck = await iFetch(
    `${getSvcUrl("CLIENTS_SERVICE_URL", "http://localhost:4003")}/internal/content/${encodeURIComponent(contentItemId)}`
  );
  if (!contentCheck.ok) return res.status(404).json({ error: "Content item not found" });
  const contentData = await contentCheck.json();
  if (contentData.clientId !== conn.clientId) {
    return res.status(403).json({ error: "Content does not belong to the same brand as the connection" });
  }

  const clientsUrlPersist = getSvcUrl("CLIENTS_SERVICE_URL", "http://localhost:4003");
  await iFetch(`${clientsUrlPersist}/internal/content/${encodeURIComponent(contentItemId)}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ clientId: conn.clientId, preferredSocialConnectionId: connectionId }),
  }).catch(() => {});

  const status = needsApproval ? "awaiting_approval" : "queued";
  const job = await prisma.publishJob.create({
    data: {
      clientId: conn.clientId,
      connectionId,
      contentItemId,
      platform: conn.platform,
      status,
      scheduledFor: scheduledFor ? new Date(scheduledFor) : null,
    },
  });
  if (needsApproval) {
    const userId = req.user!.sub ?? req.user!.id;
    if (!userId) {
      return res.status(401).json({ error: "User ID missing from session" });
    }
    const { internalFetch } = await import("../lib/internal-fetch");
    const { getServiceUrl } = await import("../lib/env");
    const clientsUrl = getServiceUrl("CLIENTS_SERVICE_URL", "http://localhost:4003");
    const apprRes = await internalFetch(`${clientsUrl}/internal/approvals/create`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        clientId: conn.clientId,
        contentId: contentItemId,
        type: "content_publish",
        requestedBy: userId,
      }),
    });
    if (!apprRes.ok) {
      const errBody = await apprRes.json().catch(() => ({}));
      await prisma.publishJob.update({
        where: { id: job.id },
        data: { status: "failed", error: `Approval request failed: ${(errBody as { error?: string }).error ?? apprRes.status}` },
      });
      return res.status(502).json({
        error: "Could not create approval request. Try again or contact support.",
        jobId: job.id,
        details: (errBody as { error?: string }).error,
      });
    }
    return res.status(201).json({ jobId: job.id, status: "awaiting_approval", scheduledFor: job.scheduledFor });
  }
  const delay = scheduledFor ? Math.max(0, new Date(scheduledFor).getTime() - Date.now()) : 0;
  const contentStatus = delay > 0 ? "scheduled" : "publishing";
  await iFetch(`${clientsUrlPersist}/internal/content/${encodeURIComponent(contentItemId)}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ clientId: conn.clientId, status: contentStatus, publishError: null }),
  }).catch(() => {});

  await addPublishJob(job.id, delay > 0 ? { delay } : undefined);
  res.status(201).json({
    jobId: job.id,
    status: "queued",
    scheduledFor: job.scheduledFor,
    contentStatus,
  });
});

/** GET /publish/:jobId — job status */
router.get("/:jobId", async (req, res) => {
  const jobId = req.params.jobId;
  const job = await prisma.publishJob.findUnique({
    where: { id: jobId },
    include: { connection: { select: { platform: true, accountName: true } } },
  });
  if (!job) return res.status(404).json({ error: "Job not found" });
  const allowed = await verifyClientAccess(req.user!, job.clientId);
  if (!allowed) return res.status(403).json({ error: "Forbidden" });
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

/** DELETE /publish/:jobId — cancel scheduled job (editors only) */
router.delete("/:jobId", requireWriteAccess, async (req, res) => {
  const jobId = req.params.jobId;
  const job = await prisma.publishJob.findUnique({ where: { id: jobId } });
  if (!job) return res.status(404).json({ error: "Job not found" });
  const allowedCancel = await verifyClientAccess(req.user!, job.clientId);
  if (!allowedCancel) return res.status(403).json({ error: "Forbidden" });
  if (job.status !== "pending" && job.status !== "queued") return res.status(400).json({ error: "Job cannot be cancelled" });
  await prisma.publishJob.update({ where: { id: jobId }, data: { status: "cancelled" } });
  res.json({ ok: true });
});

/** GET /publish/client/:clientId — list jobs for client */
router.get("/client/:clientId", async (req, res) => {
  const clientId = req.params.clientId;
  const allowedList = await verifyClientAccess(req.user!, clientId);
  if (!allowedList) return res.status(403).json({ error: "Forbidden" });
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
