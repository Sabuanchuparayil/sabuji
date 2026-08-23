import {
  renderActionEmail,
  resolveMailerConfig,
  sendTransactionalEmail,
  type ActionEmailSlug,
} from "@sabuji/shared";
import { resolveSetting } from "./platform-settings";
import { internalFetch } from "./internal-fetch";

type EmailTemplateRow = {
  subject: string;
  htmlBody: string;
  enabled: boolean;
};

async function fetchEmailTemplate(slug: string): Promise<EmailTemplateRow | null> {
  const platformUrl = process.env.PLATFORM_SERVICE_URL?.trim();
  if (!platformUrl) return null;
  try {
    const res = await internalFetch(
      `${platformUrl.replace(/\/$/, "")}/internal/email-template/${encodeURIComponent(slug)}`
    );
    if (!res.ok) return null;
    return (await res.json()) as EmailTemplateRow;
  } catch {
    return null;
  }
}

export type SendActionEmailInput = {
  slug: ActionEmailSlug | string;
  to: string | string[];
  variables: Record<string, string>;
};

/**
 * Fetch template from platform-service DB, render placeholders, send via Brevo or Plunk.
 * Returns true if sent, false if template missing/disabled or send config missing.
 */
export async function sendActionEmail(input: SendActionEmailInput): Promise<boolean> {
  const template = await fetchEmailTemplate(input.slug);
  if (!template || !template.enabled) return false;

  const mailer = await resolveMailerConfig(resolveSetting);
  if (!mailer.ready) {
    if (process.env.NODE_ENV === "production") {
      console.warn("[send-action-email] mailer not configured:", mailer.missing.join(", "));
    }
    return false;
  }

  const vars = { brand: mailer.brand, ...input.variables };
  const subject = renderActionEmail(template.subject, vars);
  const html = renderActionEmail(template.htmlBody, vars);

  const result = await sendTransactionalEmail(mailer, { to: input.to, subject, html });
  if (!result.ok) console.error("[send-action-email] send error:", result.error);
  return result.ok;
}
