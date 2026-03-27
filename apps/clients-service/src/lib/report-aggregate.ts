import { prisma } from "./db";
import type { ReportData } from "./report-generator";

export function parseReportDateRange(query: { startDate?: string; endDate?: string }) {
  const endDate = query.endDate ? new Date(query.endDate) : new Date();
  const startDate = query.startDate
    ? new Date(query.startDate)
    : new Date(endDate.getTime() - 30 * 86_400_000);

  if (isNaN(startDate.getTime()) || isNaN(endDate.getTime())) return null;
  if (startDate >= endDate) return null;
  return { startDate, endDate };
}

export async function aggregateReportData(
  clientId: string,
  startDate: Date,
  endDate: Date
): Promise<Omit<ReportData, "aiNarrative"> | null> {
  const [client, metrics, contentCounts, publishedContent, scheduledContent, strategy, alertCount] =
    await Promise.all([
      prisma.client.findUnique({
        where: { id: clientId },
        select: { businessName: true, agencyId: true },
      }),
      prisma.performanceMetric.findMany({
        where: { clientId, date: { gte: startDate, lte: endDate } },
      }),
      prisma.contentItem.count({
        where: { clientId, createdAt: { gte: startDate, lte: endDate } },
      }),
      prisma.contentItem.count({
        where: { clientId, status: "published", createdAt: { gte: startDate, lte: endDate } },
      }),
      prisma.contentItem.count({
        where: { clientId, status: "scheduled", createdAt: { gte: startDate, lte: endDate } },
      }),
      prisma.marketingStrategy.findFirst({
        where: { clientId },
        include: { milestones: { orderBy: { targetDate: "asc" } } },
      }),
      prisma.competitorAlert.count({
        where: { clientId, createdAt: { gte: startDate, lte: endDate } },
      }),
    ]);

  if (!client) return null;

  const topContent = await prisma.contentItem.findMany({
    where: { clientId, status: "published", createdAt: { gte: startDate, lte: endDate } },
    include: {
      metrics: {
        select: { likes: true, comments: true, shares: true, saves: true },
      },
    },
    take: 50,
  });

  const topPerforming = topContent
    .map((c) => {
      const totalEngagements = c.metrics.reduce(
        (sum, m) => sum + m.likes + m.comments + m.shares + m.saves,
        0
      );
      return { title: c.title, platform: c.platform, engagements: totalEngagements };
    })
    .sort((a, b) => b.engagements - a.engagements)
    .slice(0, 5);

  const agg = metrics.reduce(
    (acc, m) => ({
      impressions: acc.impressions + m.impressions,
      clicks: acc.clicks + m.clicks,
      engagements: acc.engagements + m.engagements,
      conversions: acc.conversions + m.conversions,
      spend: acc.spend + m.spend,
      revenue: acc.revenue + (m.revenue ?? 0),
      hasRevenue: acc.hasRevenue || m.revenue !== null,
    }),
    { impressions: 0, clicks: 0, engagements: 0, conversions: 0, spend: 0, revenue: 0, hasRevenue: false }
  );

  const ctr = agg.impressions > 0 ? (agg.clicks / agg.impressions) * 100 : 0;
  const cpc = agg.clicks > 0 ? agg.spend / agg.clicks : 0;
  const roi = agg.spend > 0 && agg.hasRevenue ? ((agg.revenue - agg.spend) / agg.spend) * 100 : null;

  const platformGrouped = await prisma.performanceMetric.groupBy({
    by: ["platform"],
    where: { clientId, date: { gte: startDate, lte: endDate } },
    _sum: { impressions: true, engagements: true, spend: true },
  });

  const platformBreakdown = platformGrouped.map((p) => ({
    platform: p.platform,
    impressions: p._sum.impressions ?? 0,
    engagements: p._sum.engagements ?? 0,
    spend: p._sum.spend ?? 0,
  }));

  const milestoneProgress = (strategy?.milestones ?? []).map((m) => ({
    title: m.title,
    status: m.status,
    targetDate: m.targetDate.toISOString(),
    kpiTarget: m.kpiTarget ? JSON.stringify(m.kpiTarget) : undefined,
    kpiActual: m.kpiActual ? JSON.stringify(m.kpiActual) : undefined,
  }));

  return {
    clientName: client.businessName,
    period: { start: startDate.toISOString(), end: endDate.toISOString() },
    metrics: {
      impressions: agg.impressions,
      clicks: agg.clicks,
      engagements: agg.engagements,
      conversions: agg.conversions,
      spend: Math.round(agg.spend * 100) / 100,
      revenue: agg.hasRevenue ? Math.round(agg.revenue * 100) / 100 : null,
      ctr: Math.round(ctr * 100) / 100,
      cpc: Math.round(cpc * 100) / 100,
      roi: roi !== null ? Math.round(roi * 100) / 100 : null,
    },
    platformBreakdown,
    contentStats: {
      total: contentCounts,
      published: publishedContent,
      scheduled: scheduledContent,
      topPerforming,
    },
    milestoneProgress,
    competitorAlerts: alertCount,
  };
}
