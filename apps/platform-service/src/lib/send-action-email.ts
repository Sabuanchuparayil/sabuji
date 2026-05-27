import {
  defaultTransactionalFromHeader,
  publicAppOrigin,
  renderActionEmail,
  sendPlunkTransactional,
  type ActionEmailSlug,
} from "@sabuji/shared";
import { resolveSetting } from "./resolve-setting";
import { prisma } from "./db";

const NEUTRAL_DEFAULT_FROM = defaultTransactionalFromHeader();
const NEUTRAL_DEFAULT_BRAND =
  process.env.NEUTRAL_PLATFORM_NAME?.trim() || process.env.DEFAULT_PLATFORM_NAME?.trim() || "Sabuji";

async function emailContext(): Promise<{
  key: string | null;
  baseUrl: string | undefined;
  from: string;
  brand: string;
}> {
  const [plunkKey, plunkBaseUrl, fromEmail, platformName] = await Promise.all([
    resolveSetting("PLUNK_API_KEY"),
    resolveSetting("PLUNK_API_BASE_URL"),
    resolveSetting("EMAIL_FROM"),
    resolveSetting("PLATFORM_NAME"),
  ]);
  return {
    key: plunkKey?.trim() ?? null,
    baseUrl: plunkBaseUrl?.trim() || undefined,
    from: fromEmail || process.env.EMAIL_FROM || NEUTRAL_DEFAULT_FROM,
    brand: platformName || NEUTRAL_DEFAULT_BRAND,
  };
}

export type SendActionEmailInput = {
  slug: ActionEmailSlug | string;
  to: string | string[];
  variables: Record<string, string>;
};

/** Fetch template from DB, render placeholders, send via Plunk. */
export async function sendActionEmail(input: SendActionEmailInput): Promise<boolean> {
  const row = await prisma.emailTemplate.findUnique({ where: { slug: input.slug } });
  if (!row || !row.enabled) return false;

  const { key, baseUrl, from, brand } = await emailContext();
  if (!key?.trim() || !from?.trim()) {
    if (process.env.NODE_ENV === "production") {
      console.warn("[send-action-email] PLUNK_API_KEY or EMAIL_FROM missing");
    }
    return false;
  }

  const vars = { brand, ...input.variables };
  const subject = renderActionEmail(row.subject, vars);
  const html = renderActionEmail(row.htmlBody, vars);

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

export function appBaseUrl(): string {
  const configured =
    (process.env.BASE_URL || process.env.NEXT_PUBLIC_APP_URL || publicAppOrigin())?.replace(/\/$/, "") || "";
  return configured && !configured.includes("railway.app") && !configured.includes("railway.internal")
    ? configured
    : publicAppOrigin();
}
