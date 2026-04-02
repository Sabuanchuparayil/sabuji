import { defaultTransactionalFromHeader } from "@sabuji/shared";
import { Resend } from "resend";
import { resolveSetting } from "./platform-settings";

/** Overridable via NEUTRAL_EMAIL_FROM / DEFAULT_EMAIL_FROM for white-label installs. */
const NEUTRAL_DEFAULT_FROM = defaultTransactionalFromHeader();
const NEUTRAL_DEFAULT_BRAND =
  process.env.NEUTRAL_PLATFORM_NAME?.trim() || process.env.DEFAULT_PLATFORM_NAME?.trim() || "Your workspace";

export async function sendMagicLinkEmail(to: string, loginLink: string): Promise<boolean> {
  const [key, fromEmail, platformName] = await Promise.all([
    resolveSetting("RESEND_API_KEY"),
    resolveSetting("EMAIL_FROM"),
    resolveSetting("PLATFORM_NAME"),
  ]);
  const from = fromEmail || process.env.EMAIL_FROM || NEUTRAL_DEFAULT_FROM;
  const brand = platformName || NEUTRAL_DEFAULT_BRAND;

  if (!key) {
    if (process.env.NODE_ENV === "production") console.error("RESEND_API_KEY not set; cannot send email");
    return false;
  }
  if (!from?.trim()) {
    if (process.env.NODE_ENV === "production") console.error("EMAIL_FROM / NEUTRAL_EMAIL_FROM not configured; cannot send email");
    return false;
  }
  try {
    const resend = new Resend(key);
    const { error } = await resend.emails.send({
      from,
      to,
      subject: `Your ${brand} login link`,
      html: `
        <div style="max-width:480px;margin:40px auto;background:#fff;border-radius:12px;border:1px solid #e2e8f0;padding:32px;font-family:sans-serif;">
          <h2 style="color:#1e293b;margin:0 0 16px;">Sign in to ${brand}</h2>
          <p style="color:#475569;line-height:1.6;">Click the button below to sign in. This link expires in 15 minutes.</p>
          <a href="${loginLink}" style="display:inline-block;background:#4f46e5;color:#fff;padding:12px 28px;border-radius:8px;text-decoration:none;margin:16px 0;">Sign in</a>
          <p style="color:#94a3b8;font-size:12px;">If you didn't request this, you can safely ignore this email.</p>
        </div>
      `,
    });
    if (error) {
      console.error("[email] Resend error:", error);
      return false;
    }
    return true;
  } catch (e) {
    console.error("[email] Failed to send magic link:", e);
    return false;
  }
}

export async function sendPasswordResetEmail(to: string, resetLink: string): Promise<boolean> {
  const [key, fromEmail, platformName] = await Promise.all([
    resolveSetting("RESEND_API_KEY"),
    resolveSetting("EMAIL_FROM"),
    resolveSetting("PLATFORM_NAME"),
  ]);
  const from = fromEmail || process.env.EMAIL_FROM || NEUTRAL_DEFAULT_FROM;
  const brand = platformName || NEUTRAL_DEFAULT_BRAND;

  if (!key) {
    if (process.env.NODE_ENV === "production") console.error("RESEND_API_KEY not set; cannot send password reset email");
    return false;
  }
  if (!from?.trim()) {
    if (process.env.NODE_ENV === "production") console.error("EMAIL_FROM / NEUTRAL_EMAIL_FROM not configured; cannot send email");
    return false;
  }
  try {
    const resend = new Resend(key);
    const { error } = await resend.emails.send({
      from,
      to,
      subject: `Reset your ${brand} password`,
      html: `
        <div style="max-width:480px;margin:40px auto;background:#fff;border-radius:12px;border:1px solid #e2e8f0;padding:32px;font-family:sans-serif;">
          <h2 style="color:#1e293b;margin:0 0 16px;">Reset your password</h2>
          <p style="color:#475569;line-height:1.6;">We received a request to reset your password. Click the link below. This link expires in 1 hour.</p>
          <a href="${resetLink}" style="display:inline-block;background:#4f46e5;color:#fff;padding:12px 28px;border-radius:8px;text-decoration:none;margin:16px 0;">Reset password</a>
          <p style="color:#94a3b8;font-size:12px;">If you didn't request this, ignore this email.</p>
        </div>
      `,
    });
    if (error) {
      console.error("[email] Resend error:", error);
      return false;
    }
    return true;
  } catch (e) {
    console.error("[email] Failed to send:", e);
    return false;
  }
}
