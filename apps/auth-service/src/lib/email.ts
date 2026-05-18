import { defaultTransactionalFromHeader, sendPlunkTransactional, emailWrapper, emailHeading, emailParagraph, emailMutedText, ctaButton } from "@sabuji/shared";
import { resolveSetting } from "./platform-settings";

const NEUTRAL_DEFAULT_FROM = defaultTransactionalFromHeader();
const NEUTRAL_DEFAULT_BRAND =
  process.env.NEUTRAL_PLATFORM_NAME?.trim() || process.env.DEFAULT_PLATFORM_NAME?.trim() || "Your workspace";

async function loadEmailConfig() {
  const [plunkKey, plunkBaseUrl, fromEmail, platformName] = await Promise.all([
    resolveSetting("PLUNK_API_KEY"),
    resolveSetting("PLUNK_API_BASE_URL"),
    resolveSetting("EMAIL_FROM"),
    resolveSetting("PLATFORM_NAME"),
  ]);

  if (!plunkKey) {
    console.warn("[email] PLUNK_API_KEY not found. Set it in Admin → API Settings or as an environment variable.");
  }
  if (!fromEmail && !process.env.EMAIL_FROM) {
    console.warn("[email] EMAIL_FROM not configured. Set it in Admin → API Settings or as an environment variable.");
  }
  if (plunkKey && process.env.NODE_ENV !== "production") {
    console.log(`[email] Config loaded: key=set, from=${fromEmail || process.env.EMAIL_FROM || NEUTRAL_DEFAULT_FROM}, baseUrl=${plunkBaseUrl || "default (api.useplunk.com)"}`);
  }

  return {
    key: plunkKey?.trim() ?? null,
    baseUrl: plunkBaseUrl?.trim()?.startsWith("http") ? plunkBaseUrl.trim() : undefined,
    from: fromEmail || process.env.EMAIL_FROM || NEUTRAL_DEFAULT_FROM,
    brand: platformName || NEUTRAL_DEFAULT_BRAND,
  };
}

export async function sendMagicLinkEmail(to: string, loginLink: string): Promise<boolean> {
  const { key, baseUrl, from, brand } = await loadEmailConfig();
  if (!key) {
    console.error("[email] Cannot send magic link: PLUNK_API_KEY not set. Configure in Admin → API Settings.");
    return false;
  }
  if (!from?.trim()) {
    console.error("[email] Cannot send magic link: EMAIL_FROM not configured. Set it in Admin → API Settings.");
    return false;
  }

  const content = [
    emailHeading(`Sign in to ${brand}`),
    emailParagraph("Click the button below to sign in. This link expires in 15 minutes."),
    `<div style="margin:24px 0;">${ctaButton(loginLink, "Sign in")}</div>`,
    emailMutedText("If you didn't request this, you can safely ignore this email."),
  ].join("");

  const result = await sendPlunkTransactional({
    apiKey: key,
    baseUrl,
    from,
    fromName: brand,
    to,
    subject: `Your ${brand} login link`,
    html: emailWrapper(content, { brand, preheader: "Your sign-in link is ready" }),
  });
  if (!result.ok) {
    console.error(`[email] Magic link email failed: ${result.error} (status: ${result.status}). Check PLUNK_API_KEY and PLUNK_API_BASE_URL match your Plunk account type.`);
  }
  return result.ok;
}

export async function sendPasswordResetEmail(to: string, resetLink: string): Promise<boolean> {
  const { key, baseUrl, from, brand } = await loadEmailConfig();
  if (!key) {
    console.error("[email] Cannot send password reset: PLUNK_API_KEY not set. Configure in Admin → API Settings.");
    return false;
  }
  if (!from?.trim()) {
    console.error("[email] Cannot send password reset: EMAIL_FROM not configured. Set it in Admin → API Settings.");
    return false;
  }

  const content = [
    emailHeading("Reset your password"),
    emailParagraph("We received a request to reset your password. Click the link below. This link expires in 1 hour."),
    `<div style="margin:24px 0;">${ctaButton(resetLink, "Reset password")}</div>`,
    emailMutedText("If you didn't request this, ignore this email."),
  ].join("");

  const result = await sendPlunkTransactional({
    apiKey: key,
    baseUrl,
    from,
    fromName: brand,
    to,
    subject: `Reset your ${brand} password`,
    html: emailWrapper(content, { brand, preheader: "Password reset requested" }),
  });
  if (!result.ok) {
    console.error(`[email] Password reset email failed: ${result.error} (status: ${result.status}). Check PLUNK_API_KEY and PLUNK_API_BASE_URL match your Plunk account type.`);
  }
  return result.ok;
}
