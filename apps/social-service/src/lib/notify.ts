/**
 * Notification helpers (email via Plunk when configured).
 */
import { defaultTransactionalFromHeader, sendPlunkTransactional } from "@sabuji/shared";
import { resolveSetting } from "./platform-settings";

const NEUTRAL_DEFAULT_FROM = defaultTransactionalFromHeader();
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
  const [plunkKey, legacyResendKey, plunkBaseUrl, emailFrom, platformName] = await Promise.all([
    resolveSetting("PLUNK_API_KEY"),
    resolveSetting("RESEND_API_KEY"),
    resolveSetting("PLUNK_API_BASE_URL"),
    resolveSetting("EMAIL_FROM"),
    resolveSetting("PLATFORM_NAME"),
  ]);
  const key = (plunkKey || legacyResendKey)?.trim() ?? null;
  const baseUrl = plunkBaseUrl?.trim() || undefined;
  if (legacyResendKey && !plunkKey && process.env.NODE_ENV === "production") {
    console.warn("[notify] RESEND_API_KEY is set but PLUNK_API_KEY is not — set PLUNK_API_KEY (sk_…)");
  }
  const from =
    process.env.NOTIFY_EMAIL_FROM?.trim() ||
    emailFrom ||
    process.env.EMAIL_FROM?.trim() ||
    NEUTRAL_DEFAULT_FROM;
  const brand = platformName || NEUTRAL_DEFAULT_BRAND;
  if (!key || !from || !params.recipientEmails?.length) return;

  const text = `Content publish failed for client ${params.clientId}. Error: ${params.error}`;
  const result = await sendPlunkTransactional({
    apiKey: key,
    baseUrl,
    from,
    fromName: brand,
    to: params.recipientEmails,
    subject: `${brand}: Publish failed`,
    html: `<pre style="font-family:monospace;white-space:pre-wrap;">${text.replace(/[<>&]/g, (c) =>
      c === "<" ? "&lt;" : c === ">" ? "&gt;" : "&amp;"
    )}</pre>`,
  });
  if (!result.ok) console.error("[notify] Plunk error:", result.error);
}
