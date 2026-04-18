import { defaultTransactionalFromHeader, publicAppOrigin, sendPlunkTransactional } from "@sabuji/shared";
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
  baseUrl: string | undefined;
  from: string;
  brand: string;
  appBase: string;
}> {
  const [plunkKey, legacyResendKey, plunkBaseUrl, fromEmail, platformName, appUrlSetting] = await Promise.all([
    resolveSetting("PLUNK_API_KEY"),
    resolveSetting("RESEND_API_KEY"),
    resolveSetting("PLUNK_API_BASE_URL"),
    resolveSetting("EMAIL_FROM"),
    resolveSetting("PLATFORM_NAME"),
    resolveSetting("APP_URL"),
  ]);
  const key = (plunkKey || legacyResendKey)?.trim() ?? null;
  if (legacyResendKey && !plunkKey && process.env.NODE_ENV === "production") {
    console.warn("[email] RESEND_API_KEY is set but PLUNK_API_KEY is not — set PLUNK_API_KEY (sk_…)");
  }
  const configured =
    (appUrlSetting ||
      process.env.BASE_URL ||
      process.env.PORTAL_BASE_URL ||
      process.env.NEXT_PUBLIC_APP_URL)?.replace(/\/$/, "") || "";
  const appBase =
    configured && !configured.includes("railway.app") ? configured : publicAppOrigin();
  return {
    key,
    baseUrl: plunkBaseUrl?.trim() || undefined,
    from: fromEmail || process.env.EMAIL_FROM || NEUTRAL_DEFAULT_FROM,
    brand: platformName || NEUTRAL_DEFAULT_BRAND,
    appBase,
  };
}

async function sendVia(
  key: string,
  baseUrl: string | undefined,
  from: string,
  brand: string,
  to: string | string[],
  subject: string,
  html: string
): Promise<boolean> {
  const result = await sendPlunkTransactional({
    apiKey: key,
    baseUrl,
    from,
    fromName: brand,
    to,
    subject,
    html,
  });
  if (!result.ok) console.error("[email] Plunk error:", result.error);
  return result.ok;
}

export async function sendApprovalRequestEmail(to: string[], clientName: string, contentType: string): Promise<boolean> {
  const { key, baseUrl, from, brand, appBase } = await emailContext();
  if (!canSendTransactionalEmail(key, from) || to.length === 0) return false;
  return sendVia(
    key!,
    baseUrl,
    from,
    brand,
    to,
    `${brand}: Approval requested for ${clientName}`,
    `
      <div style="max-width:480px;margin:40px auto;padding:32px;font-family:sans-serif;">
        <h2 style="color:#1e293b;">Approval requested</h2>
        <p style="color:#475569;line-height:1.6;">Your team has requested approval for <strong>${contentType}</strong> for <strong>${clientName}</strong>. Please log in to the portal to review and approve.</p>
        ${ctaButton(appBase, "/portal", "Review in portal")}
      </div>
    `
  );
}

export async function sendStrategyReadyEmail(to: string[], clientName: string): Promise<boolean> {
  const { key, baseUrl, from, brand, appBase } = await emailContext();
  if (!canSendTransactionalEmail(key, from) || to.length === 0) return false;
  return sendVia(
    key!,
    baseUrl,
    from,
    brand,
    to,
    `${brand}: Strategy ready for ${clientName}`,
    `
      <div style="max-width:480px;margin:40px auto;padding:32px;font-family:sans-serif;">
        <h2 style="color:#1e293b;">Strategy ready</h2>
        <p style="color:#475569;line-height:1.6;">Your marketing strategy for <strong>${clientName}</strong> is ready. Log in to the portal to view it.</p>
        ${ctaButton(appBase, "/portal", "View portal")}
      </div>
    `
  );
}

export async function sendClientInviteEmail(to: string, inviteLink: string, clientName: string): Promise<boolean> {
  const { key, baseUrl, from, brand } = await emailContext();
  if (!key?.trim()) {
    if (process.env.NODE_ENV === "production") console.warn("PLUNK_API_KEY not set; skipping client invite email");
    return false;
  }
  if (!from?.trim()) {
    if (process.env.NODE_ENV === "production") console.error("EMAIL_FROM / NEUTRAL_EMAIL_FROM not configured; cannot send client invite email");
    return false;
  }
  return sendVia(
    key,
    baseUrl,
    from,
    brand,
    to,
    `You're invited to ${clientName} on ${brand}`,
    `
      <div style="max-width:480px;margin:40px auto;padding:32px;font-family:sans-serif;">
        <h2 style="color:#1e293b;">You've been invited!</h2>
        <p style="color:#475569;line-height:1.6;">You've been invited to join <strong>${clientName}</strong> on ${brand}. Click below to accept and access the brand portal.</p>
        <a href="${inviteLink}" style="${CTA_BTN_STYLE}">Accept invite</a>
        <p style="color:#94a3b8;font-size:12px;">This link expires in 7 days.</p>
      </div>
    `
  );
}

export async function sendContentScheduledEmail(to: string[], clientName: string, contentCount: number, scheduledDate: string): Promise<boolean> {
  const { key, baseUrl, from, brand, appBase } = await emailContext();
  if (!canSendTransactionalEmail(key, from) || to.length === 0) return false;
  return sendVia(
    key!,
    baseUrl,
    from,
    brand,
    to,
    `${brand}: Content scheduled for ${clientName}`,
    `
      <div style="max-width:480px;margin:40px auto;padding:32px;font-family:sans-serif;">
        <h2 style="color:#1e293b;">Content scheduled</h2>
        <p style="color:#475569;line-height:1.6;"><strong>${contentCount}</strong> content item${contentCount === 1 ? "" : "s"} have been scheduled for <strong>${clientName}</strong> on <strong>${scheduledDate}</strong>.</p>
        ${ctaButton(appBase, "/portal", "View schedule")}
      </div>
    `
  );
}

export async function sendApprovalDecisionEmail(to: string[], clientName: string, decision: "approved" | "rejected", contentType: string): Promise<boolean> {
  const { key, baseUrl, from, brand, appBase } = await emailContext();
  if (!canSendTransactionalEmail(key, from) || to.length === 0) return false;
  const label = decision === "approved" ? "Approved" : "Rejected";
  return sendVia(
    key!,
    baseUrl,
    from,
    brand,
    to,
    `${brand}: ${contentType} ${decision} for ${clientName}`,
    `
      <div style="max-width:480px;margin:40px auto;padding:32px;font-family:sans-serif;">
        <h2 style="color:#1e293b;">${contentType} ${label}</h2>
        <p style="color:#475569;line-height:1.6;">The <strong>${contentType}</strong> for <strong>${clientName}</strong> has been <strong>${decision}</strong>.</p>
        ${ctaButton(appBase, "/portal", "View in portal")}
      </div>
    `
  );
}

export async function sendCompetitorAlertEmail(to: string[], clientName: string, alertCount: number): Promise<boolean> {
  const { key, baseUrl, from, brand, appBase } = await emailContext();
  if (!canSendTransactionalEmail(key, from) || to.length === 0) return false;
  return sendVia(
    key!,
    baseUrl,
    from,
    brand,
    to,
    `${brand}: ${alertCount} competitor alert${alertCount === 1 ? "" : "s"} for ${clientName}`,
    `
      <div style="max-width:480px;margin:40px auto;padding:32px;font-family:sans-serif;">
        <h2 style="color:#1e293b;">Competitor alerts</h2>
        <p style="color:#475569;line-height:1.6;">There are <strong>${alertCount}</strong> new competitor alert${alertCount === 1 ? "" : "s"} for <strong>${clientName}</strong>. Review them to stay ahead of the competition.</p>
        ${ctaButton(appBase, "/portal", "View alerts")}
      </div>
    `
  );
}

export async function sendCreditLowEmail(to: string[], agencyName: string, creditsRemaining: number): Promise<boolean> {
  const { key, baseUrl, from, brand, appBase } = await emailContext();
  if (!canSendTransactionalEmail(key, from) || to.length === 0) return false;
  return sendVia(
    key!,
    baseUrl,
    from,
    brand,
    to,
    `${brand}: Credits running low`,
    `
      <div style="max-width:480px;margin:40px auto;padding:32px;font-family:sans-serif;">
        <h2 style="color:#1e293b;">Credits running low</h2>
        <p style="color:#475569;line-height:1.6;"><strong>${agencyName}</strong> has only <strong>${creditsRemaining}</strong> credit${creditsRemaining === 1 ? "" : "s"} remaining. Top up to avoid service interruptions.</p>
        ${ctaButton(appBase, "/dashboard/usage", "Top up credits")}
      </div>
    `
  );
}

export async function sendPublishFailedEmail(to: string[], clientName: string, platform: string, error: string): Promise<boolean> {
  const { key, baseUrl, from, brand, appBase } = await emailContext();
  if (!canSendTransactionalEmail(key, from) || to.length === 0) return false;
  return sendVia(
    key!,
    baseUrl,
    from,
    brand,
    to,
    `${brand}: Publish failed on ${platform}`,
    `
      <div style="max-width:480px;margin:40px auto;padding:32px;font-family:sans-serif;">
        <h2 style="color:#1e293b;">Publish failed</h2>
        <p style="color:#475569;line-height:1.6;">A post for <strong>${clientName}</strong> failed to publish on <strong>${platform}</strong>.</p>
        <p style="color:#475569;line-height:1.6;">Error: <em>${escHtml(error)}</em></p>
        ${ctaButton(appBase, "/portal", "View details")}
      </div>
    `
  );
}

export async function sendWeeklyDigestEmail(to: string[], agencyName: string, stats: { published: number; engagement: number; newAlerts: number; pendingApprovals: number }): Promise<boolean> {
  const { key, baseUrl, from, brand, appBase } = await emailContext();
  if (!canSendTransactionalEmail(key, from) || to.length === 0) return false;
  return sendVia(
    key!,
    baseUrl,
    from,
    brand,
    to,
    `${brand}: Weekly digest for ${agencyName}`,
    `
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
    `
  );
}

/**
 * Scheduled executive report. Plunk's transactional API has no attachment support
 * (unlike Resend), so the report HTML is inlined directly in the email body. The
 * report is already styled standalone HTML, so it renders cleanly when the body
 * is delivered as the message body.
 */
export async function sendScheduledReportEmail(
  to: string[],
  clientName: string,
  reportHtml: string,
  periodStart: Date,
  periodEnd: Date
): Promise<boolean> {
  const { key, baseUrl, from, brand, appBase } = await emailContext();
  if (!canSendTransactionalEmail(key, from) || to.length === 0) return false;
  const startStr = periodStart.toLocaleDateString("en-US", { dateStyle: "medium" });
  const endStr = periodEnd.toLocaleDateString("en-US", { dateStyle: "medium" });
  const intro = `
    <div style="max-width:560px;margin:0 auto;padding:24px;font-family:sans-serif;">
      <p style="color:#334155;line-height:1.6;">Your scheduled performance report for <strong>${escHtml(clientName)}</strong> (${escHtml(startStr)} – ${escHtml(endStr)}) is below.</p>
      ${ctaButton(appBase, "/dashboard", "Open dashboard")}
    </div>
    <hr style="border:none;border-top:1px solid #e2e8f0;margin:24px 0;" />
  `;
  return sendVia(
    key!,
    baseUrl,
    from,
    brand,
    to,
    `${brand}: Performance report — ${clientName} (${startStr} – ${endStr})`,
    intro + reportHtml
  );
}

export async function sendWelcomeEmail(to: string, name: string): Promise<boolean> {
  const { key, baseUrl, from, brand, appBase } = await emailContext();
  if (!canSendTransactionalEmail(key, from)) return false;
  return sendVia(
    key!,
    baseUrl,
    from,
    brand,
    to,
    `Welcome to ${brand}!`,
    `
      <div style="max-width:480px;margin:40px auto;padding:32px;font-family:sans-serif;">
        <h2 style="color:#1e293b;">Welcome to ${brand}!</h2>
        <p style="color:#475569;line-height:1.6;">Hi <strong>${escHtml(name)}</strong>, thanks for joining ${brand}! We're excited to help you manage your social media presence.</p>
        ${ctaButton(appBase, "/dashboard", "Get started")}
      </div>
    `
  );
}
