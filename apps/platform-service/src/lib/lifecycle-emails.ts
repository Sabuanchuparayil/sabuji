import { prisma } from "./db";
import { svcLog } from "@sabuji/shared";
import { getServiceUrl } from "./env";
import { internalFetch } from "./internal-fetch";
import { revertExpiredReferralTierBoosts } from "./referral-rewards";
import { planLookupKeys } from "./plan-key";

/** Retired offer codes; agencies that redeemed them still get the Day 60/80 reminders. */
const LAUNCH_COUPONS = new Set(["LAUNCH19", "REFERRAL19"]);

type StandardPrice = { planName: string; newPrice: string };

/** Standard monthly price the agency moves to once the Launch discount ends. */
async function standardPriceFor(plan: string | null): Promise<StandardPrice | null> {
  const row = await prisma.planLimit.findFirst({
    where: { plan: { in: planLookupKeys(plan) } },
    select: { displayName: true, priceMonthlyCents: true },
  });
  if (!row || row.priceMonthlyCents == null || row.priceMonthlyCents <= 0) return null;
  const amount = row.priceMonthlyCents / 100;
  return {
    planName: row.displayName,
    newPrice: `$${Number.isInteger(amount) ? amount : amount.toFixed(2)}`,
  };
}

export async function recordLaunchSubscriptionStart(agencyId: string): Promise<void> {
  const key = `lifecycle:launch_start:${agencyId}`;
  const existing = await prisma.platformSetting.findUnique({ where: { key } });
  if (existing) return;
  await prisma.platformSetting.create({
    data: {
      key,
      value: new Date().toISOString(),
      label: "Launch offer subscription start",
      category: "lifecycle",
    },
  });
}

async function markSent(key: string): Promise<void> {
  await prisma.platformSetting.upsert({
    where: { key },
    create: { key, value: new Date().toISOString(), label: "Lifecycle email sent", category: "lifecycle" },
    update: { value: new Date().toISOString() },
  });
}

async function wasSent(key: string): Promise<boolean> {
  const row = await prisma.platformSetting.findUnique({ where: { key } });
  return !!row;
}

async function agencyAdmins(agencyId: string): Promise<Array<{ id: string; email: string; name: string }>> {
  try {
    const authUrl = getServiceUrl("AUTH_SERVICE_URL", "http://localhost:4001").replace(/\/$/, "");
    const res = await internalFetch(`${authUrl}/internal/agency/${agencyId}/users`);
    if (!res.ok) return [];
    const users = (await res.json()) as Array<{ id?: string; email?: string; name?: string; agencyRole?: string }>;
    return users
      .filter(
        (u) =>
          u.id &&
          u.email &&
          (u.agencyRole === "AGENCY_SUPER_ADMIN" || u.agencyRole === "AGENCY_ADMIN"),
      )
      .map((u) => ({
        id: String(u.id),
        email: String(u.email).trim(),
        name: String(u.name ?? "there").trim(),
      }));
  } catch {
    return [];
  }
}

function daysSince(iso: string): number {
  return Math.floor((Date.now() - new Date(iso).getTime()) / (24 * 60 * 60 * 1000));
}

/** REG-003 drip + Day 60/80 reminders for agencies that redeemed the retired Launch offer. */
export async function runLifecycleEmailsCron(): Promise<Record<string, number>> {
  const { sendActionEmail, appBaseUrl } = await import("./send-action-email");
  const base = appBaseUrl();
  const stats = {
    onboardingDay2: 0,
    onboardingDay5: 0,
    launchDay60: 0,
    launchDay80: 0,
    tierBoostsReverted: 0,
  };

  stats.tierBoostsReverted = await revertExpiredReferralTierBoosts();

  const agencies = await prisma.agency.findMany({
    where: { suspended: false },
    select: { id: true, name: true, createdAt: true },
    take: 5000,
  });

  for (const agency of agencies) {
    const admins = await agencyAdmins(agency.id);
    if (admins.length === 0) continue;

    const ageDays = daysSince(agency.createdAt.toISOString());

    if (ageDays >= 2 && ageDays < 5 && !(await wasSent(`lifecycle:onboarding:day2:${agency.id}`))) {
      for (const admin of admins) {
        const ok = await sendActionEmail({
          slug: "onboarding_day2",
          to: admin.email,
          variables: {
            name: admin.name,
            agencyName: agency.name,
            dashboardUrl: `${base}/dashboard/welcome`,
          },
        });
        if (ok) stats.onboardingDay2 += 1;
      }
      await markSent(`lifecycle:onboarding:day2:${agency.id}`);
    }

    if (ageDays >= 5 && ageDays < 8 && !(await wasSent(`lifecycle:onboarding:day5:${agency.id}`))) {
      for (const admin of admins) {
        const ok = await sendActionEmail({
          slug: "onboarding_day5",
          to: admin.email,
          variables: {
            name: admin.name,
            agencyName: agency.name,
            pulseScanUrl: `${base}/pulse-scan`,
            dashboardUrl: `${base}/dashboard`,
          },
        });
        if (ok) stats.onboardingDay5 += 1;
      }
      await markSent(`lifecycle:onboarding:day5:${agency.id}`);
    }
  }

  const launchStarts = await prisma.platformSetting.findMany({
    where: { key: { startsWith: "lifecycle:launch_start:" }, category: "lifecycle" },
  });

  for (const row of launchStarts) {
    const agencyId = row.key.replace("lifecycle:launch_start:", "");
    if (!agencyId) continue;
    const elapsed = daysSince(row.value);
    const admins = await agencyAdmins(agencyId);
    if (admins.length === 0) continue;

    const agency = await prisma.agency.findUnique({ where: { id: agencyId }, select: { name: true, plan: true } });
    if (!agency) continue;
    const standard = await standardPriceFor(agency.plan);
    if (!standard) continue;

    if (elapsed >= 60 && elapsed < 70 && !(await wasSent(`lifecycle:launch:day60:${agencyId}`))) {
      for (const admin of admins) {
        const ok = await sendActionEmail({
          slug: "launch_price_reminder",
          to: admin.email,
          variables: {
            name: admin.name,
            agencyName: agency.name,
            daysRemaining: "30",
            planName: standard.planName,
            newPrice: standard.newPrice,
            usageUrl: `${base}/dashboard/usage`,
          },
        });
        if (ok) stats.launchDay60 += 1;
      }
      await markSent(`lifecycle:launch:day60:${agencyId}`);
      await createLaunchPriceNotification(agencyId, "30 days", standard, admins.map((a) => a.id));
    }

    if (elapsed >= 80 && elapsed < 90 && !(await wasSent(`lifecycle:launch:day80:${agencyId}`))) {
      for (const admin of admins) {
        const ok = await sendActionEmail({
          slug: "launch_price_reminder",
          to: admin.email,
          variables: {
            name: admin.name,
            agencyName: agency.name,
            daysRemaining: "10",
            planName: standard.planName,
            newPrice: standard.newPrice,
            usageUrl: `${base}/dashboard/usage`,
          },
        });
        if (ok) stats.launchDay80 += 1;
      }
      await markSent(`lifecycle:launch:day80:${agencyId}`);
      await createLaunchPriceNotification(agencyId, "10 days", standard, admins.map((a) => a.id));
    }
  }

  svcLog.info("[lifecycle-emails] cron complete", stats);
  return stats;
}

async function createLaunchPriceNotification(
  agencyId: string,
  remaining: string,
  standard: StandardPrice,
  userIds: string[],
): Promise<void> {
  if (userIds.length === 0) return;
  await prisma.notification.createMany({
    data: userIds.map((userId) => ({
      userId,
      agencyId,
      type: "billing",
      title: "Launch discount ending soon",
      body: `Your Launch discount ends in ${remaining}. After that, billing moves to the standard ${standard.planName} price of ${standard.newPrice}/month.`,
      link: "/dashboard/usage",
    })),
  }).catch(() => {});
}

export function isLaunchOfferCoupon(code: string | null | undefined): boolean {
  return LAUNCH_COUPONS.has((code ?? "").trim().toUpperCase());
}
