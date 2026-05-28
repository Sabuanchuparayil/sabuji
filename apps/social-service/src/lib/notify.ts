/**
 * Notification helpers (email via Brevo when configured).
 */
import { defaultTransactionalFromHeader, sendBrevoTransactional, emailWrapper, emailHeading, emailParagraph, emailAlertBox } from "@sabuji/shared";
import { resolveSetting } from "./platform-settings";
import { sendActionEmail } from "./send-action-email";

const NEUTRAL_DEFAULT_FROM = defaultTransactionalFromHeader();
const NEUTRAL_DEFAULT_BRAND =
  process.env.NEUTRAL_PLATFORM_NAME?.trim() || process.env.DEFAULT_PLATFORM_NAME?.trim() || "Your workspace";

export async function notifyPublishFailed(params: {
  clientId: string;
  contentItemId: string;
  connectionId: string;
  platform?: string;
  error: string;
  recipientEmails?: string[];
}): Promise<void> {
  console.error("[notify] Publish failed:", params);
  if (!params.recipientEmails?.length) return;

  const sent = await sendActionEmail({
    slug: "publish_failed",
    to: params.recipientEmails,
    variables: {
      clientName: params.clientId,
      platform: params.platform || "unknown",
      error: params.error,
      dashboardUrl: "#",
    },
  }).catch(() => false);
  if (sent) return;

  const [brevoKey, emailFrom, platformName] = await Promise.all([
    resolveSetting("BREVO_API_KEY"),
    resolveSetting("EMAIL_FROM"),
    resolveSetting("PLATFORM_NAME"),
  ]);
  const key = brevoKey?.trim() ?? null;
  const from =
    process.env.NOTIFY_EMAIL_FROM?.trim() ||
    emailFrom ||
    process.env.EMAIL_FROM?.trim() ||
    NEUTRAL_DEFAULT_FROM;
  const brand = platformName || NEUTRAL_DEFAULT_BRAND;
  if (!key || !from) return;

  const safeError = params.error.replace(/[<>&]/g, (c) =>
    c === "<" ? "&lt;" : c === ">" ? "&gt;" : "&amp;"
  );

  const content = [
    emailHeading("Publish failed"),
    emailParagraph(`A content item failed to publish for client <strong>${params.clientId}</strong>.`),
    emailAlertBox(`<strong>Error:</strong> ${safeError}`, "error"),
    emailParagraph(`<strong>Content ID:</strong> ${params.contentItemId}<br/><strong>Connection:</strong> ${params.connectionId}`),
  ].join("");

  const result = await sendBrevoTransactional({
    apiKey: key,
    from,
    fromName: brand,
    to: params.recipientEmails,
    subject: `${brand}: Publish failed`,
    html: emailWrapper(content, { brand, preheader: "A post failed to publish" }),
  });
  if (!result.ok) console.error("[notify] Brevo error:", result.error);
}
