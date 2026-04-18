import { defaultTransactionalFromHeader, sendPlunkTransactional } from "@sabuji/shared";
import { resolveSetting } from "./resolve-setting";

const NEUTRAL_DEFAULT_FROM = defaultTransactionalFromHeader();
const NEUTRAL_DEFAULT_BRAND =
  process.env.NEUTRAL_PLATFORM_NAME?.trim() || process.env.DEFAULT_PLATFORM_NAME?.trim() || "Your workspace";

export async function sendAgencyInviteEmail(to: string, inviteLink: string, agencyName: string): Promise<boolean> {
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

  const result = await sendPlunkTransactional({
    apiKey: key,
    baseUrl,
    from,
    fromName: brand,
    to,
    subject: `You're invited to ${agencyName} on ${brand}`,
    html: `
      <div style="max-width:480px;margin:40px auto;padding:32px;font-family:sans-serif;">
        <h2 style="color:#1e293b;">You've been invited!</h2>
        <p style="color:#475569;line-height:1.6;">You've been invited to join <strong>${agencyName}</strong> on ${brand}. Click below to accept.</p>
        <a href="${inviteLink}" style="display:inline-block;background:#4f46e5;color:#fff;padding:12px 28px;border-radius:8px;text-decoration:none;margin:16px 0;">Accept invite</a>
        <p style="color:#94a3b8;font-size:12px;">This link expires in 7 days.</p>
      </div>
    `,
  });
  if (!result.ok) console.error("[email] Plunk error:", result.error);
  return result.ok;
}
