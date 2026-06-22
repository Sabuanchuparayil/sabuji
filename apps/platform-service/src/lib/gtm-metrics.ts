import { prisma } from "./db";

/** AN-002: Aggregate GTM funnel KPIs for admin dashboard. */
export async function getGtmMetrics() {
  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

  const [
    pulseChecksAll,
    pulseChecksMonth,
    registrationsAll,
    registrationsMonth,
    paidAgencies,
    referralsConverted,
    topReferrers,
    planLimits,
    launchStartSettings,
  ] = await Promise.all([
    prisma.prospectScan.count({ where: { status: "complete" } }),
    prisma.prospectScan.count({ where: { status: "complete", createdAt: { gte: monthStart } } }),
    prisma.agency.count(),
    prisma.agency.count({ where: { createdAt: { gte: monthStart } } }),
    prisma.agency.findMany({
      where: { stripeSubscriptionId: { not: null }, suspended: false },
      select: { plan: true },
    }),
    prisma.referral.count({ where: { status: { in: ["converted", "paid"] } } }),
    prisma.referral.groupBy({
      by: ["referrerAgencyId"],
      where: { status: { in: ["converted", "paid"] } },
      _count: { id: true },
      orderBy: { _count: { id: "desc" } },
      take: 10,
    }),
    prisma.planLimit.findMany({ where: { isActive: true }, select: { plan: true, priceMonthlyCents: true } }),
    prisma.platformSetting.findMany({
      where: { key: { startsWith: "lifecycle:launch_start:" }, category: "lifecycle" },
      select: { key: true, value: true },
    }),
  ]);

  const launchCustomers = {
    total: launchStartSettings.length,
    active: 0,
    expiringSoon: 0,
  };
  for (const row of launchStartSettings) {
    const elapsed = Math.floor((now.getTime() - new Date(row.value).getTime()) / (24 * 60 * 60 * 1000));
    if (elapsed >= 0 && elapsed < 90) launchCustomers.active += 1;
    if (elapsed >= 60 && elapsed < 90) launchCustomers.expiringSoon += 1;
  }

  const priceByPlan = new Map(planLimits.map((p) => [p.plan, p.priceMonthlyCents ?? 0]));
  const paidByPlan: Record<string, number> = {};
  let mrrCents = 0;
  for (const a of paidAgencies) {
    paidByPlan[a.plan] = (paidByPlan[a.plan] ?? 0) + 1;
    mrrCents += priceByPlan.get(a.plan) ?? 0;
  }

  const referrerIds = topReferrers.map((r) => r.referrerAgencyId);
  const referrerAgencies = referrerIds.length
    ? await prisma.agency.findMany({
        where: { id: { in: referrerIds } },
        select: { id: true, name: true, slug: true },
      })
    : [];
  const referrerNameById = new Map(referrerAgencies.map((a) => [a.id, a]));

  return {
    pulseChecks: { allTime: pulseChecksAll, thisMonth: pulseChecksMonth },
    registrations: { allTime: registrationsAll, thisMonth: registrationsMonth },
    paidCustomers: { total: paidAgencies.length, byPlan: paidByPlan },
    mrrUsd: Math.round(mrrCents / 100),
    referrals: {
      converted: referralsConverted,
      topReferrers: topReferrers.map((r) => ({
        agencyId: r.referrerAgencyId,
        name: referrerNameById.get(r.referrerAgencyId)?.name ?? "Unknown",
        slug: referrerNameById.get(r.referrerAgencyId)?.slug ?? "",
        count: r._count.id,
      })),
    },
    launchCustomers,
    generatedAt: now.toISOString(),
  };
}
