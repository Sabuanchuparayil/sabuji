import { prisma } from "../lib/db";
import { decrypt } from "../lib/encryption";
import { getAdapter } from "../platforms";
import type { ConnectionForAdapter, PostInsights } from "../platforms/types";
import { internalFetch } from "../lib/internal-fetch";
import { getServiceUrl } from "../lib/env";

function getClientsServiceUrl(): string {
  return getServiceUrl("CLIENTS_SERVICE_URL", "http://localhost:4003");
}

export async function runInsightsJob(connectionId: string, clientId: string): Promise<void> {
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
  const since = new Date(until.getTime() - 30 * 24 * 60 * 60 * 1000);
  const insights = await adapter.getAccountInsights(connectionForAdapter, { since, until });
  const engagements = insights.engagement ?? insights.reach ?? 0;

  let topPosts: Array<{
    platformPostId: string;
    impressions?: number;
    reach?: number;
    engagement?: number;
    likes?: number;
    comments?: number;
    contentItemId?: string;
  }> = [];
  let demographics: Record<string, unknown> | undefined;

  try {
    if (adapter.getBatchPostInsights) {
      const jobs = await prisma.publishJob.findMany({
        where: {
          connectionId: conn.id,
          platform: conn.platform,
          platformPostId: { not: null },
          publishedAt: { gte: since },
        },
        orderBy: { publishedAt: "desc" },
        take: 15,
        select: { platformPostId: true, contentItemId: true },
      });
      const ids = jobs.map((j) => j.platformPostId).filter((x): x is string => !!x);
      if (ids.length) {
        const batch: PostInsights[] = await adapter.getBatchPostInsights(connectionForAdapter, ids);
        topPosts = batch
          .map((p) => {
            const job = jobs.find((j) => j.platformPostId === p.platformPostId);
            return {
              platformPostId: p.platformPostId,
              impressions: p.impressions,
              reach: p.reach,
              engagement: p.engagement,
              likes: p.likes,
              comments: p.comments,
              contentItemId: job?.contentItemId,
            };
          })
          .sort((a, b) => (b.engagement ?? b.impressions ?? 0) - (a.engagement ?? a.impressions ?? 0))
          .slice(0, 10);
      }
    }
  } catch (e) {
    console.warn("[insightsJob] post insights non-fatal:", e);
  }

  try {
    if (adapter.getAudienceDemographics) {
      const demo = await adapter.getAudienceDemographics(connectionForAdapter);
      demographics = {
        ageGender: demo.ageGenderPercent,
        topCities: demo.topCities,
        fetchedAt: demo.fetchedAt.toISOString(),
      };
    }
  } catch (e) {
    console.warn("[insightsJob] demographics non-fatal:", e);
  }

  const breakdown = {
    windowDays: 30,
    topPosts,
    demographics,
    account: {
      followers: insights.followers,
      impressions: insights.impressions,
      reach: insights.reach,
    },
  };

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
      breakdown,
    }),
  });
}
