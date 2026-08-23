/**
 * Notification helpers (email via Brevo or Plunk when configured).
 */
import { sendTransactionalEmail, emailWrapper, emailHeading, emailParagraph, emailAlertBox, resolveMailerConfig } from "@sabuji/shared";
import { resolveSetting } from "./platform-settings";
import { sendActionEmail } from "./send-action-email";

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

  const mailer = await resolveMailerConfig(resolveSetting);
  if (!mailer.ready) return;

  const safeError = params.error.replace(/[<>&]/g, (c) =>
    c === "<" ? "&lt;" : c === ">" ? "&gt;" : "&amp;"
  );

  const content = [
    emailHeading("Publish failed"),
    emailParagraph(`A content item failed to publish for client <strong>${params.clientId}</strong>.`),
    emailAlertBox(`<strong>Error:</strong> ${safeError}`, "error"),
    emailParagraph(`<strong>Content ID:</strong> ${params.contentItemId}<br/><strong>Connection:</strong> ${params.connectionId}`),
  ].join("");

  const result = await sendTransactionalEmail(mailer, {
    to: params.recipientEmails,
    subject: `${mailer.brand}: Publish failed`,
    html: emailWrapper(content, { brand: mailer.brand, preheader: "A post failed to publish" }),
  });
  if (!result.ok) console.error("[notify] email error:", result.error);
}
