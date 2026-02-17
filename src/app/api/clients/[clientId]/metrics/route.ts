import { auth } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { NextRequest, NextResponse } from 'next/server';

export async function GET(
  request: NextRequest,
  { params }: { params: { clientId: string } }
) {
  try {
    const session = await auth();
    if (!session?.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const client = await prisma.client.findFirst({
      where: {
        id: params.clientId,
        user: { email: session.user.email },
      },
    });

    if (!client) {
      return NextResponse.json({ error: 'Client not found' }, { status: 404 });
    }

    const { searchParams } = new URL(request.url);
    const aggregate = searchParams.get('aggregate') === 'true';

    if (aggregate) {
      const [performanceMetrics, contentMetrics, campaignPerformances] = await Promise.all([
        prisma.performanceMetric.findMany({
          where: { clientId: params.clientId },
          orderBy: { date: 'desc' },
          take: 90,
        }),
        prisma.contentMetric.findMany({
          where: { content: { clientId: params.clientId } },
          orderBy: { date: 'desc' },
          take: 90,
        }),
        prisma.campaignPerformance.findMany({
          where: { campaign: { clientId: params.clientId } },
        }),
      ]);

      const byDate: Record<string, { date: string; impressions: number; clicks: number; engagements: number; conversions: number; spend: number; revenue: number }> = {};
      performanceMetrics.forEach((m) => {
        const d = m.date.toISOString().slice(0, 10);
        if (!byDate[d]) byDate[d] = { date: d, impressions: 0, clicks: 0, engagements: 0, conversions: 0, spend: 0, revenue: 0 };
        byDate[d].impressions += m.impressions;
        byDate[d].clicks += m.clicks;
        byDate[d].engagements += m.engagements;
        byDate[d].conversions += m.conversions;
        byDate[d].spend += m.spend;
        byDate[d].revenue += m.revenue ?? 0;
      });
      contentMetrics.forEach((m) => {
        const d = m.date.toISOString().slice(0, 10);
        if (!byDate[d]) byDate[d] = { date: d, impressions: 0, clicks: 0, engagements: 0, conversions: 0, spend: 0, revenue: 0 };
        byDate[d].impressions += m.impressions;
        byDate[d].clicks += m.clicks;
        byDate[d].engagements += m.likes + m.comments + m.shares + m.saves;
      });

      const totals = {
        spend: campaignPerformances.reduce((s, p) => s + p.spend, 0),
        impressions: campaignPerformances.reduce((s, p) => s + p.impressions, 0),
        clicks: campaignPerformances.reduce((s, p) => s + p.clicks, 0),
        conversions: campaignPerformances.reduce((s, p) => s + p.conversions, 0),
      };

      return NextResponse.json({
        byDate: Object.values(byDate).sort((a, b) => b.date.localeCompare(a.date)),
        performanceMetrics,
        campaignTotals: totals,
      });
    }

    const metrics = await prisma.performanceMetric.findMany({
      where: { clientId: params.clientId },
      orderBy: { date: 'desc' },
      take: 90,
    });

    return NextResponse.json(metrics);
  } catch (error) {
    console.error('Error fetching metrics:', error);
    return NextResponse.json(
      { error: 'Failed to fetch metrics' },
      { status: 500 }
    );
  }
}
