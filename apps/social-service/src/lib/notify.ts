/**
 * Notification helpers (email via Resend when configured).
 */
import { resolveSetting } from "./platform-settings";

const NEUTRAL_DEFAULT_FROM =
  process.env.NEUTRAL_EMAIL_FROM?.trim() ||
  process.env.DEFAULT_EMAIL_FROM?.trim() ||
  "Notifications <noreply@example.com>";
const NEUTRAL_DEFAULT_BRAND =
  process.env.NEUTRAL_PLATFORM_NAME?.trim() || process.env.DEFAULT_PLATFORM_NAME?.trim() || "Your workspace";

export async function notifyPublishFailed(params: {
  clientId: string;
  contentItemId: string;
  connectionId: string;
  error: string;
  recipientEmails?: string[];
}): Promise<void> {
  console.error("[notify] Publish failed:", params);
  const [key, emailFrom, platformName] = await Promise.all([
    resolveSetting("RESEND_API_KEY"),
    resolveSetting("EMAIL_FROM"),
    resolveSetting("PLATFORM_NAME"),
  ]);
  const from =
    process.env.NOTIFY_EMAIL_FROM?.trim() ||
    emailFrom ||
    process.env.EMAIL_FROM?.trim() ||
    NEUTRAL_DEFAULT_FROM;
  const brand = platformName || NEUTRAL_DEFAULT_BRAND;
  if (key && from && params.recipientEmails?.length) {
    try {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${key}`,
        },
        body: JSON.stringify({
          from,
          to: params.recipientEmails,
          subject: `${brand}: Publish failed`,
          text: `Content publish failed for client ${params.clientId}. Error: ${params.error}`,
        }),
      });
      if (!res.ok) console.error("[notify] Resend error:", await res.text());
    } catch (e) {
      console.error("[notify] Send failed:", e);
    }
  }
}

export async function notifyApprovalRequest(params: {
  clientId: string;
  type: string;
  requestedBy: string;
  recipientEmails: string[];
}): Promise<void> {
  console.log("[notify] Approval requested:", params);
  const [key, emailFrom, platformName] = await Promise.all([
    resolveSetting("RESEND_API_KEY"),
    resolveSetting("EMAIL_FROM"),
    resolveSetting("PLATFORM_NAME"),
  ]);
  const from =
    process.env.NOTIFY_EMAIL_FROM?.trim() ||
    emailFrom ||
    process.env.EMAIL_FROM?.trim() ||
    NEUTRAL_DEFAULT_FROM;
  const brand = platformName || NEUTRAL_DEFAULT_BRAND;
  if (key && from && params.recipientEmails?.length) {
    try {
      await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${key}`,
        },
        body: JSON.stringify({
          from,
          to: params.recipientEmails,
          subject: `${brand}: Approval requested`,
          text: `Approval requested for ${params.type} (client ${params.clientId}) by ${params.requestedBy}.`,
        }),
      });
    } catch (_) { /* ignore */ }
  }
}
