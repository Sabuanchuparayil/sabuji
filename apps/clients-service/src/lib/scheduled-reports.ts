import type { Prisma } from "../generated/clients-client/client";
import { prisma } from "./db";
import { runWithAiFallback } from "./ai";
import { aggregateReportData } from "./report-aggregate";
import { generateReportHtml, type ReportData } from "./report-generator";
import { sendScheduledReportEmail } from "./email";

export type ReportScheduleStored = {
  frequency: "weekly" | "monthly";
  recipients: string[];
  dayOfWeek?: number;
  createdBy?: string;
  createdAt?: string;
  lastSentAt?: string;
};

function isoWeekKeyUtc(d: Date): string {
  const date = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  const dayNum = date.getUTCDay() || 7;
  date.setUTCDate(date.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(date.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((date.getTime() - yearStart.getTime()) / 86_400_000 + 1) / 7);
  return `${date.getUTCFullYear()}-W${String(weekNo).padStart(2, "0")}`;
}

function sameUtcIsoWeek(a: Date, b: Date): boolean {
  return isoWeekKeyUtc(a) === isoWeekKeyUtc(b);
}

/** Whether a stored schedule should run today (UTC), respecting lastSentAt de-duplication. */
export function isReportScheduleDue(schedule: ReportScheduleStored, now: Date): boolean {
  const last = schedule.lastSentAt ? new Date(schedule.lastSentAt) : null;
  if (schedule.frequency === "weekly") {
    const dow = schedule.dayOfWeek ?? 1;
    if (now.getUTCDay() !== dow) return false;
    if (last && sameUtcIsoWeek(last, now)) return false;
    return true;
  }
  if (schedule.frequency === "monthly") {
    if (now.getUTCDate() !== 1) return false;
    if (last && last.getUTCFullYear() === now.getUTCFullYear() && last.getUTCMonth() === now.getUTCMonth()) {
      return false;
    }
    return true;
  }
  return false;
}

async function buildScheduledReportHtml(
  clientId: string,
  agencyId: string | null,
  startDate: Date,
  endDate: Date
): Promise<string | null> {
  const reportData = await aggregateReportData(clientId, startDate, endDate);
  if (!reportData) return null;

  let aiNarrative: string | undefined;
  try {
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
    /* narrative is best-effort */
  }

  const full: ReportData = { ...reportData, aiNarrative };
  return generateReportHtml(full);
}

/**
 * Process all clients with a reportSchedule in discoveryExtras.
 * Intended to be triggered once daily via POST /internal/cron/scheduled-reports (e.g. Railway cron at 09:00 UTC).
 */
export async function runScheduledReportEmails(now = new Date()): Promise<{
  checked: number;
  due: number;
  sent: number;
  skippedNoEmail: number;
  errors: string[];
}> {
  const errors: string[] = [];
  let sent = 0;
  let due = 0;
  let skippedNoEmail = 0;

  const clients = await prisma.client.findMany({
    select: { id: true, businessName: true, agencyId: true, discoveryExtras: true },
  });

  let checked = 0;
  for (const c of clients) {
    const extras = c.discoveryExtras as Record<string, unknown> | null;
    if (!extras || typeof extras !== "object") continue;
    const sched = extras.reportSchedule as ReportScheduleStored | undefined;
    if (!sched || !Array.isArray(sched.recipients) || sched.recipients.length === 0) continue;
    checked++;
    if (!isReportScheduleDue(sched, now)) continue;
    due++;

    const endDate = new Date(now);
    const startDate = new Date(endDate.getTime() - 30 * 86_400_000);

    try {
      const html = await buildScheduledReportHtml(c.id, c.agencyId, startDate, endDate);
      if (!html) {
        errors.push(`${c.id}: missing client or report data`);
        continue;
      }
      const ok = await sendScheduledReportEmail(sched.recipients, c.businessName, html, startDate, endDate);
      if (!ok) {
        skippedNoEmail++;
        errors.push(`${c.id}: email not sent (configure BREVO_API_KEY or PLUNK_API_KEY / EMAIL_FROM)`);
        continue;
      }
      sent++;
      const nextSchedule: ReportScheduleStored = {
        ...sched,
        lastSentAt: now.toISOString(),
      };
      await prisma.client.update({
        where: { id: c.id },
        data: {
          discoveryExtras: { ...extras, reportSchedule: nextSchedule } as Prisma.InputJsonValue,
        },
      });
    } catch (e) {
      errors.push(`${c.id}: ${e instanceof Error ? e.message : String(e)}`);
    }
  }

  return { checked, due, sent, skippedNoEmail, errors };
}
