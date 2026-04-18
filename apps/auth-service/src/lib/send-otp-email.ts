import { defaultTransactionalFromHeader, sendPlunkTransactional } from "@sabuji/shared";
import { resolveSetting } from "./platform-settings";

export async function sendSignupOtpEmail(to: string, otp: string): Promise<boolean> {
  const [plunkKey, legacyResendKey, plunkBaseUrl, fromEmail, platformName] = await Promise.all([
    resolveSetting("PLUNK_API_KEY"),
    resolveSetting("RESEND_API_KEY"),
    resolveSetting("PLUNK_API_BASE_URL"),
    resolveSetting("EMAIL_FROM"),
    resolveSetting("PLATFORM_NAME"),
  ]);
  const key = (plunkKey || legacyResendKey)?.trim() ?? null;
  const baseUrl = plunkBaseUrl?.trim() || undefined;
  if (legacyResendKey && !plunkKey && process.env.NODE_ENV === "production") {
    console.warn("[email] RESEND_API_KEY is set but PLUNK_API_KEY is not — set PLUNK_API_KEY (sk_…)");
  }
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

  const result = await sendPlunkTransactional({
    apiKey: key,
    baseUrl,
    from,
    fromName: brand,
    to,
    subject: `${otp} is your ${brand} verification code`,
    html: `
      <div style="max-width:480px;margin:40px auto;background:#fff;border-radius:12px;border:1px solid #e2e8f0;padding:32px;font-family:sans-serif;text-align:center;">
        <h2 style="color:#1e293b;margin:0 0 8px;">Verify your email</h2>
        <p style="color:#475569;line-height:1.6;">Enter this code to complete your signup:</p>
        <div style="font-size:36px;font-weight:700;letter-spacing:8px;color:#4f46e5;margin:24px 0;">${otp}</div>
        <p style="color:#94a3b8;font-size:13px;">This code expires in 10 minutes. If you didn't sign up, ignore this email.</p>
      </div>
    `,
  });
  if (!result.ok) console.error("[email] Plunk OTP error:", result.error);
  return result.ok;
}
