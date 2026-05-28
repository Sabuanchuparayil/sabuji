import {
  defaultTransactionalFromHeader,
  publicAppOrigin,
  renderActionEmail,
  sendBrevoTransactional,
  type ActionEmailSlug,
} from "@sabuji/shared";
import { resolveSetting } from "./resolve-setting";
import { prisma } from "./db";

const NEUTRAL_DEFAULT_FROM = defaultTransactionalFromHeader();
const NEUTRAL_DEFAULT_BRAND =
  process.env.NEUTRAL_PLATFORM_NAME?.trim() || process.env.DEFAULT_PLATFORM_NAME?.trim() || "Sabuji";

async function emailContext(): Promise<{
  key: string | null;
  from: string;
  brand: string;
}> {
  const [brevoKey, fromEmail, platformName] = await Promise.all([
    resolveSetting("BREVO_API_KEY"),
    resolveSetting("EMAIL_FROM"),
    resolveSetting("PLATFORM_NAME"),
  ]);
  return {
    key: brevoKey?.trim() ?? null,
    from: fromEmail || process.env.EMAIL_FROM || NEUTRAL_DEFAULT_FROM,
    brand: platformName || NEUTRAL_DEFAULT_BRAND,
  };
}

export type SendActionEmailInput = {
  slug: ActionEmailSlug | string;
  to: string | string[];
  variables: Record<string, string>;
};

/** Fetch template from DB, render placeholders, send via Brevo. */
export async function sendActionEmail(input: SendActionEmailInput): Promise<boolean> {
  const row = await prisma.emailTemplate.findUnique({ where: { slug: input.slug } });
  if (!row || !row.enabled) return false;

  const { key, from, brand } = await emailContext();
  if (!key?.trim() || !from?.trim()) {
    if (process.env.NODE_ENV === "production") {
      console.warn("[send-action-email] BREVO_API_KEY or EMAIL_FROM missing");
    }
    return false;
  }

  const vars = { brand, ...input.variables };
  const subject = renderActionEmail(row.subject, vars);
  const html = renderActionEmail(row.htmlBody, vars);

  const result = await sendBrevoTransactional({
    apiKey: key,
    from,
    fromName: brand,
    to: input.to,
    subject,
    html,
  });
  if (!result.ok) console.error("[send-action-email] Brevo error:", result.error);
  return result.ok;
}

export function appBaseUrl(): string {
  const configured =
    (process.env.BASE_URL || process.env.NEXT_PUBLIC_APP_URL || publicAppOrigin())?.replace(/\/$/, "") || "";
  return configured && !configured.includes("railway.app") && !configured.includes("railway.internal")
    ? configured
    : publicAppOrigin();
}
