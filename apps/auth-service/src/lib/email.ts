import {
  emailWrapper,
  emailHeading,
  emailParagraph,
  emailMutedText,
  ctaButton,
  resolveMailerConfig,
  sendTransactionalEmail,
} from "@sabuji/shared";
import { resolveSetting } from "./platform-settings";
import { sendActionEmail } from "./send-action-email";

async function sendAuthEmail(to: string, subject: string, html: string, logLabel: string): Promise<boolean> {
  const mailer = await resolveMailerConfig(resolveSetting);
  if (!mailer.ready) {
    console.error(`[email] Cannot send ${logLabel}: ${mailer.missing.join(", ")}. Configure in Admin → API Settings.`);
    return false;
  }
  const result = await sendTransactionalEmail(mailer, { to, subject, html });
  if (!result.ok) {
    console.error(`[email] ${logLabel} failed: ${result.error} (status: ${result.status}). Check email API keys in Admin → API Settings.`);
  }
  return result.ok;
}

export async function sendMagicLinkEmail(to: string, loginLink: string): Promise<boolean> {
  const sent = await sendActionEmail({
    slug: "magic_link",
    to,
    variables: { loginUrl: loginLink },
  }).catch(() => false);
  if (sent) return true;

  const mailer = await resolveMailerConfig(resolveSetting);
  const brand = mailer.brand;
  const content = [
    emailHeading(`Sign in to ${brand}`),
    emailParagraph("Click the button below to sign in. This link expires in 15 minutes."),
    `<div style="margin:24px 0;">${ctaButton(loginLink, "Sign in")}</div>`,
    emailMutedText("If you didn't request this, you can safely ignore this email."),
  ].join("");

  return sendAuthEmail(
    to,
    `Your ${brand} login link`,
    emailWrapper(content, { brand, preheader: "Your sign-in link is ready" }),
    "magic link"
  );
}

export async function sendPasswordResetEmail(to: string, resetLink: string): Promise<boolean> {
  const sent = await sendActionEmail({
    slug: "password_reset",
    to,
    variables: { resetUrl: resetLink },
  }).catch(() => false);
  if (sent) return true;

  const mailer = await resolveMailerConfig(resolveSetting);
  const brand = mailer.brand;
  const content = [
    emailHeading("Reset your password"),
    emailParagraph("We received a request to reset your password. Click the link below. This link expires in 1 hour."),
    `<div style="margin:24px 0;">${ctaButton(resetLink, "Reset password")}</div>`,
    emailMutedText("If you didn't request this, ignore this email."),
  ].join("");

  return sendAuthEmail(
    to,
    `Reset your ${brand} password`,
    emailWrapper(content, { brand, preheader: "Password reset requested" }),
    "password reset"
  );
}
