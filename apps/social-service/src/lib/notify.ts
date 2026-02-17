/**
 * Notification helpers. Extend with Resend or other provider for email.
 * For now logs only; set NOTIFY_EMAIL_FROM and RESEND_API_KEY to send email.
 */

export async function notifyPublishFailed(params: {
  clientId: string;
  contentItemId: string;
  connectionId: string;
  error: string;
  recipientEmails?: string[];
}): Promise<void> {
  console.error("[notify] Publish failed:", params);
  const from = process.env.NOTIFY_EMAIL_FROM?.trim();
  if (process.env.RESEND_API_KEY && from && params.recipientEmails?.length) {
    try {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        },
        body: JSON.stringify({
          from,
          to: params.recipientEmails,
          subject: "Sabuji: Publish failed",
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
  const from = process.env.NOTIFY_EMAIL_FROM?.trim();
  if (process.env.RESEND_API_KEY && from && params.recipientEmails?.length) {
    try {
      await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        },
        body: JSON.stringify({
          from,
          to: params.recipientEmails,
          subject: "Sabuji: Approval requested",
          text: `Approval requested for ${params.type} (client ${params.clientId}) by ${params.requestedBy}.`,
        }),
      });
    } catch (_) {}
  }
}
