import { sendBrevoTransactional, type BrevoSendResult } from "./brevo-email";
import { sendPlunkTransactional } from "./plunk-email";
import { sendResendTransactional } from "./resend-email";
import {
  defaultTransactionalFromHeader,
  sanitizeTransactionalFrom,
} from "./transactional-email-from";

/** Settings the mailer reads via each service's `resolveSetting`. */
export const TRANSACTIONAL_MAILER_SETTING_KEYS = [
  "RESEND_API_KEY",
  "BREVO_API_KEY",
  "PLUNK_API_KEY",
  "PLUNK_API_BASE_URL",
  "EMAIL_FROM",
  "NOTIFY_EMAIL_FROM",
  "PLATFORM_NAME",
] as const;

export type SettingResolver = (key: string) => Promise<string | null>;

export type MailerConfig = {
  resendApiKey: string | null;
  brevoApiKey: string | null;
  plunkApiKey: string | null;
  plunkBaseUrl: string | null;
  from: string;
  brand: string;
  ready: boolean;
  missing: string[];
};

export type TransactionalSendInput = {
  to: string | string[];
  subject: string;
  html: string;
  replyTo?: string;
  headers?: Record<string, string>;
};

export type TransactionalSendResult = BrevoSendResult & {
  provider?: "resend" | "brevo" | "plunk";
};

function firstTrimmed(...values: Array<string | null | undefined>): string | null {
  for (const v of values) {
    const t = v?.trim();
    if (t) return t;
  }
  return null;
}

export async function resolveMailerConfig(resolveSetting: SettingResolver): Promise<MailerConfig> {
  const [resendApiKey, brevoApiKey, plunkApiKey, plunkBaseUrl, emailFrom, notifyFrom, platformName] =
    await Promise.all(TRANSACTIONAL_MAILER_SETTING_KEYS.map((k) => resolveSetting(k)));

  const from = sanitizeTransactionalFrom(
    firstTrimmed(
      emailFrom,
      notifyFrom,
      process.env.EMAIL_FROM,
      process.env.NOTIFY_EMAIL_FROM,
      process.env.NEUTRAL_EMAIL_FROM,
      defaultTransactionalFromHeader()
    )
  );
  const brand =
    firstTrimmed(platformName, process.env.NEUTRAL_PLATFORM_NAME, process.env.DEFAULT_PLATFORM_NAME) || "Sabuji";
  const resend = firstTrimmed(resendApiKey, process.env.RESEND_API_KEY);
  const brevo = firstTrimmed(brevoApiKey);
  const plunk = firstTrimmed(plunkApiKey);
  const missing: string[] = [];
  if (!resend && !brevo && !plunk) missing.push("RESEND_API_KEY, BREVO_API_KEY or PLUNK_API_KEY");
  if (!from) missing.push("EMAIL_FROM");

  return {
    resendApiKey: resend,
    brevoApiKey: brevo,
    plunkApiKey: plunk,
    plunkBaseUrl: firstTrimmed(plunkBaseUrl),
    from,
    brand,
    ready: Boolean((resend || brevo || plunk) && from),
    missing,
  };
}

/**
 * Send via Resend when configured, then Brevo, then Plunk.
 * A failed provider falls through to the next configured one.
 */
export async function sendTransactionalEmail(
  config: MailerConfig,
  input: TransactionalSendInput
): Promise<TransactionalSendResult> {
  if (!config.from?.trim()) {
    return { ok: false, error: "from address missing", status: 0 };
  }

  const errors: string[] = [];

  if (config.resendApiKey) {
    const resend = await sendResendTransactional({
      apiKey: config.resendApiKey,
      from: config.from,
      fromName: config.brand,
      to: input.to,
      subject: input.subject,
      html: input.html,
      replyTo: input.replyTo,
      headers: input.headers,
    });
    if (resend.ok) return { ...resend, provider: "resend" };
    errors.push(`resend: ${resend.error ?? "failed"}`);
  }

  if (config.brevoApiKey) {
    const brevo = await sendBrevoTransactional({
      apiKey: config.brevoApiKey,
      from: config.from,
      fromName: config.brand,
      to: input.to,
      subject: input.subject,
      html: input.html,
      replyTo: input.replyTo,
      headers: input.headers,
    });
    if (brevo.ok) return { ...brevo, provider: "brevo" };
    errors.push(`brevo: ${brevo.error ?? "failed"}`);
  }

  if (config.plunkApiKey) {
    const plunk = await sendPlunkTransactional({
      apiKey: config.plunkApiKey,
      baseUrl: config.plunkBaseUrl,
      from: config.from,
      fromName: config.brand,
      to: input.to,
      subject: input.subject,
      html: input.html,
      replyTo: input.replyTo,
    });
    if (plunk.ok) return { ...plunk, provider: "plunk" };
    errors.push(`plunk: ${plunk.error ?? "failed"}`);
  }

  if (!config.resendApiKey && !config.brevoApiKey && !config.plunkApiKey) {
    return { ok: false, error: "RESEND_API_KEY, BREVO_API_KEY or PLUNK_API_KEY missing", status: 0 };
  }

  return {
    ok: false,
    error: errors.join("; ") || "email send failed",
    status: 0,
  };
}
