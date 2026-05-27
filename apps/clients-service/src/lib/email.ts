import { defaultTransactionalFromHeader, publicAppOrigin, sendPlunkTransactional, emailWrapper, emailHeading, emailParagraph, emailMutedText, emailStatsTable, emailDivider, ctaButton } from "@sabuji/shared";
import { resolveSetting } from "./platform-settings";
import { sendActionEmail } from "./send-action-email";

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

async function emailContext(): Promise<{
  key: string | null;
  baseUrl: string | undefined;
  from: string;
  brand: string;
  appBase: string;
}> {
  const [plunkKey, plunkBaseUrl, fromEmail, platformName, appUrlSetting] = await Promise.all([
    resolveSetting("PLUNK_API_KEY"),
    resolveSetting("PLUNK_API_BASE_URL"),
    resolveSetting("EMAIL_FROM"),
    resolveSetting("PLATFORM_NAME"),
    resolveSetting("APP_URL"),
  ]);
  const key = plunkKey?.trim() ?? null;
  const configured =
    (appUrlSetting ||
      process.env.BASE_URL ||
      process.env.PORTAL_BASE_URL ||
      process.env.NEXT_PUBLIC_APP_URL)?.replace(/\/$/, "") || "";
  const appBase =
    configured && !configured.includes("railway.app") && !configured.includes("railway.internal")
      ? configured
      : publicAppOrigin();
  return {
    key,
    baseUrl: plunkBaseUrl?.trim() || undefined,
    from: fromEmail || process.env.EMAIL_FROM || NEUTRAL_DEFAULT_FROM,
    brand: platformName || NEUTRAL_DEFAULT_BRAND,
    appBase,
  };
}

function buildAppLink(appBase: string, path: string): string {
  const b = appBase.replace(/\/$/, "");
  if (!b) return "#";
  return `${b}${path.startsWith("/") ? path : `/${path}`}`;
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
  if (to.length === 0) return false;
  const { appBase } = await emailContext();
  const portalUrl = buildAppLink(appBase, "/portal");
  const sent = await sendActionEmail({
    slug: "approval_request",
    to,
    variables: { clientName, contentType, portalUrl },
  }).catch(() => false);
  if (sent) return true;

  const { key, baseUrl, from, brand } = await emailContext();
  if (!canSendTransactionalEmail(key, from)) return false;

  const content = [
    emailHeading("Approval requested"),
    emailParagraph(`Your team has requested approval for <strong>${escHtml(contentType)}</strong> for <strong>${escHtml(clientName)}</strong>. Please log in to the portal to review and approve.`),
    `<div style="margin:24px 0;">${ctaButton(portalUrl, "Review in portal")}</div>`,
  ].join("");

  return sendVia(key!, baseUrl, from, brand, to, `${brand}: Approval requested for ${clientName}`, emailWrapper(content, { brand, appUrl: appBase, preheader: `Approval needed for ${clientName}` }));
}

export async function sendStrategyReadyEmail(to: string[], clientName: string): Promise<boolean> {
  const { key, baseUrl, from, brand, appBase } = await emailContext();
  if (!canSendTransactionalEmail(key, from) || to.length === 0) return false;

  const content = [
    emailHeading("Strategy ready"),
    emailParagraph(`Your marketing strategy for <strong>${escHtml(clientName)}</strong> is ready. Log in to the portal to view it.`),
    `<div style="margin:24px 0;">${ctaButton(buildAppLink(appBase, "/portal"), "View portal")}</div>`,
  ].join("");

  return sendVia(key!, baseUrl, from, brand, to, `${brand}: Strategy ready for ${clientName}`, emailWrapper(content, { brand, appUrl: appBase, preheader: `Strategy ready for ${clientName}` }));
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

  const content = [
    emailHeading("You've been invited!"),
    emailParagraph(`You've been invited to join <strong>${escHtml(clientName)}</strong> on ${brand}. Click below to accept and access the brand portal.`),
    `<div style="margin:24px 0;">${ctaButton(inviteLink, "Accept invite")}</div>`,
    emailMutedText("This link expires in 7 days."),
  ].join("");

  return sendVia(key, baseUrl, from, brand, to, `You're invited to ${clientName} on ${brand}`, emailWrapper(content, { brand, preheader: `Join ${clientName} on ${brand}` }));
}

export async function sendContentScheduledEmail(to: string[], clientName: string, contentCount: number, scheduledDate: string): Promise<boolean> {
  const { key, baseUrl, from, brand, appBase } = await emailContext();
  if (!canSendTransactionalEmail(key, from) || to.length === 0) return false;

  const content = [
    emailHeading("Content scheduled"),
    emailParagraph(`<strong>${contentCount}</strong> content item${contentCount === 1 ? "" : "s"} have been scheduled for <strong>${escHtml(clientName)}</strong> on <strong>${escHtml(scheduledDate)}</strong>.`),
    `<div style="margin:24px 0;">${ctaButton(buildAppLink(appBase, "/portal"), "View schedule")}</div>`,
  ].join("");

  return sendVia(key!, baseUrl, from, brand, to, `${brand}: Content scheduled for ${clientName}`, emailWrapper(content, { brand, appUrl: appBase, preheader: `${contentCount} items scheduled for ${clientName}` }));
}

export async function sendApprovalDecisionEmail(to: string[], clientName: string, decision: "approved" | "rejected", contentType: string): Promise<boolean> {
  if (to.length === 0) return false;
  const { appBase } = await emailContext();
  const portalUrl = buildAppLink(appBase, "/portal");
  const sent = await sendActionEmail({
    slug: "approval_decision",
    to,
    variables: { clientName, contentType, decision, portalUrl },
  }).catch(() => false);
  if (sent) return true;

  const { key, baseUrl, from, brand } = await emailContext();
  if (!canSendTransactionalEmail(key, from)) return false;
  const label = decision === "approved" ? "Approved" : "Rejected";

  const content = [
    emailHeading(`${escHtml(contentType)} ${label}`),
    emailParagraph(`The <strong>${escHtml(contentType)}</strong> for <strong>${escHtml(clientName)}</strong> has been <strong>${decision}</strong>.`),
    `<div style="margin:24px 0;">${ctaButton(portalUrl, "View in portal")}</div>`,
  ].join("");

  return sendVia(key!, baseUrl, from, brand, to, `${brand}: ${contentType} ${decision} for ${clientName}`, emailWrapper(content, { brand, appUrl: appBase, preheader: `${contentType} ${decision}` }));
}

export async function sendCompetitorAlertEmail(to: string[], clientName: string, alertCount: number): Promise<boolean> {
  const { key, baseUrl, from, brand, appBase } = await emailContext();
  if (!canSendTransactionalEmail(key, from) || to.length === 0) return false;

  const content = [
    emailHeading("Competitor alerts"),
    emailParagraph(`There are <strong>${alertCount}</strong> new competitor alert${alertCount === 1 ? "" : "s"} for <strong>${escHtml(clientName)}</strong>. Review them to stay ahead of the competition.`),
    `<div style="margin:24px 0;">${ctaButton(buildAppLink(appBase, "/portal"), "View alerts")}</div>`,
  ].join("");

  return sendVia(key!, baseUrl, from, brand, to, `${brand}: ${alertCount} competitor alert${alertCount === 1 ? "" : "s"} for ${clientName}`, emailWrapper(content, { brand, appUrl: appBase, preheader: `${alertCount} new alerts for ${clientName}` }));
}

export async function sendCreditLowEmail(to: string[], agencyName: string, creditsRemaining: number): Promise<boolean> {
  const { key, baseUrl, from, brand, appBase } = await emailContext();
  if (!canSendTransactionalEmail(key, from) || to.length === 0) return false;

  const content = [
    emailHeading("Credits running low"),
    emailParagraph(`<strong>${escHtml(agencyName)}</strong> has only <strong>${creditsRemaining}</strong> credit${creditsRemaining === 1 ? "" : "s"} remaining. Top up to avoid service interruptions.`),
    `<div style="margin:24px 0;">${ctaButton(buildAppLink(appBase, "/dashboard/usage"), "Top up credits")}</div>`,
  ].join("");

  return sendVia(key!, baseUrl, from, brand, to, `${brand}: Credits running low`, emailWrapper(content, { brand, appUrl: appBase, preheader: `Only ${creditsRemaining} credits remaining` }));
}

export async function sendPublishFailedEmail(to: string[], clientName: string, platform: string, error: string): Promise<boolean> {
  if (to.length === 0) return false;
  const { appBase } = await emailContext();
  const dashboardUrl = buildAppLink(appBase, "/portal");
  const sent = await sendActionEmail({
    slug: "publish_failed",
    to,
    variables: { clientName, platform, error, dashboardUrl },
  }).catch(() => false);
  if (sent) return true;

  const { key, baseUrl, from, brand } = await emailContext();
  if (!canSendTransactionalEmail(key, from)) return false;

  const content = [
    emailHeading("Publish failed"),
    emailParagraph(`A post for <strong>${escHtml(clientName)}</strong> failed to publish on <strong>${escHtml(platform)}</strong>.`),
    emailParagraph(`Error: <em>${escHtml(error)}</em>`),
    `<div style="margin:24px 0;">${ctaButton(dashboardUrl, "View details")}</div>`,
  ].join("");

  return sendVia(key!, baseUrl, from, brand, to, `${brand}: Publish failed on ${platform}`, emailWrapper(content, { brand, appUrl: appBase, preheader: `Publish failed on ${platform}` }));
}

export async function sendWeeklyDigestEmail(to: string[], agencyName: string, stats: { published: number; engagement: number; newAlerts: number; pendingApprovals: number }): Promise<boolean> {
  const { key, baseUrl, from, brand, appBase } = await emailContext();
  if (!canSendTransactionalEmail(key, from) || to.length === 0) return false;

  const content = [
    emailHeading("Weekly digest"),
    emailParagraph(`Here's your weekly summary for <strong>${escHtml(agencyName)}</strong>:`),
    emailStatsTable([
      { label: "Published", value: stats.published },
      { label: "Engagement", value: stats.engagement },
      { label: "New alerts", value: stats.newAlerts },
      { label: "Pending approvals", value: stats.pendingApprovals },
    ]),
    `<div style="margin:24px 0;">${ctaButton(buildAppLink(appBase, "/dashboard"), "View dashboard")}</div>`,
  ].join("");

  return sendVia(key!, baseUrl, from, brand, to, `${brand}: Weekly digest for ${agencyName}`, emailWrapper(content, { brand, appUrl: appBase, preheader: `Weekly summary for ${agencyName}` }));
}

/**
 * Scheduled executive report. Plunk's transactional API has no attachment support,
 * so the report HTML is inlined directly in the email body.
 */
export async function sendScheduledReportEmail(
  to: string[],
  clientName: string,
  reportHtml: string,
  periodStart: Date,
  periodEnd: Date
): Promise<boolean> {
  if (to.length === 0) return false;
  const startStr = periodStart.toLocaleDateString("en-US", { dateStyle: "medium" });
  const endStr = periodEnd.toLocaleDateString("en-US", { dateStyle: "medium" });
  const period = `${startStr} – ${endStr}`;
  const { appBase } = await emailContext();
  const dashboardUrl = buildAppLink(appBase, "/dashboard");

  const sent = await sendActionEmail({
    slug: "scheduled_report",
    to,
    variables: { clientName, period, reportHtml, dashboardUrl },
  }).catch(() => false);
  if (sent) return true;

  const { key, baseUrl, from, brand } = await emailContext();
  if (!canSendTransactionalEmail(key, from)) return false;

  const intro = [
    emailParagraph(`Your scheduled performance report for <strong>${escHtml(clientName)}</strong> (${escHtml(startStr)} – ${escHtml(endStr)}) is below.`),
    `<div style="margin:24px 0;">${ctaButton(dashboardUrl, "Open dashboard")}</div>`,
    emailDivider(),
  ].join("");

  return sendVia(
    key!,
    baseUrl,
    from,
    brand,
    to,
    `${brand}: Performance report — ${clientName} (${startStr} – ${endStr})`,
    emailWrapper(intro + reportHtml, { brand, appUrl: appBase, preheader: `Performance report for ${clientName}` })
  );
}

export async function sendWelcomeEmail(to: string, name: string): Promise<boolean> {
  const { key, baseUrl, from, brand, appBase } = await emailContext();
  if (!canSendTransactionalEmail(key, from)) return false;

  const content = [
    emailHeading(`Welcome to ${brand}!`),
    emailParagraph(`Hi <strong>${escHtml(name)}</strong>, thanks for joining ${brand}! We're excited to help you manage your social media presence.`),
    `<div style="margin:24px 0;">${ctaButton(buildAppLink(appBase, "/dashboard"), "Get started")}</div>`,
  ].join("");

  return sendVia(key!, baseUrl, from, brand, to, `Welcome to ${brand}!`, emailWrapper(content, { brand, appUrl: appBase, preheader: `Welcome aboard, ${name}!` }));
}
