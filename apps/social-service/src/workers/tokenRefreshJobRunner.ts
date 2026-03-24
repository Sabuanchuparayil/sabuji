import { prisma } from "../lib/db";
import { decrypt, encrypt } from "../lib/encryption";
import { getAdapter } from "../platforms";

const EXPIRY_BUFFER_MS = 24 * 60 * 60 * 1000;

export async function runTokenRefreshJob(connectionId: string): Promise<void> {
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
  if (expiresAt > 0 && expiresAt > now + EXPIRY_BUFFER_MS) return;
  const tokens = await adapter.refreshAccessToken(decrypt(tokenToRefresh));
  await prisma.platformConnection.update({
    where: { id: connectionId },
    data: {
      accessToken: encrypt(tokens.accessToken),
      refreshToken: tokens.refreshToken ? encrypt(tokens.refreshToken) : conn.refreshToken,
      tokenExpiresAt: tokens.tokenExpiresAt ?? null,
    },
  });
}
