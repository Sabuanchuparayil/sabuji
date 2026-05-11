import { defaultTransactionalFromHeader, sendPlunkTransactional } from "@sabuji/shared";
import { resolveSetting } from "./platform-settings";

/** Overridable via NEUTRAL_EMAIL_FROM / DEFAULT_EMAIL_FROM for white-label installs. */
const NEUTRAL_DEFAULT_FROM = defaultTransactionalFromHeader();
const NEUTRAL_DEFAULT_BRAND =
  process.env.NEUTRAL_PLATFORM_NAME?.trim() || process.env.DEFAULT_PLATFORM_NAME?.trim() || "Your workspace";

async function loadEmailConfig() {
  const [plunkKey, legacyResendKey, plunkBaseUrl, fromEmail, platformName] = await Promise.all([
    resolveSetting("PLUNK_API_KEY"),
    resolveSetting("RESEND_API_KEY"),
    resolveSetting("PLUNK_API_BASE_URL"),
    resolveSetting("EMAIL_FROM"),
    resolveSetting("PLATFORM_NAME"),
  ]);
  const key = plunkKey || legacyResendKey;

  // Diagnostic logging for email configuration issues
  if (!key) {
    console.warn("[email] No PLUNK_API_KEY or RESEND_API_KEY found. Check Admin → API Settings or environment variables.");
  }
  if (!fromEmail && !process.env.EMAIL_FROM) {
    console.warn("[email] No EMAIL_FROM configured. Set it in Admin → API Settings or as an environment variable.");
  }
  if (legacyResendKey && !plunkKey && process.env.NODE_ENV === "production") {
    console.warn(
      "[email] RESEND_API_KEY is set but PLUNK_API_KEY is not — Plunk transport will reject Resend keys. " +
        "Set PLUNK_API_KEY (sk_…) in admin settings."
    );
  }
  if (key && process.env.NODE_ENV !== "production") {
    console.log(`[email] Config loaded: key=${key ? "set" : "missing"}, from=${fromEmail || process.env.EMAIL_FROM || NEUTRAL_DEFAULT_FROM}, baseUrl=${plunkBaseUrl || "default (api.useplunk.com)"}`);
  }

  return {
    key: key?.trim() ?? null,
    baseUrl: plunkBaseUrl?.trim() || undefined,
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
  const result = await sendPlunkTransactional({
    apiKey: key,
    baseUrl,
    from,
    fromName: brand,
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
  const result = await sendPlunkTransactional({
    apiKey: key,
    baseUrl,
    from,
    fromName: brand,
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
  if (!result.ok) {
    console.error(`[email] Password reset email failed: ${result.error} (status: ${result.status}). Check PLUNK_API_KEY and PLUNK_API_BASE_URL match your Plunk account type.`);
  }
  return result.ok;
}
