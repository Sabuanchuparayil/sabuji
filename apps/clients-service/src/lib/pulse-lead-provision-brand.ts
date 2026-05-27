import type { PulseLead } from "../generated/clients-client/client";
import { svcLog } from "@sabuji/shared";
import { prisma } from "./db";
import { internalFetch } from "./internal-fetch";
import { canRunPulseCheck } from "./pulse-prerequisites";
import { handleFromUrl, platformFromUrl } from "./website-social-from-url";

export type PulseLeadBrandProvisionResult = {
  clientId: string;
  businessName: string;
} | null;

/** Create the first brand/client from a registered pulse chat lead (idempotent per agency). */
export async function provisionBrandFromPulseLead(opts: {
  lead: PulseLead;
  agencyId: string;
  userId: string;
}): Promise<PulseLeadBrandProvisionResult> {
  const { lead, agencyId, userId } = opts;
  if (!lead.businessName?.trim() || !lead.industry?.trim()) return null;

  const existingCount = await prisma.client.count({
    where: { agencyId, lifecycleStatus: { not: "archived" } },
  });
  if (existingCount > 0) return null;

  const client = await prisma.client.create({
    data: {
      agencyId,
      createdById: userId,
      businessName: lead.businessName.trim(),
      industry: lead.industry.trim(),
      businessDescription: "",
      targetAudience: "",
      primaryGoal: "brand_awareness",
      targetMetrics: {},
      budget: {},
      websiteUrl: lead.websiteUrl?.trim() || null,
      contactEmail: lead.email.trim().toLowerCase(),
      contactName: lead.name.trim(),
      businessLocation: lead.country?.trim() || undefined,
      onboardingStatus: "kyc",
      lifecycleStatus: "active",
    },
  });

  await prisma.clientStakeholder
    .create({
      data: {
        clientId: client.id,
        userId,
        role: "CLIENT_ADMIN",
        invitedBy: "pulse_lead_signup",
        inviteAcceptedAt: new Date(),
      },
    })
    .catch(() => {});

  const socialUrl = lead.socialUrl?.trim();
  if (socialUrl) {
    const platform = platformFromUrl(socialUrl);
    if (platform) {
      await prisma.clientSocialHandle
        .create({
          data: {
            clientId: client.id,
            platform,
            handle: handleFromUrl(socialUrl),
            profileUrl: socialUrl,
          },
        })
        .catch(() => {});
    }
  }

  const withHandles = await prisma.client.findUnique({
    where: { id: client.id },
    include: {
      socialHandles: true,
      connectedPlatforms: { select: { accountHandle: true } },
    },
  });
  if (withHandles && canRunPulseCheck(withHandles).ok) {
    setImmediate(async () => {
      try {
        const pulseUrl = `http://127.0.0.1:${process.env.PORT ?? 4003}/internal/trigger-pulse`;
        await internalFetch(pulseUrl, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ clientId: client.id }),
        });
      } catch (e) {
        svcLog.warn("[pulse-lead-provision-brand] auto pulse trigger failed", {
          clientId: client.id,
          err: e instanceof Error ? e.message : e,
        });
      }
    });
  }

  void import("./send-action-email")
    .then(({ sendActionEmail, fetchUserById, getAppBase, buildAppLink }) =>
      fetchUserById(userId).then((creator) => {
        if (!creator?.email) return;
        return getAppBase().then((appBase) =>
          sendActionEmail({
            slug: "brand_created",
            to: creator.email!,
            variables: {
              name: creator.name || lead.name.trim() || "there",
              brandName: client.businessName,
              industry: client.industry,
              dashboardUrl: buildAppLink(appBase, `/dashboard/${client.id}`),
            },
          })
        );
      })
    )
    .catch(() => {});

  return { clientId: client.id, businessName: client.businessName };
}
