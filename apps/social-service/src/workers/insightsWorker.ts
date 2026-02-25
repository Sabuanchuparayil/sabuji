import { Worker } from "bullmq";
import { connectionOptions } from "../lib/queue";
import { prisma } from "../lib/db";
import { decrypt } from "../lib/encryption";
import { getAdapter } from "../platforms";
import type { ConnectionForAdapter } from "../platforms/types";
import { internalFetch } from "../lib/internal-fetch";

import { getServiceUrl } from "../lib/env";

function getClientsServiceUrl(): string {
  return getServiceUrl("CLIENTS_SERVICE_URL", "http://localhost:4003");
}

export function startInsightsWorker() {
  const worker = new Worker<{ connectionId: string; clientId: string }>(
    "insights",
    async (job) => {
      const { connectionId, clientId } = job.data;
      const conn = await prisma.platformConnection.findUnique({
        where: { id: connectionId },
      });
      if (!conn || !conn.isActive) return;
      const adapter = getAdapter(conn.platform);
      if (!adapter) return;
      const connectionForAdapter: ConnectionForAdapter = {
        id: conn.id,
        clientId: conn.clientId,
        agencyId: conn.agencyId,
        platform: conn.platform,
        accountName: conn.accountName,
        accountHandle: conn.accountHandle,
        platformUserId: conn.platformUserId,
        accessToken: decrypt(conn.accessToken),
        refreshToken: conn.refreshToken ? decrypt(conn.refreshToken) : null,
        tokenExpiresAt: conn.tokenExpiresAt,
        metadata: (conn.metadata as Record<string, unknown>) ?? undefined,
      };
      const until = new Date();
      const since = new Date(until.getTime() - 7 * 24 * 60 * 60 * 1000);
      const insights = await adapter.getAccountInsights(connectionForAdapter, { since, until });
      const engagements = insights.engagement ?? insights.reach ?? 0;
      await internalFetch(`${getClientsServiceUrl()}/internal/metrics`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientId,
          platform: conn.platform,
          date: until.toISOString(),
          impressions: insights.impressions ?? 0,
          clicks: insights.websiteClicks ?? 0,
          engagements,
          conversions: 0,
          spend: 0,
          revenue: null,
        }),
      });
    },
    { connection: connectionOptions.connection, concurrency: 3 }
  );
  worker.on("failed", (j, err) => console.error("Insights job failed:", j?.id, err?.message));
  return worker;
}
