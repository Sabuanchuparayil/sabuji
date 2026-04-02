import { Router } from "express";
import { prisma } from "../lib/db";
import { canAccessClient, isAgencyUser, canEditAsAgency } from "../lib/access";
import { runWithAiFallback } from "../lib/ai";
import { aiRateLimit } from "../middleware/ai-rate-limit";
import { generateReportHtml, type ReportData } from "../lib/report-generator";
import { aggregateReportData, parseReportDateRange } from "../lib/report-aggregate";

const router = Router({ mergeParams: true });

async function ensureAgencyRead(req: any, res: any, next: () => void) {
  if (!isAgencyUser(req.user)) return res.status(403).json({ error: "Reports are agency-only" });
  const allowed = await canAccessClient(req.user, req.params.clientId);
  if (!allowed) return res.status(404).json({ error: "Client not found" });
  next();
}

/** GET /clients/:clientId/reports/generate — generate HTML performance report */
router.get("/generate", ensureAgencyRead, aiRateLimit("report_generate"), async (req: any, res) => {
  const { clientId } = req.params;
  const range = parseReportDateRange(req.query);
  if (!range) return res.status(400).json({ error: "Invalid date range. Provide startDate and endDate as ISO strings, with startDate before endDate." });

  const reportData = await aggregateReportData(clientId, range.startDate, range.endDate);
  if (!reportData) return res.status(404).json({ error: "Client not found" });

  let aiNarrative: string | undefined;
  if (req.query.includeNarrative === "true") {
    try {
      const agencyId = req.user.agencyId ?? null;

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

      const response = await runWithAiFallback(agencyId, "content", async ({ client, model }) =>
        client.messages.create({
          model,
          max_tokens: 1000,
          messages: [{ role: "user", content: prompt }],
        })
      );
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
  const range = parseReportDateRange(req.query);
  if (!range) return res.status(400).json({ error: "Invalid date range. Provide startDate and endDate as ISO strings, with startDate before endDate." });

  const reportData = await aggregateReportData(clientId, range.startDate, range.endDate);
  if (!reportData) return res.status(404).json({ error: "Client not found" });

  let aiNarrative: string | undefined;
  if (req.query.includeNarrative === "true") {
    try {
      const agencyId = req.user.agencyId ?? null;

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

      const response = await runWithAiFallback(agencyId, "content", async ({ client, model }) =>
        client.messages.create({
          model,
          max_tokens: 1000,
          messages: [{ role: "user", content: prompt }],
        })
      );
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
  const prevSched = extras.reportSchedule as Record<string, unknown> | undefined;
  extras.reportSchedule = {
    ...schedule,
    ...(typeof prevSched?.lastSentAt === "string" ? { lastSentAt: prevSched.lastSentAt } : {}),
  };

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

/** GET /clients/:clientId/reports/white-label — generate branded HTML report with agency branding */
router.get("/white-label", ensureAgencyRead, aiRateLimit("report_generate"), async (req: any, res) => {
  const { clientId } = req.params;
  const range = parseReportDateRange(req.query);
  if (!range) return res.status(400).json({ error: "Invalid date range." });

  const reportData = await aggregateReportData(clientId, range.startDate, range.endDate);
  if (!reportData) return res.status(404).json({ error: "Client not found" });

  const agencyName = typeof req.query.agencyName === "string" ? req.query.agencyName : reportData.agencyName;
  const agencyLogo = typeof req.query.agencyLogo === "string" ? req.query.agencyLogo : reportData.agencyLogo;
  const primaryColor = typeof req.query.primaryColor === "string" ? req.query.primaryColor : "#4f46e5";
  const footerText = typeof req.query.footerText === "string" ? req.query.footerText : `Prepared by ${agencyName ?? "Your Agency"}`;

  let aiNarrative: string | undefined;
  try {
    const agencyId = req.user.agencyId ?? null;
    const prompt = `Write a 2-3 paragraph executive summary for a client performance report.
Client: ${reportData.clientName}. Period: ${reportData.period.start} to ${reportData.period.end}.
Key metrics: ${reportData.metrics.impressions} impressions, ${reportData.metrics.clicks} clicks, ${reportData.metrics.conversions} conversions, $${reportData.metrics.spend} spend.
Content published: ${reportData.contentStats.published}.
Write professionally. Return ONLY narrative text.`;
    const response = await runWithAiFallback(agencyId, "content", async ({ client, model }) =>
      client.messages.create({ model, max_tokens: 800, messages: [{ role: "user", content: prompt }] })
    );
    const text = response.content?.[0]?.type === "text" ? (response.content[0].text ?? "") : "";
    if (text.trim()) aiNarrative = text.trim();
  } catch { /* best-effort */ }

  const fullData: ReportData = { ...reportData, agencyName, agencyLogo, aiNarrative };
  const html = generateReportHtml(fullData, { primaryColor, footerText });

  res.setHeader("Content-Type", "text/html; charset=utf-8");
  return res.send(html);
});

export { router as reportRoutes };
