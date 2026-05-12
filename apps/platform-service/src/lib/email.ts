import { defaultTransactionalFromHeader, sendPlunkTransactional, emailWrapper, emailHeading, emailParagraph, emailMutedText, ctaButton } from "@sabuji/shared";
import { resolveSetting } from "./resolve-setting";

const NEUTRAL_DEFAULT_FROM = defaultTransactionalFromHeader();
const NEUTRAL_DEFAULT_BRAND =
  process.env.NEUTRAL_PLATFORM_NAME?.trim() || process.env.DEFAULT_PLATFORM_NAME?.trim() || "Your workspace";

export async function sendAgencyInviteEmail(to: string, inviteLink: string, agencyName: string): Promise<boolean> {
  const [plunkKey, plunkBaseUrl, fromEmail, platformName] = await Promise.all([
    resolveSetting("PLUNK_API_KEY"),
    resolveSetting("PLUNK_API_BASE_URL"),
    resolveSetting("EMAIL_FROM"),
    resolveSetting("PLATFORM_NAME"),
  ]);
  const key = plunkKey?.trim() ?? null;
  const baseUrl = plunkBaseUrl?.trim() || undefined;
  const from = fromEmail || process.env.EMAIL_FROM || NEUTRAL_DEFAULT_FROM;
  const brand = platformName || NEUTRAL_DEFAULT_BRAND;

  if (!key) {
    if (process.env.NODE_ENV === "production") console.warn("PLUNK_API_KEY not set; skipping agency invite email");
    return false;
  }
  if (!from?.trim()) {
    if (process.env.NODE_ENV === "production") console.error("EMAIL_FROM / NEUTRAL_EMAIL_FROM not configured; cannot send agency invite email");
    return false;
  }

  const content = [
    emailHeading("You've been invited!"),
    emailParagraph(`You've been invited to join <strong>${agencyName}</strong> on ${brand}. Click below to accept.`),
    `<div style="margin:24px 0;">${ctaButton(inviteLink, "Accept invite")}</div>`,
    emailMutedText("This link expires in 7 days."),
  ].join("");

  const result = await sendPlunkTransactional({
    apiKey: key,
    baseUrl,
    from,
    fromName: brand,
    to,
    subject: `You're invited to ${agencyName} on ${brand}`,
    html: emailWrapper(content, { brand, preheader: `Join ${agencyName} on ${brand}` }),
  });
  if (!result.ok) console.error("[email] Plunk error:", result.error);
  return result.ok;
}
