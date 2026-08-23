import {
  publicAppOrigin,
  renderActionEmail,
  resolveMailerConfig,
  sendTransactionalEmail,
  type ActionEmailSlug,
} from "@sabuji/shared";
import { resolveSetting } from "./resolve-setting";
import { prisma } from "./db";

export type SendActionEmailInput = {
  slug: ActionEmailSlug | string;
  to: string | string[];
  variables: Record<string, string>;
};

/** Fetch template from DB, render placeholders, send via Brevo or Plunk. */
export async function sendActionEmail(input: SendActionEmailInput): Promise<boolean> {
  const row = await prisma.emailTemplate.findUnique({ where: { slug: input.slug } });
  if (!row || !row.enabled) return false;

  const mailer = await resolveMailerConfig(resolveSetting);
  if (!mailer.ready) {
    if (process.env.NODE_ENV === "production") {
      console.warn("[send-action-email] mailer not configured:", mailer.missing.join(", "));
    }
    return false;
  }

  const vars = { brand: mailer.brand, ...input.variables };
  const subject = renderActionEmail(row.subject, vars);
  const html = renderActionEmail(row.htmlBody, vars);

  const result = await sendTransactionalEmail(mailer, { to: input.to, subject, html });
  if (!result.ok) console.error("[send-action-email] send error:", result.error);
  return result.ok;
}

export function appBaseUrl(): string {
  const configured =
    (process.env.BASE_URL || process.env.NEXT_PUBLIC_APP_URL || publicAppOrigin())?.replace(/\/$/, "") || "";
  return configured && !configured.includes("railway.app") && !configured.includes("railway.internal")
    ? configured
    : publicAppOrigin();
}
