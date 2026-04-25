import { Router } from "express";
import { requireAuth, requireAgencyOrPortal, requireWriteAccess } from "../middleware/tenant";
import { prisma } from "../lib/db";
import { verifyClientAccess } from "../lib/verify-client-access";
import { connectionForAdapter } from "../lib/adapter-connection";
import { getAdapter } from "../platforms";
import { appendInboxMessage } from "../lib/inbox-persist";
import { svcLog } from "@sabuji/shared";

const router = Router();
router.use(requireAuth);
router.use(requireAgencyOrPortal);

function parseCommentIdFromThread(thread: { threadType: string; externalThreadId: string }): string | null {
  if (thread.threadType !== "comment") return null;
  if (thread.externalThreadId.startsWith("fb_comment_")) return thread.externalThreadId.slice("fb_comment_".length);
  if (thread.externalThreadId.startsWith("ig_comment_")) return thread.externalThreadId.slice("ig_comment_".length);
  return null;
}

/** GET /inbox/unread-count — sum unread for agency (optional clientId filter) */
router.get("/unread-count", async (req: any, res) => {
  const agencyId = req.user?.agencyId ?? null;
  const isPlatformAdmin = !!req.user?.isPlatformAdmin;
  const clientId = typeof req.query.clientId === "string" ? req.query.clientId : undefined;

  // Stakeholder portal: no agencyId — scope by clientId only (same as platform admin).
  if (!agencyId && !isPlatformAdmin) {
    const stakeholders = req.user?.stakeholderClients;
    if (stakeholders?.length) {
      if (!clientId) {
        return res.json({ count: 0 });
      }
      const allowed = await verifyClientAccess(req.user!, clientId);
      if (!allowed) return res.status(403).json({ error: "Forbidden" });
      const stakeAgg = await prisma.inboxThread.aggregate({
        where: { clientId },
        _sum: { unreadCount: true },
      });
      return res.json({ count: stakeAgg._sum.unreadCount ?? 0 });
    }
    return res.status(403).json({ error: "Forbidden" });
  }

  if (clientId) {
    const allowed = await verifyClientAccess(req.user!, clientId);
    if (!allowed) return res.status(403).json({ error: "Forbidden" });
  }

  // Platform admins without an agency cannot scope by connection.agencyId; without clientId we must not
  // run an unfiltered aggregate (Prisma may ignore undefined and match all rows).
  if (!agencyId && isPlatformAdmin) {
    if (!clientId) {
      return res.json({ count: 0 });
    }
    const agg = await prisma.inboxThread.aggregate({
      where: { clientId },
      _sum: { unreadCount: true },
    });
    return res.json({ count: agg._sum.unreadCount ?? 0 });
  }

  const where: { clientId?: string; connection: { agencyId: string } } = {
    connection: { agencyId: agencyId as string },
  };
  if (clientId) where.clientId = clientId;

  const agg = await prisma.inboxThread.aggregate({
    where,
    _sum: { unreadCount: true },
  });

  return res.json({ count: agg._sum.unreadCount ?? 0 });
});

/** GET /inbox — list threads */
router.get("/", async (req: any, res) => {
  const clientId = typeof req.query.clientId === "string" ? req.query.clientId : "";
  if (!clientId) return res.status(400).json({ error: "clientId required" });
  const allowed = await verifyClientAccess(req.user!, clientId);
  if (!allowed) return res.status(403).json({ error: "Forbidden" });

  const status = typeof req.query.status === "string" ? req.query.status : undefined;
  const threadType = typeof req.query.type === "string" ? req.query.type : undefined;
  const page = Math.max(1, parseInt(String(req.query.page), 10) || 1);
  const limit = Math.min(50, Math.max(1, parseInt(String(req.query.limit), 10) || 20));

  const where: Record<string, unknown> = { clientId };
  if (status) where.status = status;
  if (threadType) where.threadType = threadType;
  if (!req.user?.isPlatformAdmin && req.user?.agencyId) {
    where.connection = { agencyId: req.user.agencyId };
  }

  const [threads, total] = await Promise.all([
    prisma.inboxThread.findMany({
      where: where as any,
      orderBy: { lastMessageAt: "desc" },
      skip: (page - 1) * limit,
      take: limit,
      include: {
        messages: { orderBy: { sentAt: "desc" }, take: 1 },
        connection: { select: { id: true, platform: true, accountName: true, accountHandle: true } },
      },
    }),
    prisma.inboxThread.count({ where: where as any }),
  ]);

  return res.json({ threads, page, limit, total });
});

/** GET /inbox/:threadId/messages */
router.get("/:threadId/messages", async (req: any, res) => {
  const { threadId } = req.params;
  const thread = await prisma.inboxThread.findUnique({
    where: { id: threadId },
    include: { connection: { select: { agencyId: true, clientId: true } } },
  });
  if (!thread) return res.status(404).json({ error: "Not found" });
  if (thread.connection.agencyId !== req.user?.agencyId && !req.user?.isPlatformAdmin) {
    return res.status(403).json({ error: "Forbidden" });
  }
  const allowed = await verifyClientAccess(req.user!, thread.clientId);
  if (!allowed) return res.status(403).json({ error: "Forbidden" });

  await prisma.inboxThread.update({
    where: { id: threadId },
    data: { unreadCount: 0 },
  });

  const messages = await prisma.inboxMessage.findMany({
    where: { threadId },
    orderBy: { sentAt: "asc" },
  });
  return res.json({ thread, messages });
});

/** POST /inbox/:threadId/reply */
router.post("/:threadId/reply", requireWriteAccess, async (req: any, res) => {
  const { threadId } = req.params;
  const text = typeof req.body?.text === "string" ? req.body.text.trim() : "";
  if (!text) return res.status(400).json({ error: "text required" });

  const thread = await prisma.inboxThread.findUnique({
    where: { id: threadId },
    include: { connection: true },
  });
  if (!thread) return res.status(404).json({ error: "Not found" });
  if (thread.connection.agencyId !== req.user?.agencyId && !req.user?.isPlatformAdmin) {
    return res.status(403).json({ error: "Forbidden" });
  }
  const allowed = await verifyClientAccess(req.user!, thread.clientId);
  if (!allowed) return res.status(403).json({ error: "Forbidden" });

  if (thread.threadType === "mention") {
    return res.status(400).json({ error: "Reply not supported for mention threads in this version" });
  }

  const adapter = getAdapter(thread.connection.platform);
  const conn = connectionForAdapter(thread.connection);
  let remoteId = "local";

  try {
    if (thread.threadType === "dm" && thread.participantId && adapter?.sendDirectMessage) {
      const out = await adapter.sendDirectMessage(conn, thread.participantId, text);
      remoteId = out.id;
    } else if (thread.threadType === "comment" && adapter?.replyToComment) {
      const commentId = parseCommentIdFromThread(thread);
      if (!commentId) return res.status(400).json({ error: "Cannot resolve comment id for this thread" });
      const out = await adapter.replyToComment(conn, commentId, text);
      remoteId = out.id;
    } else {
      return res.status(400).json({ error: "Reply not supported for this thread type" });
    }
  } catch (e) {
    svcLog.error("[inbox] reply failed", e);
    return res.status(502).json({ error: e instanceof Error ? e.message : "Platform reply failed" });
  }

  await appendInboxMessage({
    connectionId: thread.connectionId,
    clientId: thread.clientId,
    platform: thread.platform,
    threadType: thread.threadType as "comment" | "dm" | "mention",
    externalThreadId: thread.externalThreadId,
    publishJobId: thread.publishJobId,
    text,
    direction: "outbound",
    externalMessageId: remoteId,
    incrementUnread: false,
  });

  await prisma.inboxThread.update({
    where: { id: threadId },
    data: { status: "replied", unreadCount: 0 },
  });

  return res.json({ ok: true, remoteId });
});

/** PATCH /inbox/:threadId */
router.patch("/:threadId", requireWriteAccess, async (req: any, res) => {
  const { threadId } = req.params;
  const status = typeof req.body?.status === "string" ? req.body.status : "";
  if (!["open", "replied", "archived"].includes(status)) {
    return res.status(400).json({ error: "status must be open | replied | archived" });
  }

  const thread = await prisma.inboxThread.findUnique({
    where: { id: threadId },
    include: { connection: { select: { agencyId: true } } },
  });
  if (!thread) return res.status(404).json({ error: "Not found" });
  if (thread.connection.agencyId !== req.user?.agencyId && !req.user?.isPlatformAdmin) {
    return res.status(403).json({ error: "Forbidden" });
  }
  const allowed = await verifyClientAccess(req.user!, thread.clientId);
  if (!allowed) return res.status(403).json({ error: "Forbidden" });

  const updated = await prisma.inboxThread.update({
    where: { id: threadId },
    data: { status },
  });
  return res.json(updated);
});

export { router as inboxRoutes };
