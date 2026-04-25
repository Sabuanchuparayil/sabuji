import { prisma } from "./db";
import { svcLog } from "@sabuji/shared";

export async function findConnectionByPageId(pageId: string): Promise<{ id: string; clientId: string; agencyId: string; platform: string } | null> {
  if (!pageId) return null;
  const rows = await prisma.platformConnection.findMany({
    where: {
      isActive: true,
      OR: [{ platform: "facebook" }, { platform: "instagram" }],
    },
    select: { id: true, clientId: true, agencyId: true, platform: true, metadata: true },
  });
  for (const r of rows) {
    const meta = r.metadata as Record<string, unknown> | null;
    const pid = meta?.pageId != null ? String(meta.pageId) : "";
    const igBiz = meta?.instagramBusinessAccountId != null ? String(meta.instagramBusinessAccountId) : "";
    if ((pid && pid === pageId) || (igBiz && igBiz === pageId)) {
      return { id: r.id, clientId: r.clientId, agencyId: r.agencyId, platform: r.platform };
    }
  }
  return null;
}

/** Upsert thread and append one message (inbound or outbound). */
export async function appendInboxMessage(params: {
  connectionId: string;
  clientId: string;
  platform: string;
  threadType: "comment" | "dm" | "mention";
  externalThreadId: string;
  publishJobId?: string | null;
  participantName?: string | null;
  participantId?: string | null;
  text: string | null;
  externalMessageId?: string | null;
  direction: "inbound" | "outbound";
  incrementUnread?: boolean;
}): Promise<{ threadId: string }> {
  const {
    connectionId,
    clientId,
    platform,
    threadType,
    externalThreadId,
    publishJobId,
    participantName,
    participantId,
    text,
    externalMessageId,
    direction,
    incrementUnread = direction === "inbound",
  } = params;

  const now = new Date();
  const thread = await prisma.inboxThread.upsert({
    where: {
      connectionId_externalThreadId: { connectionId, externalThreadId },
    },
    create: {
      connectionId,
      clientId,
      platform,
      externalThreadId,
      threadType,
      publishJobId: publishJobId ?? undefined,
      participantName: participantName ?? undefined,
      participantId: participantId ?? undefined,
      status: "open",
      lastMessageAt: now,
      unreadCount: incrementUnread ? 1 : 0,
    },
    update: {
      lastMessageAt: now,
      participantName: participantName ?? undefined,
      participantId: participantId ?? undefined,
      publishJobId: publishJobId ?? undefined,
      ...(incrementUnread ? { unreadCount: { increment: 1 } } : {}),
    },
  });

  await prisma.inboxMessage.create({
    data: {
      threadId: thread.id,
      direction,
      externalId: externalMessageId ?? undefined,
      text: text ?? undefined,
      senderName: participantName ?? undefined,
      senderId: participantId ?? undefined,
      sentAt: now,
    },
  });

  return { threadId: thread.id };
}

export async function createMentionInboxFromWebhook(params: {
  connectionId: string;
  clientId: string;
  platform: string;
  externalId: string;
  text: string;
  author: string;
}): Promise<void> {
  const { connectionId, clientId, platform, externalId, text, author } = params;
  const externalThreadId = `mention_${platform}_${externalId}`;
  try {
    await appendInboxMessage({
      connectionId,
      clientId,
      platform,
      threadType: "mention",
      externalThreadId,
      text,
      participantName: author,
      participantId: externalId,
      direction: "inbound",
      externalMessageId: externalId,
    });
  } catch (e) {
    svcLog.warn("[inbox-persist] mention thread failed:", e);
  }
}
