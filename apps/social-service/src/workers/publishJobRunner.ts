import { prisma } from "../lib/db";
import { decrypt } from "../lib/encryption";
import { notifyPublishFailed } from "../lib/notify";
import { getAdapter } from "../platforms";
import type { ConnectionForAdapter, PublishPayload } from "../platforms/types";
import { getServiceUrl } from "../lib/env";
import { internalFetch } from "../lib/internal-fetch";

function getClientsServiceUrl(): string {
  return getServiceUrl("CLIENTS_SERVICE_URL", "http://localhost:4003");
}

const TOKEN_REFRESH_BUFFER_MS = 5 * 60 * 1000;

async function ensureValidToken(conn: {
  id: string;
  accessToken: string;
  refreshToken: string | null;
  tokenExpiresAt: Date | null;
  platform: string;
}): Promise<{ accessToken: string; refreshToken: string | null; tokenExpiresAt: Date | null }> {
  const adapter = getAdapter(conn.platform);
  const hasRefresh = adapter && "refreshAccessToken" in adapter && typeof adapter.refreshAccessToken === "function";
  if (!hasRefresh || !conn.refreshToken) {
    return {
      accessToken: decrypt(conn.accessToken),
      refreshToken: conn.refreshToken ? decrypt(conn.refreshToken) : null,
      tokenExpiresAt: conn.tokenExpiresAt,
    };
  }
  const expiresAt = conn.tokenExpiresAt?.getTime() ?? 0;
  const now = Date.now();
  if (expiresAt > now + TOKEN_REFRESH_BUFFER_MS) {
    return {
      accessToken: decrypt(conn.accessToken),
      refreshToken: conn.refreshToken ? decrypt(conn.refreshToken) : null,
      tokenExpiresAt: conn.tokenExpiresAt,
    };
  }
  const tokens = await adapter.refreshAccessToken(decrypt(conn.refreshToken));
  const { encrypt } = await import("../lib/encryption");
  await prisma.platformConnection.update({
    where: { id: conn.id },
    data: {
      accessToken: encrypt(tokens.accessToken),
      refreshToken: tokens.refreshToken ? encrypt(tokens.refreshToken) : null,
      tokenExpiresAt: tokens.tokenExpiresAt ?? null,
    },
  });
  return {
    accessToken: tokens.accessToken,
    refreshToken: tokens.refreshToken ?? null,
    tokenExpiresAt: tokens.tokenExpiresAt ?? null,
  };
}

export async function runPublishJob(jobId: string): Promise<void> {
  const publishJob = await prisma.publishJob.findUnique({
    where: { id: jobId },
    include: { connection: true },
  });
  if (!publishJob) {
    throw new Error(`PublishJob not found: ${jobId}`);
  }
  if (publishJob.status === "cancelled") {
    return;
  }
  if (publishJob.status === "published") {
    return;
  }
  const lockResult = await prisma.publishJob.updateMany({
    where: { id: jobId, status: { notIn: ["published", "cancelled"] } },
    data: { status: "publishing" },
  });
  if (lockResult.count === 0) {
    return;
  }
  const conn = publishJob.connection;
  if (!conn || !conn.isActive) {
    await prisma.publishJob.update({
      where: { id: jobId },
      data: { status: "failed", error: "Connection not found or inactive" },
    });
    return;
  }
  let content: { id: string; clientId: string; caption: string; title?: string; imageUrl?: string | null; videoUrl?: string | null; hashtags?: string[]; platform: string };
  try {
    const contentRes = await internalFetch(`${getClientsServiceUrl()}/internal/content/${publishJob.contentItemId}`);
    if (!contentRes.ok) {
      throw new Error(`Failed to fetch content: ${contentRes.status}`);
    }
    content = await contentRes.json();
    if (content.clientId !== conn.clientId) {
      await prisma.publishJob.update({
        where: { id: jobId },
        data: { status: "failed", error: "Content belongs to a different brand than the connection" },
      });
      return;
    }
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Failed to fetch content";
    await prisma.publishJob.update({
      where: { id: jobId },
      data: { status: "failed", error: msg },
    });
    throw e;
  }
  const adapter = getAdapter(conn.platform);
  if (!adapter) {
    await prisma.publishJob.update({
      where: { id: jobId },
      data: { status: "failed", error: `Unsupported platform: ${conn.platform}` },
    });
    return;
  }
  const approvalRes = await internalFetch(
    `${getClientsServiceUrl()}/internal/approvals/check?contentId=${encodeURIComponent(publishJob.contentItemId)}&clientId=${encodeURIComponent(conn.clientId)}`
  );
  if (approvalRes.ok) {
    const approvalData = await approvalRes.json().catch(() => ({}));
    if (approvalData.approved === false) {
      await prisma.publishJob.update({
        where: { id: jobId },
        data: { status: "failed", error: "Content has not been approved for publishing" },
      });
      return;
    }
  }
  const tokens = await ensureValidToken(conn);
  const connectionForAdapter: ConnectionForAdapter = {
    id: conn.id,
    clientId: conn.clientId,
    agencyId: conn.agencyId,
    platform: conn.platform,
    accountName: conn.accountName,
    accountHandle: conn.accountHandle,
    platformUserId: conn.platformUserId,
    accessToken: tokens.accessToken,
    refreshToken: tokens.refreshToken,
    tokenExpiresAt: tokens.tokenExpiresAt,
    metadata: (conn.metadata as Record<string, unknown>) ?? undefined,
  };
  const payload: PublishPayload = {
    contentItemId: publishJob.contentItemId,
    caption: content.caption,
    title: content.title,
    imageUrl: content.imageUrl,
    videoUrl: content.videoUrl,
    hashtags: content.hashtags ?? [],
    platform: content.platform,
  };
  try {
    const result = await adapter.publishPost(connectionForAdapter, payload);
    await prisma.publishJob.update({
      where: { id: jobId },
      data: {
        status: "published",
        publishedAt: new Date(),
        platformPostId: result.platformPostId,
        platformPostUrl: result.platformPostUrl ?? null,
        error: null,
      },
    });
    await internalFetch(`${getClientsServiceUrl()}/internal/content/${publishJob.contentItemId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ clientId: conn.clientId, posted: true, postedAt: new Date().toISOString() }),
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    await prisma.publishJob.update({
      where: { id: jobId },
      data: { status: "failed", error: msg, retryCount: publishJob.retryCount + 1 },
    });
    await internalFetch(`${getClientsServiceUrl()}/internal/content/${publishJob.contentItemId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ clientId: conn.clientId, status: "failed", publishError: msg }),
    }).catch(() => {});
    throw e;
  }
}

export async function notifyPublishJobFailure(jobId: string, err: unknown): Promise<void> {
  const message = err instanceof Error ? err.message : String(err);
  const publishJob = await prisma.publishJob.findUnique({
    where: { id: jobId },
    include: { connection: true },
  });
  if (publishJob?.connection) {
    await notifyPublishFailed({
      clientId: publishJob.clientId,
      contentItemId: publishJob.contentItemId,
      connectionId: publishJob.connectionId,
      error: message,
    });
  }
}
