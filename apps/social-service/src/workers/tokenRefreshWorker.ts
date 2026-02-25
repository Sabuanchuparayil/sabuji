/**
 * Proactively refresh OAuth tokens before they expire.
 * Processes token-refresh queue; each job refreshes one connection.
 */
import { Worker } from "bullmq";
import { connectionOptions } from "../lib/queue";
import { prisma } from "../lib/db";
import { decrypt, encrypt } from "../lib/encryption";
import { getAdapter } from "../platforms";

const EXPIRY_BUFFER_MS = 24 * 60 * 60 * 1000; // 24 hours before expiry

export function startTokenRefreshWorker() {
  const worker = new Worker<{ connectionId: string }>(
    "token-refresh",
    async (job) => {
      const { connectionId } = job.data;
      const conn = await prisma.platformConnection.findUnique({
        where: { id: connectionId },
      });
      if (!conn || !conn.isActive) return;
      const adapter = getAdapter(conn.platform);
      if (!adapter || typeof (adapter as { refreshAccessToken?: unknown }).refreshAccessToken !== "function") return;
      const tokenToRefresh = conn.refreshToken ?? (conn.platform === "meta" || conn.platform === "facebook" || conn.platform === "instagram" ? conn.accessToken : null);
      if (!tokenToRefresh) return;
      const expiresAt = conn.tokenExpiresAt?.getTime() ?? 0;
      const now = Date.now();
      if (expiresAt > 0 && expiresAt > now + EXPIRY_BUFFER_MS) return; // Not yet due
      const tokens = await adapter.refreshAccessToken(decrypt(tokenToRefresh));
      await prisma.platformConnection.update({
        where: { id: connectionId },
        data: {
          accessToken: encrypt(tokens.accessToken),
          refreshToken: tokens.refreshToken ? encrypt(tokens.refreshToken) : conn.refreshToken,
          tokenExpiresAt: tokens.tokenExpiresAt ?? null,
        },
      });
    },
    { connection: connectionOptions.connection, concurrency: 2 }
  );
  worker.on("failed", (j, err) => console.error("Token refresh job failed:", j?.id, err?.message));
  return worker;
}
