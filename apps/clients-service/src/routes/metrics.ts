import { svcLog} from "@sabuji/shared";
import { Router } from "express";
import { prisma } from "../lib/db";
import { canAccessClient, isAgencyUser } from "../lib/access";

const router = Router({ mergeParams: true });

/** GET /clients/:clientId/metrics?aggregate=true — agency only */
router.get("/", async (req: any, res) => {
  if (!isAgencyUser(req.user)) return res.status(403).json({ error: "Metrics are agency-only" });
  try {
    const allowed = await canAccessClient(req.user, req.params.clientId);
    if (!allowed) return res.status(404).json({ error: "Client not found" });
    const { clientId } = req.params;
    const aggregate = req.query.aggregate === "true";

    if (aggregate) {
      const [performanceMetrics, contentMetrics, campaignPerformances] = await Promise.all([
        prisma.performanceMetric.findMany({ where: { clientId }, orderBy: { date: "desc" }, take: 90 }),
        prisma.contentMetric.findMany({
          where: { content: { clientId } },
          orderBy: { date: "desc" },
          take: 90,
        }),
        prisma.campaignPerformance.findMany({ where: { campaign: { clientId } }, take: 200 }),
      ]);
      const byDate: Record<string, { date: string; impressions: number; clicks: number; engagements: number; conversions: number; spend: number; revenue: number }> = {};
      const add = (d: string, o: { impressions?: number; clicks?: number; engagements?: number; conversions?: number; spend?: number; revenue?: number }) => {
        if (!byDate[d]) byDate[d] = { date: d, impressions: 0, clicks: 0, engagements: 0, conversions: 0, spend: 0, revenue: 0 };
        if (o.impressions != null) byDate[d].impressions += o.impressions;
        if (o.clicks != null) byDate[d].clicks += o.clicks;
        if (o.engagements != null) byDate[d].engagements += o.engagements;
        if (o.conversions != null) byDate[d].conversions += o.conversions;
        if (o.spend != null) byDate[d].spend += o.spend;
        if (o.revenue != null) byDate[d].revenue += o.revenue;
      };
      performanceMetrics.forEach((m) => {
        const d = m.date.toISOString().slice(0, 10);
        add(d, { impressions: m.impressions, clicks: m.clicks, engagements: m.engagements, conversions: m.conversions, spend: m.spend, revenue: m.revenue ?? 0 });
      });
      contentMetrics.forEach((m) => {
        const d = m.date.toISOString().slice(0, 10);
        add(d, { impressions: m.impressions, clicks: m.clicks, engagements: m.likes + m.comments + m.shares + m.saves });
      });
      const totals = {
        spend: campaignPerformances.reduce((s, p) => s + p.spend, 0),
        impressions: campaignPerformances.reduce((s, p) => s + p.impressions, 0),
        clicks: campaignPerformances.reduce((s, p) => s + p.clicks, 0),
        conversions: campaignPerformances.reduce((s, p) => s + p.conversions, 0),
      };
      return res.json({
        byDate: Object.values(byDate).sort((a, b) => b.date.localeCompare(a.date)),
        performanceMetrics,
        campaignTotals: totals,
      });
    }

    const metrics = await prisma.performanceMetric.findMany({
      where: { clientId },
      orderBy: { date: "desc" },
      take: 90,
    });
    return res.json(metrics);
  } catch (e) {
    svcLog.error("Metrics error:", e);
    return res.status(500).json({ error: "Failed to fetch metrics" });
  }
});

export { router as metricsRoutes };
