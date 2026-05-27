import {
  defaultTransactionalFromHeader,
  renderActionEmail,
  sendPlunkTransactional,
  type ActionEmailSlug,
} from "@sabuji/shared";
import { resolveSetting } from "./platform-settings";
import { internalFetch } from "./internal-fetch";

const NEUTRAL_DEFAULT_FROM = defaultTransactionalFromHeader();
const NEUTRAL_DEFAULT_BRAND =
  process.env.NEUTRAL_PLATFORM_NAME?.trim() || process.env.DEFAULT_PLATFORM_NAME?.trim() || "Sabuji";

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
 * Fetch template from platform-service DB, render placeholders, send via Plunk.
 * Returns true if sent, false if template missing/disabled or send config missing.
 */
export async function sendActionEmail(input: SendActionEmailInput): Promise<boolean> {
  const template = await fetchEmailTemplate(input.slug);
  if (!template || !template.enabled) return false;

  const [plunkKey, plunkBaseUrl, fromEmail, platformName] = await Promise.all([
    resolveSetting("PLUNK_API_KEY"),
    resolveSetting("PLUNK_API_BASE_URL"),
    resolveSetting("EMAIL_FROM"),
    resolveSetting("PLATFORM_NAME"),
  ]);

  const key = plunkKey?.trim() ?? null;
  const baseUrl = plunkBaseUrl?.trim()?.startsWith("http") ? plunkBaseUrl.trim() : undefined;
  const from = fromEmail || process.env.EMAIL_FROM || NEUTRAL_DEFAULT_FROM;
  const brand = platformName?.trim() || NEUTRAL_DEFAULT_BRAND;

  if (!key || !from?.trim()) {
    if (process.env.NODE_ENV === "production") {
      console.warn("[send-action-email] PLUNK_API_KEY or EMAIL_FROM missing");
    }
    return false;
  }

  const vars = { brand, ...input.variables };
  const subject = renderActionEmail(template.subject, vars);
  const html = renderActionEmail(template.htmlBody, vars);

  const result = await sendPlunkTransactional({
    apiKey: key,
    baseUrl,
    from,
    fromName: brand,
    to: input.to,
    subject,
    html,
  });
  if (!result.ok) console.error("[send-action-email] Plunk error:", result.error);
  return result.ok;
}
