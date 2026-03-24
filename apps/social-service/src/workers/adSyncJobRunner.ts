import { prisma } from "../lib/db";

/**
 * Best-effort sync hook after a campaign goes live on a platform.
 * Extends platformData until per-adapter metrics APIs are wired.
 */
export async function runAdSyncJob(campaignId: string): Promise<void> {
  const campaign = await prisma.adCampaign.findUnique({
    where: { id: campaignId },
  });
  if (!campaign?.platformCampaignId) return;

  const prev = (campaign.platformData && typeof campaign.platformData === "object"
    ? (campaign.platformData as Record<string, unknown>)
    : {}) ?? {};

  await prisma.adCampaign.update({
    where: { id: campaignId },
    data: {
      platformData: {
        ...prev,
        lastSyncedAt: new Date().toISOString(),
        syncNote: "Campaign registered on platform; detailed metrics sync pending adapter support",
      } as object,
    },
  });
}
