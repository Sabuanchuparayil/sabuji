import { prisma } from "../lib/db";
import { decrypt } from "../lib/encryption";
import { notifyPublishFailed } from "../lib/notify";
import {
  classifyPublishError,
  formatTaggedPublishError,
} from "../lib/publish-error-classifier";
import {
  shouldDeferTransientClientsContentFailure,
  type PublishQueueAttemptContext,
} from "../lib/publish-queue-attempt-context";
import { getAdapter } from "../platforms";
import type { ConnectionForAdapter, PublishPayload } from "../platforms/types";
import { getServiceUrl } from "../lib/env";
import { internalFetch } from "../lib/internal-fetch";
import { svcLog } from "@sabuji/shared";

function getClientsServiceUrl(): string {
  return getServiceUrl("CLIENTS_SERVICE_URL", "http://localhost:4003");
}

const TOKEN_REFRESH_BUFFER_MS = 5 * 60 * 1000;

function tagged(msg: string): string {
  return formatTaggedPublishError(classifyPublishError(msg), msg);
}

/** When true, approvals/check failures block publish (compliance‑leaning ops). Default: lax (avoid blocking autos on infra blips). */
function publishApprovalCheckStrict(): boolean {
  const v = process.env.PUBLISH_APPROVAL_CHECK_STRICT?.trim().toLowerCase();
  return v === "1" || v === "true" || v === "yes";
}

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

export type RunPublishJobOptions = PublishQueueAttemptContext;

export async function runPublishJob(jobId: string, options?: RunPublishJobOptions): Promise<void> {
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
    const err = tagged("Connection not found or inactive");
    await prisma.publishJob.update({
      where: { id: jobId },
      data: { status: "failed", error: err },
    });
    return;
  }
  const tenantClientId = conn.clientId;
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
        data: { status: "failed", error: tagged("Content belongs to a different brand than the connection") },
      });
      return;
    }
  } catch (e) {
    const raw = e instanceof Error ? e.message : "Failed to fetch content";
    const code = classifyPublishError(raw);
    const msg = formatTaggedPublishError(code, raw);
    const defer = shouldDeferTransientClientsContentFailure(code, options);
    await prisma.publishJob.update({
      where: { id: jobId },
      data: { status: defer ? "queued" : "failed", error: msg },
    });
    if (!defer) {
      await internalFetch(`${getClientsServiceUrl()}/internal/content/${publishJob.contentItemId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientId: tenantClientId,
          status: "failed",
          publishError: msg,
        }),
      }).catch(() => {});
    }
    throw e;
  }
  const adapter = getAdapter(conn.platform);
  if (!adapter) {
    await prisma.publishJob.update({
      where: { id: jobId },
      data: { status: "failed", error: tagged(`Unsupported platform: ${conn.platform}`) },
    });
    return;
  }
  let approvalRes = await internalFetch(
    `${getClientsServiceUrl()}/internal/approvals/check?contentId=${encodeURIComponent(publishJob.contentItemId)}&clientId=${encodeURIComponent(conn.clientId)}`
  );
  if (!approvalRes.ok && approvalRes.status >= 500) {
    await new Promise((r) => setTimeout(r, 500));
    approvalRes = await internalFetch(
      `${getClientsServiceUrl()}/internal/approvals/check?contentId=${encodeURIComponent(publishJob.contentItemId)}&clientId=${encodeURIComponent(conn.clientId)}`
    );
  }
  if (!approvalRes.ok) {
    if (publishApprovalCheckStrict()) {
      const err =
        `[TRANSIENT] Could not verify publish approval (${approvalRes.status}). ` +
        "Set PUBLISH_APPROVAL_CHECK_STRICT=0 for fail-open behaviour during incidents.";
      svcLog.warn("[publish-job] approvals/check failed (strict mode)", {
        status: approvalRes.status,
        contentItemId: publishJob.contentItemId,
      });
      await prisma.publishJob.update({
        where: { id: jobId },
        data: { status: "failed", error: err },
      });
      await internalFetch(`${getClientsServiceUrl()}/internal/content/${publishJob.contentItemId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ clientId: conn.clientId, status: "failed", publishError: err }),
      }).catch(() => {});
      return;
    }
    svcLog.warn("[publish-job] approvals/check HTTP failure; skipping gate", {
      status: approvalRes.status,
      contentItemId: publishJob.contentItemId,
    });
  } else {
    const approvalData = (await approvalRes.json().catch(() => ({}))) as { approved?: boolean };
    if (approvalData.approved === false) {
      await prisma.publishJob.update({
        where: { id: jobId },
        data: {
          status: "failed",
          error: formatTaggedPublishError(
            "BAD_REQUEST",
            "Content has not been approved for publishing",
          ),
        },
      });
      return;
    }
  }
  let tokens: {
    accessToken: string;
    refreshToken: string | null;
    tokenExpiresAt: Date | null;
  };
  try {
    tokens = await ensureValidToken(conn);
  } catch (e) {
    const raw = e instanceof Error ? e.message : String(e);
    const code = classifyPublishError(raw);
    const msg = formatTaggedPublishError(code, raw);
    const defer = shouldDeferTransientClientsContentFailure(code, options);
    svcLog.warn("[publish-job] token refresh failed", {
      connectionId: conn.id,
      platform: conn.platform,
      contentItemId: publishJob.contentItemId,
      message: raw,
      deferRetry: defer,
    });
    await prisma.publishJob.update({
      where: { id: jobId },
      data: {
        status: defer ? "queued" : "failed",
        error: msg,
        retryCount: publishJob.retryCount + 1,
      },
    });
    if (!defer) {
      await internalFetch(`${getClientsServiceUrl()}/internal/content/${publishJob.contentItemId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ clientId: tenantClientId, status: "failed", publishError: msg }),
      }).catch(() => {});
    }
    throw e;
  }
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
  // Guard: external publishers (Facebook /photos, Instagram media containers,
  // LinkedIn upload-by-url, etc.) require a publicly-fetchable HTTP(S) URL.
  // They cannot dereference inline `data:` URIs. AI-generated images created
  // before the storage-public fix may still be stored as data URIs — fail
  // fast with a clear message instead of letting the platform return a
  // confusing error.
  if (content.imageUrl?.startsWith("data:") || content.videoUrl?.startsWith("data:")) {
    const msg = formatTaggedPublishError(
      "BAD_REQUEST",
      "The attached media is stored as an inline data URI and cannot be fetched by the social platform. " +
        "Regenerate the image/video (newly generated media is stored on public storage) or upload a fresh file.",
    );
    await prisma.publishJob.update({
      where: { id: jobId },
      data: { status: "failed", error: msg },
    });
    await internalFetch(`${getClientsServiceUrl()}/internal/content/${publishJob.contentItemId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ clientId: tenantClientId, status: "failed", publishError: msg }),
    }).catch(() => {});
    return;
  }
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
    if (result.warnings?.length) {
      svcLog.warn("[publish-job]", publishJob.contentItemId, jobId, result.warnings.join(" | "));
    }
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
    const raw = e instanceof Error ? e.message : String(e);
    const code = classifyPublishError(raw);
    const msg = formatTaggedPublishError(code, raw);
    const defer = shouldDeferTransientClientsContentFailure(code, options);
    if (code === "RATE_LIMIT" || code === "TRANSIENT") {
      svcLog.warn("[publish-job] publish failed (retryable)", {
        code,
        connectionId: conn.id,
        platform: conn.platform,
        contentItemId: publishJob.contentItemId,
        deferRetry: defer,
        rawError: raw,
      });
    } else if (code === "AUTH") {
      svcLog.warn("[publish-job] publish failed (auth)", {
        connectionId: conn.id,
        platform: conn.platform,
        contentItemId: publishJob.contentItemId,
        rawError: raw,
      });
    } else {
      svcLog.warn("[publish-job] publish failed", {
        code,
        connectionId: conn.id,
        platform: conn.platform,
        contentItemId: publishJob.contentItemId,
        rawError: raw,
      });
    }
    await prisma.publishJob.update({
      where: { id: jobId },
      data: {
        status: defer ? "queued" : "failed",
        error: msg,
        retryCount: publishJob.retryCount + 1,
      },
    });
    if (!defer) {
      await internalFetch(`${getClientsServiceUrl()}/internal/content/${publishJob.contentItemId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ clientId: tenantClientId, status: "failed", publishError: msg }),
      }).catch(() => {});
    }
    throw e;
  }
}

export async function notifyPublishJobFailure(jobId: string, err: unknown): Promise<void> {
  const publishJob = await prisma.publishJob.findUnique({
    where: { id: jobId },
    include: { connection: true },
  });
  const fallback = err instanceof Error ? err.message : String(err);
  const message =
    typeof publishJob?.error === "string" && publishJob.error.trim().length > 0
      ? publishJob.error.trim()
      : fallback;
  if (publishJob?.connection) {
    await notifyPublishFailed({
      clientId: publishJob.clientId,
      contentItemId: publishJob.contentItemId,
      connectionId: publishJob.connectionId,
      error: message,
    });
  }
}
