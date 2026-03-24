import { prisma } from "../lib/db";
import { connectionForAdapter } from "../lib/adapter-connection";
import { getAdapter } from "../platforms";

/**
 * Sync remote ad campaign status/metrics into platformData (Meta when adapter supports it).
 */
export async function runAdSyncJob(campaignId: string): Promise<void> {
  const campaign = await prisma.adCampaign.findUnique({
    where: { id: campaignId },
    include: { connection: true },
  });
  if (!campaign?.platformCampaignId) return;

  const prev = (campaign.platformData && typeof campaign.platformData === "object"
    ? (campaign.platformData as Record<string, unknown>)
    : {}) ?? {};

  const adapter = getAdapter(campaign.platform);
  let remotePatch: Record<string, unknown> | null = null;
  if (adapter?.syncAdCampaignSnapshot) {
    try {
      const conn = connectionForAdapter(campaign.connection);
      remotePatch = await adapter.syncAdCampaignSnapshot(conn, campaign.platformCampaignId);
    } catch (e) {
      console.warn("[ad-sync] snapshot failed:", campaignId, e instanceof Error ? e.message : e);
    }
  }

  const fallback: Record<string, unknown> = {
    lastSyncedAt: new Date().toISOString(),
    syncNote:
      "No snapshot adapter for this network; connect Meta/Facebook for live campaign metrics, or configure a supported ads platform.",
  };

  await prisma.adCampaign.update({
    where: { id: campaignId },
    data: {
      platformData: {
        ...prev,
        ...(remotePatch ?? fallback),
      } as object,
    },
  });
}
