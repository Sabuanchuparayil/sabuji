import { Router } from "express";
import { createAiClient } from "../lib/ai-client";
import { prisma } from "../lib/db";
import { canAccessClient, isAgencyUser, canEditAsAgency } from "../lib/access";
import { getAiConfig } from "../lib/ai";
import { aiRateLimit } from "../middleware/ai-rate-limit";
import { generateReportHtml, type ReportData } from "../lib/report-generator";

const router = Router({ mergeParams: true });

async function ensureAgencyRead(req: any, res: any, next: () => void) {
  if (!isAgencyUser(req.user)) return res.status(403).json({ error: "Reports are agency-only" });
  const allowed = await canAccessClient(req.user, req.params.clientId);
  if (!allowed) return res.status(404).json({ error: "Client not found" });
  next();
}

function parseDateRange(query: { startDate?: string; endDate?: string }) {
  const endDate = query.endDate ? new Date(query.endDate) : new Date();
  const startDate = query.startDate
    ? new Date(query.startDate)
    : new Date(endDate.getTime() - 30 * 86_400_000);

  if (isNaN(startDate.getTime()) || isNaN(endDate.getTime())) return null;
  if (startDate >= endDate) return null;
  return { startDate, endDate };
}

async function aggregateReportData(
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

/** GET /clients/:clientId/reports/generate — generate HTML performance report */
router.get("/generate", ensureAgencyRead, aiRateLimit("report_generate"), async (req: any, res) => {
  const { clientId } = req.params;
  const range = parseDateRange(req.query);
  if (!range) return res.status(400).json({ error: "Invalid date range. Provide startDate and endDate as ISO strings, with startDate before endDate." });

  const reportData = await aggregateReportData(clientId, range.startDate, range.endDate);
  if (!reportData) return res.status(404).json({ error: "Client not found" });

  let aiNarrative: string | undefined;
  if (req.query.includeNarrative === "true") {
    try {
      const agencyId = req.user.agencyId ?? null;
      const { apiKey, model, provider } = await getAiConfig(agencyId, "content");
      const anthropic = createAiClient(apiKey, provider);

      const prompt = `You are a digital marketing analyst. Write a concise 2-3 paragraph executive narrative for a performance report.

Client: ${reportData.clientName}
Period: ${reportData.period.start} to ${reportData.period.end}
Impressions: ${reportData.metrics.impressions}
Clicks: ${reportData.metrics.clicks} (CTR: ${reportData.metrics.ctr}%)
Engagements: ${reportData.metrics.engagements}
Conversions: ${reportData.metrics.conversions}
Spend: $${reportData.metrics.spend}
Revenue: ${reportData.metrics.revenue !== null ? "$" + reportData.metrics.revenue : "N/A"}
ROI: ${reportData.metrics.roi !== null ? reportData.metrics.roi + "%" : "N/A"}
Content published: ${reportData.contentStats.published}
Milestones: ${reportData.milestoneProgress.map((m) => m.title + " (" + m.status + ")").join(", ") || "None"}
Competitor alerts: ${reportData.competitorAlerts}

Write a professional narrative highlighting key wins, areas for improvement, and strategic recommendations. Return ONLY the narrative text, no JSON or markdown.`;

      const response = await anthropic.messages.create({
        model,
        max_tokens: 1000,
        messages: [{ role: "user", content: prompt }],
      });
      const text = response.content?.[0]?.type === "text" ? (response.content[0].text ?? "") : "";
      if (text.trim()) aiNarrative = text.trim();
    } catch {
      // AI narrative is best-effort; continue without it
    }
  }

  const fullData: ReportData = { ...reportData, aiNarrative };
  const html = generateReportHtml(fullData);

  res.setHeader("Content-Type", "text/html; charset=utf-8");
  return res.send(html);
});

/** GET /clients/:clientId/reports/data — return raw report data as JSON */
router.get("/data", ensureAgencyRead, async (req: any, res) => {
  const { clientId } = req.params;
  const range = parseDateRange(req.query);
  if (!range) return res.status(400).json({ error: "Invalid date range. Provide startDate and endDate as ISO strings, with startDate before endDate." });

  const reportData = await aggregateReportData(clientId, range.startDate, range.endDate);
  if (!reportData) return res.status(404).json({ error: "Client not found" });

  let aiNarrative: string | undefined;
  if (req.query.includeNarrative === "true") {
    try {
      const agencyId = req.user.agencyId ?? null;
      const { apiKey, model, provider } = await getAiConfig(agencyId, "content");
      const anthropic = createAiClient(apiKey, provider);

      const prompt = `You are a digital marketing analyst. Write a concise 2-3 paragraph executive narrative for a performance report.

Client: ${reportData.clientName}
Period: ${reportData.period.start} to ${reportData.period.end}
Impressions: ${reportData.metrics.impressions}
Clicks: ${reportData.metrics.clicks} (CTR: ${reportData.metrics.ctr}%)
Engagements: ${reportData.metrics.engagements}
Conversions: ${reportData.metrics.conversions}
Spend: $${reportData.metrics.spend}
Revenue: ${reportData.metrics.revenue !== null ? "$" + reportData.metrics.revenue : "N/A"}
ROI: ${reportData.metrics.roi !== null ? reportData.metrics.roi + "%" : "N/A"}

Write a professional narrative. Return ONLY the narrative text.`;

      const response = await anthropic.messages.create({
        model,
        max_tokens: 1000,
        messages: [{ role: "user", content: prompt }],
      });
      const text = response.content?.[0]?.type === "text" ? (response.content[0].text ?? "") : "";
      if (text.trim()) aiNarrative = text.trim();
    } catch {
      // AI narrative is best-effort
    }
  }

  return res.json({ ...reportData, aiNarrative, generatedAt: new Date().toISOString() });
});

/** POST /clients/:clientId/reports/schedule — schedule recurring reports */
router.post("/schedule", ensureAgencyRead, aiRateLimit("report_schedule"), async (req: any, res) => {
  if (!canEditAsAgency(req.user))
    return res.status(403).json({ error: "Only agency editors can schedule reports" });

  const { clientId } = req.params;
  const { frequency, recipients, dayOfWeek } = req.body ?? {};

  if (!frequency || !["weekly", "monthly"].includes(frequency)) {
    return res.status(400).json({ error: "frequency must be 'weekly' or 'monthly'" });
  }
  if (!Array.isArray(recipients) || recipients.length === 0) {
    return res.status(400).json({ error: "recipients must be a non-empty array of email addresses" });
  }
  if (recipients.length > 20) {
    return res.status(400).json({ error: "Maximum 20 recipients allowed" });
  }

  const validEmails = recipients.every(
    (r: unknown) => typeof r === "string" && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(r)
  );
  if (!validEmails) {
    return res.status(400).json({ error: "All recipients must be valid email addresses" });
  }

  const schedule = {
    frequency,
    recipients: recipients.slice(0, 20).map((r: string) => r.trim().toLowerCase()),
    dayOfWeek: frequency === "weekly" ? (typeof dayOfWeek === "number" ? Math.min(6, Math.max(0, dayOfWeek)) : 1) : undefined,
    createdBy: req.user.sub,
    createdAt: new Date().toISOString(),
  };

  const client = await prisma.client.findUnique({
    where: { id: clientId },
    select: { discoveryExtras: true },
  });
  if (!client) return res.status(404).json({ error: "Client not found" });

  const extras = (client.discoveryExtras as Record<string, unknown>) ?? {};
  extras.reportSchedule = schedule;

  await prisma.client.update({
    where: { id: clientId },
    data: { discoveryExtras: extras as any },
  });

  return res.status(201).json({ schedule });
});

/** GET /clients/:clientId/reports/schedule — get current report schedule */
router.get("/schedule", ensureAgencyRead, async (req: any, res) => {
  const { clientId } = req.params;
  const client = await prisma.client.findUnique({
    where: { id: clientId },
    select: { discoveryExtras: true },
  });
  if (!client) return res.status(404).json({ error: "Client not found" });

  const extras = (client.discoveryExtras as Record<string, unknown>) ?? {};
  const schedule = extras.reportSchedule ?? null;

  return res.json({ schedule });
});

/** DELETE /clients/:clientId/reports/schedule — remove report schedule */
router.delete("/schedule", ensureAgencyRead, async (req: any, res) => {
  if (!canEditAsAgency(req.user))
    return res.status(403).json({ error: "Only agency editors can manage report schedules" });

  const { clientId } = req.params;
  const client = await prisma.client.findUnique({
    where: { id: clientId },
    select: { discoveryExtras: true },
  });
  if (!client) return res.status(404).json({ error: "Client not found" });

  const extras = (client.discoveryExtras as Record<string, unknown>) ?? {};
  delete extras.reportSchedule;

  await prisma.client.update({
    where: { id: clientId },
    data: { discoveryExtras: extras as any },
  });

  return res.json({ success: true });
});

export { router as reportRoutes };
