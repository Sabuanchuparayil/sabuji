import { defaultTransactionalFromHeader, publicAppOrigin } from "@sabuji/shared";
import { Resend } from "resend";
import { resolveSetting } from "./platform-settings";

function escHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

const NEUTRAL_DEFAULT_FROM = defaultTransactionalFromHeader();
const NEUTRAL_DEFAULT_BRAND =
  process.env.NEUTRAL_PLATFORM_NAME?.trim() || process.env.DEFAULT_PLATFORM_NAME?.trim() || "Your workspace";

const CTA_BTN_STYLE =
  "display:inline-block;background:#4f46e5;color:#fff;padding:12px 28px;border-radius:8px;text-decoration:none;margin:16px 0;";

function ctaLink(appBase: string, path: string): string | null {
  const b = appBase.replace(/\/$/, "");
  if (!b) return null;
  return `${b}${path.startsWith("/") ? path : `/${path}`}`;
}

function canSendTransactionalEmail(key: string | null | undefined, from: string | null | undefined): boolean {
  if (!key?.trim()) return false;
  if (!from?.trim()) {
    if (process.env.NODE_ENV === "production") {
      console.error("EMAIL_FROM / NEUTRAL_EMAIL_FROM not configured; cannot send email");
    }
    return false;
  }
  return true;
}

function ctaButton(appBase: string, path: string, label: string): string {
  const href = ctaLink(appBase, path);
  if (href) return `<a href="${href}" style="${CTA_BTN_STYLE}">${label}</a>`;
  return `<p style="color:#475569;font-size:14px;line-height:1.5;"><strong>${label}</strong> — set the APP_URL platform setting (or BASE_URL / PORTAL_BASE_URL / NEXT_PUBLIC_APP_URL) so email links work.</p>`;
}

async function emailContext(): Promise<{
  key: string | null;
  from: string;
  brand: string;
  appBase: string;
}> {
  const [key, fromEmail, platformName, appUrlSetting] = await Promise.all([
    resolveSetting("RESEND_API_KEY"),
    resolveSetting("EMAIL_FROM"),
    resolveSetting("PLATFORM_NAME"),
    resolveSetting("APP_URL"),
  ]);
  const configured =
    (appUrlSetting ||
      process.env.BASE_URL ||
      process.env.PORTAL_BASE_URL ||
      process.env.NEXT_PUBLIC_APP_URL)?.replace(/\/$/, "") || "";
  const appBase =
    configured && !configured.includes("railway.app") ? configured : publicAppOrigin();
  return {
    key: key ?? process.env.RESEND_API_KEY?.trim() ?? null,
    from: fromEmail || process.env.EMAIL_FROM || NEUTRAL_DEFAULT_FROM,
    brand: platformName || NEUTRAL_DEFAULT_BRAND,
    appBase,
  };
}

export async function sendApprovalRequestEmail(to: string[], clientName: string, contentType: string): Promise<boolean> {
  const { key, from, brand, appBase } = await emailContext();
  if (!canSendTransactionalEmail(key, from) || to.length === 0) return false;
  try {
    const resend = new Resend(key!);
    const { error } = await resend.emails.send({
      from,
      to,
      subject: `${brand}: Approval requested for ${clientName}`,
      html: `
        <div style="max-width:480px;margin:40px auto;padding:32px;font-family:sans-serif;">
          <h2 style="color:#1e293b;">Approval requested</h2>
          <p style="color:#475569;line-height:1.6;">Your team has requested approval for <strong>${contentType}</strong> for <strong>${clientName}</strong>. Please log in to the portal to review and approve.</p>
          ${ctaButton(appBase, "/portal", "Review in portal")}
        </div>
      `,
    });
    return !error;
  } catch {
    return false;
  }
}

export async function sendStrategyReadyEmail(to: string[], clientName: string): Promise<boolean> {
  const { key, from, brand, appBase } = await emailContext();
  if (!canSendTransactionalEmail(key, from) || to.length === 0) return false;
  try {
    const resend = new Resend(key!);
    const { error } = await resend.emails.send({
      from,
      to,
      subject: `${brand}: Strategy ready for ${clientName}`,
      html: `
        <div style="max-width:480px;margin:40px auto;padding:32px;font-family:sans-serif;">
          <h2 style="color:#1e293b;">Strategy ready</h2>
          <p style="color:#475569;line-height:1.6;">Your marketing strategy for <strong>${clientName}</strong> is ready. Log in to the portal to view it.</p>
          ${ctaButton(appBase, "/portal", "View portal")}
        </div>
      `,
    });
    return !error;
  } catch {
    return false;
  }
}

export async function sendClientInviteEmail(to: string, inviteLink: string, clientName: string): Promise<boolean> {
  const { key, from, brand } = await emailContext();
  if (!key?.trim()) {
    if (process.env.NODE_ENV === "production") console.warn("RESEND_API_KEY not set; skipping client invite email");
    return false;
  }
  if (!from?.trim()) {
    if (process.env.NODE_ENV === "production") console.error("EMAIL_FROM / NEUTRAL_EMAIL_FROM not configured; cannot send client invite email");
    return false;
  }
  try {
    const resend = new Resend(key!);
    const { error } = await resend.emails.send({
      from,
      to,
      subject: `You're invited to ${clientName} on ${brand}`,
      html: `
        <div style="max-width:480px;margin:40px auto;padding:32px;font-family:sans-serif;">
          <h2 style="color:#1e293b;">You've been invited!</h2>
          <p style="color:#475569;line-height:1.6;">You've been invited to join <strong>${clientName}</strong> on ${brand}. Click below to accept and access the brand portal.</p>
          <a href="${inviteLink}" style="${CTA_BTN_STYLE}">Accept invite</a>
          <p style="color:#94a3b8;font-size:12px;">This link expires in 7 days.</p>
        </div>
      `,
    });
    if (error) {
      console.error("[email] Resend error:", error);
      return false;
    }
    return true;
  } catch (e) {
    console.error("[email] Failed to send:", e);
    return false;
  }
}

export async function sendContentScheduledEmail(to: string[], clientName: string, contentCount: number, scheduledDate: string): Promise<boolean> {
  const { key, from, brand, appBase } = await emailContext();
  if (!canSendTransactionalEmail(key, from) || to.length === 0) return false;
  try {
    const resend = new Resend(key!);
    const { error } = await resend.emails.send({
      from,
      to,
      subject: `${brand}: Content scheduled for ${clientName}`,
      html: `
        <div style="max-width:480px;margin:40px auto;padding:32px;font-family:sans-serif;">
          <h2 style="color:#1e293b;">Content scheduled</h2>
          <p style="color:#475569;line-height:1.6;"><strong>${contentCount}</strong> content item${contentCount === 1 ? "" : "s"} have been scheduled for <strong>${clientName}</strong> on <strong>${scheduledDate}</strong>.</p>
          ${ctaButton(appBase, "/portal", "View schedule")}
        </div>
      `,
    });
    return !error;
  } catch {
    return false;
  }
}

export async function sendApprovalDecisionEmail(to: string[], clientName: string, decision: "approved" | "rejected", contentType: string): Promise<boolean> {
  const { key, from, brand, appBase } = await emailContext();
  if (!canSendTransactionalEmail(key, from) || to.length === 0) return false;
  try {
    const resend = new Resend(key!);
    const label = decision === "approved" ? "Approved" : "Rejected";
    const { error } = await resend.emails.send({
      from,
      to,
      subject: `${brand}: ${contentType} ${decision} for ${clientName}`,
      html: `
        <div style="max-width:480px;margin:40px auto;padding:32px;font-family:sans-serif;">
          <h2 style="color:#1e293b;">${contentType} ${label}</h2>
          <p style="color:#475569;line-height:1.6;">The <strong>${contentType}</strong> for <strong>${clientName}</strong> has been <strong>${decision}</strong>.</p>
          ${ctaButton(appBase, "/portal", "View in portal")}
        </div>
      `,
    });
    return !error;
  } catch {
    return false;
  }
}

export async function sendCompetitorAlertEmail(to: string[], clientName: string, alertCount: number): Promise<boolean> {
  const { key, from, brand, appBase } = await emailContext();
  if (!canSendTransactionalEmail(key, from) || to.length === 0) return false;
  try {
    const resend = new Resend(key!);
    const { error } = await resend.emails.send({
      from,
      to,
      subject: `${brand}: ${alertCount} competitor alert${alertCount === 1 ? "" : "s"} for ${clientName}`,
      html: `
        <div style="max-width:480px;margin:40px auto;padding:32px;font-family:sans-serif;">
          <h2 style="color:#1e293b;">Competitor alerts</h2>
          <p style="color:#475569;line-height:1.6;">There are <strong>${alertCount}</strong> new competitor alert${alertCount === 1 ? "" : "s"} for <strong>${clientName}</strong>. Review them to stay ahead of the competition.</p>
          ${ctaButton(appBase, "/portal", "View alerts")}
        </div>
      `,
    });
    return !error;
  } catch {
    return false;
  }
}

export async function sendCreditLowEmail(to: string[], agencyName: string, creditsRemaining: number): Promise<boolean> {
  const { key, from, brand, appBase } = await emailContext();
  if (!canSendTransactionalEmail(key, from) || to.length === 0) return false;
  try {
    const resend = new Resend(key!);
    const { error } = await resend.emails.send({
      from,
      to,
      subject: `${brand}: Credits running low`,
      html: `
        <div style="max-width:480px;margin:40px auto;padding:32px;font-family:sans-serif;">
          <h2 style="color:#1e293b;">Credits running low</h2>
          <p style="color:#475569;line-height:1.6;"><strong>${agencyName}</strong> has only <strong>${creditsRemaining}</strong> credit${creditsRemaining === 1 ? "" : "s"} remaining. Top up to avoid service interruptions.</p>
          ${ctaButton(appBase, "/dashboard/usage", "Top up credits")}
        </div>
      `,
    });
    return !error;
  } catch {
    return false;
  }
}

export async function sendPublishFailedEmail(to: string[], clientName: string, platform: string, error: string): Promise<boolean> {
  const { key, from, brand, appBase } = await emailContext();
  if (!canSendTransactionalEmail(key, from) || to.length === 0) return false;
  try {
    const resend = new Resend(key!);
    const { error: sendError } = await resend.emails.send({
      from,
      to,
      subject: `${brand}: Publish failed on ${platform}`,
      html: `
        <div style="max-width:480px;margin:40px auto;padding:32px;font-family:sans-serif;">
          <h2 style="color:#1e293b;">Publish failed</h2>
          <p style="color:#475569;line-height:1.6;">A post for <strong>${clientName}</strong> failed to publish on <strong>${platform}</strong>.</p>
          <p style="color:#475569;line-height:1.6;">Error: <em>${error}</em></p>
          ${ctaButton(appBase, "/portal", "View details")}
        </div>
      `,
    });
    return !sendError;
  } catch {
    return false;
  }
}

export async function sendWeeklyDigestEmail(to: string[], agencyName: string, stats: { published: number; engagement: number; newAlerts: number; pendingApprovals: number }): Promise<boolean> {
  const { key, from, brand, appBase } = await emailContext();
  if (!canSendTransactionalEmail(key, from) || to.length === 0) return false;
  try {
    const resend = new Resend(key!);
    const { error } = await resend.emails.send({
      from,
      to,
      subject: `${brand}: Weekly digest for ${agencyName}`,
      html: `
        <div style="max-width:480px;margin:40px auto;padding:32px;font-family:sans-serif;">
          <h2 style="color:#1e293b;">Weekly digest</h2>
          <p style="color:#475569;line-height:1.6;">Here's your weekly summary for <strong>${agencyName}</strong>:</p>
          <table style="width:100%;border-collapse:collapse;margin:16px 0;">
            <tr><td style="color:#475569;padding:8px 0;border-bottom:1px solid #e2e8f0;">Published</td><td style="color:#1e293b;font-weight:bold;text-align:right;padding:8px 0;border-bottom:1px solid #e2e8f0;">${stats.published}</td></tr>
            <tr><td style="color:#475569;padding:8px 0;border-bottom:1px solid #e2e8f0;">Engagement</td><td style="color:#1e293b;font-weight:bold;text-align:right;padding:8px 0;border-bottom:1px solid #e2e8f0;">${stats.engagement}</td></tr>
            <tr><td style="color:#475569;padding:8px 0;border-bottom:1px solid #e2e8f0;">New alerts</td><td style="color:#1e293b;font-weight:bold;text-align:right;padding:8px 0;border-bottom:1px solid #e2e8f0;">${stats.newAlerts}</td></tr>
            <tr><td style="color:#475569;padding:8px 0;">Pending approvals</td><td style="color:#1e293b;font-weight:bold;text-align:right;padding:8px 0;">${stats.pendingApprovals}</td></tr>
          </table>
          ${ctaButton(appBase, "/dashboard", "View dashboard")}
        </div>
      `,
    });
    return !error;
  } catch {
    return false;
  }
}

/** Scheduled executive report: short email body + full HTML report as attachment (avoids nested &lt;html&gt; in clients). */
export async function sendScheduledReportEmail(
  to: string[],
  clientName: string,
  reportHtml: string,
  periodStart: Date,
  periodEnd: Date
): Promise<boolean> {
  const { key, from, brand, appBase } = await emailContext();
  if (!canSendTransactionalEmail(key, from) || to.length === 0) return false;
  const startStr = periodStart.toLocaleDateString("en-US", { dateStyle: "medium" });
  const endStr = periodEnd.toLocaleDateString("en-US", { dateStyle: "medium" });
  const safeFile = `report-${clientName.replace(/[^\w.-]+/g, "-").replace(/^-|-$/g, "").slice(0, 48) || "brand"}.html`;
  try {
    const resend = new Resend(key!);
    const { error } = await resend.emails.send({
      from,
      to,
      subject: `${brand}: Performance report — ${clientName} (${startStr} – ${endStr})`,
      html: `
        <div style="max-width:560px;margin:0 auto;padding:24px;font-family:sans-serif;">
          <p style="color:#334155;line-height:1.6;">Your scheduled performance report for <strong>${escHtml(clientName)}</strong> (${escHtml(startStr)} – ${escHtml(endStr)}) is attached as HTML. Open the file in a browser for the full layout.</p>
          ${ctaButton(appBase, "/dashboard", "Open dashboard")}
        </div>
      `,
      attachments: [
        {
          filename: safeFile,
          content: Buffer.from(reportHtml, "utf-8"),
        },
      ],
    });
    return !error;
  } catch {
    return false;
  }
}

export async function sendWelcomeEmail(to: string, name: string): Promise<boolean> {
  const { key, from, brand, appBase } = await emailContext();
  if (!canSendTransactionalEmail(key, from)) return false;
  try {
    const resend = new Resend(key!);
    const { error } = await resend.emails.send({
      from,
      to,
      subject: `Welcome to ${brand}!`,
      html: `
        <div style="max-width:480px;margin:40px auto;padding:32px;font-family:sans-serif;">
          <h2 style="color:#1e293b;">Welcome to ${brand}!</h2>
          <p style="color:#475569;line-height:1.6;">Hi <strong>${name}</strong>, thanks for joining ${brand}! We're excited to help you manage your social media presence.</p>
          ${ctaButton(appBase, "/dashboard", "Get started")}
        </div>
      `,
    });
    return !error;
  } catch {
    return false;
  }
}
