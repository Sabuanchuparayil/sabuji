import { svcLog } from "@sabuji/shared";
import { prisma } from "./db";
import { decrypt } from "./encryption";
import { getServiceUrl } from "./env";
import { internalFetch } from "./internal-fetch";

type SyncRow = {
  platform: string;
  accountName: string;
  accountHandle: string;
  platformUserId: string;
  accessToken: string;
  refreshToken: string | null;
  expiresAt: string | null;
};

/** Mirror active social connections into clients-service for checklist, Pulse, and metrics. */
export async function syncClientPlatformConnections(clientId: string): Promise<void> {
  const clientsUrl = getServiceUrl("CLIENTS_SERVICE_URL", "http://localhost:4003").replace(/\/$/, "");
  if (!clientsUrl) return;

  const rows = await prisma.platformConnection.findMany({
    where: { clientId, isActive: true },
    select: {
      platform: true,
      accountName: true,
      accountHandle: true,
      platformUserId: true,
      accessToken: true,
      refreshToken: true,
      tokenExpiresAt: true,
    },
  });

  const connections: SyncRow[] = rows.map((r) => ({
    platform: r.platform.trim().toLowerCase(),
    accountName: r.accountName.trim(),
    accountHandle: r.accountHandle.trim(),
    platformUserId: r.platformUserId.trim(),
    accessToken: decrypt(r.accessToken),
    refreshToken: r.refreshToken ? decrypt(r.refreshToken) : null,
    expiresAt: r.tokenExpiresAt?.toISOString() ?? null,
  }));

  try {
    const res = await internalFetch(`${clientsUrl}/internal/clients/${encodeURIComponent(clientId)}/platform-connections/sync`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ connections }),
    });
    if (!res.ok) {
      const t = await res.text().catch(() => "");
      svcLog.warn("[sync-client-connections] clients-service sync failed:", res.status, t.slice(0, 200));
    }
  } catch (e) {
    svcLog.warn("[sync-client-connections] sync error:", e);
  }
}
