import { defaultTransactionalFromHeader, sendPlunkTransactional, emailWrapper, emailHeading, emailParagraph, emailCodeBlock, emailMutedText } from "@sabuji/shared";
import { resolveSetting } from "./platform-settings";
import { sendActionEmail } from "./send-action-email";

export async function sendSignupOtpEmail(to: string, otp: string): Promise<boolean> {
  const sent = await sendActionEmail({
    slug: "signup_otp",
    to,
    variables: { otp },
  }).catch(() => false);
  if (sent) return true;

  const [plunkKey, plunkBaseUrl, fromEmail, platformName] = await Promise.all([
    resolveSetting("PLUNK_API_KEY"),
    resolveSetting("PLUNK_API_BASE_URL"),
    resolveSetting("EMAIL_FROM"),
    resolveSetting("PLATFORM_NAME"),
  ]);
  const key = plunkKey?.trim() ?? null;
  const baseUrl = plunkBaseUrl?.trim()?.startsWith("http") ? plunkBaseUrl.trim() : undefined;
  const from = fromEmail || process.env.EMAIL_FROM || defaultTransactionalFromHeader();
  const brand = platformName?.trim() || process.env.NEUTRAL_PLATFORM_NAME?.trim() || "Sabuji";

  if (!key) {
    if (process.env.NODE_ENV === "production") console.error("PLUNK_API_KEY not set; cannot send OTP email");
    return false;
  }
  if (!from?.trim()) {
    if (process.env.NODE_ENV === "production") console.error("EMAIL_FROM not configured; cannot send OTP email");
    return false;
  }

  const content = [
    emailHeading("Verify your email"),
    emailParagraph("Enter this code to complete your signup:"),
    emailCodeBlock(otp),
    emailMutedText("This code expires in 10 minutes. If you didn't sign up, ignore this email."),
  ].join("");

  const result = await sendPlunkTransactional({
    apiKey: key,
    baseUrl,
    from,
    fromName: brand,
    to,
    subject: `${otp} is your ${brand} verification code`,
    html: emailWrapper(content, { brand, preheader: `${otp} — your verification code` }),
  });
  if (!result.ok) console.error("[email] Plunk OTP error:", result.error);
  return result.ok;
}
