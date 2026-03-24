import { Resend } from 'resend';
import { resolveEmailBranding } from '@/lib/server-platform-settings';

let resendClient: Resend | null = null;
let resendClientKey: string | null = null;

function getResendForKey(key: string): Resend {
  if (resendClient && resendClientKey === key) return resendClient;
  resendClientKey = key;
  resendClient = new Resend(key);
  return resendClient;
}

export async function sendPasswordResetEmail(
  to: string,
  resetLink: string
): Promise<boolean> {
  const { resendKey, from, brand } = await resolveEmailBranding();
  if (!resendKey) {
    console.warn('[email] RESEND_API_KEY not set, skipping email send');
    return false;
  }

  try {
    const resend = getResendForKey(resendKey);
    const { error } = await resend.emails.send({
      from,
      to,
      subject: `Reset your ${brand} password`,
      html: `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
        </head>
        <body style="margin:0;padding:0;background:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
          <div style="max-width:480px;margin:40px auto;background:#fff;border-radius:12px;border:1px solid #e2e8f0;overflow:hidden;">
            <div style="background:#4f46e5;padding:24px 32px;">
              <h1 style="color:#fff;margin:0;font-size:20px;font-weight:700;font-family:'Amaranth',sans-serif;">${brand}</h1>
            </div>
            <div style="padding:32px;">
              <h2 style="color:#1e293b;margin:0 0 16px;font-size:18px;">Reset your password</h2>
              <p style="color:#475569;line-height:1.6;margin:0 0 24px;">
                We received a request to reset your password. Click the button below to set a new one.
                This link expires in 1 hour.
              </p>
              <a href="${resetLink}" style="display:inline-block;background:#4f46e5;color:#fff;padding:12px 28px;border-radius:8px;text-decoration:none;font-weight:600;font-size:14px;">
                Reset password
              </a>
              <p style="color:#94a3b8;font-size:12px;line-height:1.5;margin:24px 0 0;">
                If you didn't request this, you can safely ignore this email. Your password won't change.
              </p>
              <hr style="border:none;border-top:1px solid #e2e8f0;margin:24px 0 16px;">
              <p style="color:#94a3b8;font-size:11px;margin:0;">
                Can't click the button? Copy this link:<br>
                <a href="${resetLink}" style="color:#4f46e5;word-break:break-all;">${resetLink}</a>
              </p>
            </div>
          </div>
        </body>
        </html>
      `,
    });

    if (error) {
      console.error('[email] Resend error:', error);
      return false;
    }
    return true;
  } catch (e) {
    console.error('[email] Failed to send:', e);
    return false;
  }
}

export async function sendAgencyInviteEmail(
  to: string,
  inviteLink: string,
  agencyName: string
): Promise<boolean> {
  const { resendKey, from, brand } = await resolveEmailBranding();
  if (!resendKey) {
    console.warn('[email] RESEND_API_KEY not set, skipping email send');
    return false;
  }

  try {
    const resend = getResendForKey(resendKey);
    const { error } = await resend.emails.send({
      from,
      to,
      subject: `You're invited to join ${agencyName} on ${brand}`,
      html: `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
        </head>
        <body style="margin:0;padding:0;background:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
          <div style="max-width:480px;margin:40px auto;background:#fff;border-radius:12px;border:1px solid #e2e8f0;overflow:hidden;">
            <div style="background:#4f46e5;padding:24px 32px;">
              <h1 style="color:#fff;margin:0;font-size:20px;font-weight:700;font-family:'Amaranth',sans-serif;">${brand}</h1>
            </div>
            <div style="padding:32px;">
              <h2 style="color:#1e293b;margin:0 0 16px;font-size:18px;">You've been invited!</h2>
              <p style="color:#475569;line-height:1.6;margin:0 0 24px;">
                You've been invited to join <strong>${agencyName}</strong> on ${brand}.
                Click the button below to accept and set up your account.
              </p>
              <a href="${inviteLink}" style="display:inline-block;background:#4f46e5;color:#fff;padding:12px 28px;border-radius:8px;text-decoration:none;font-weight:600;font-size:14px;">
                Accept invite
              </a>
              <p style="color:#94a3b8;font-size:12px;line-height:1.5;margin:24px 0 0;">
                This invite link will expire after 7 days.
              </p>
              <hr style="border:none;border-top:1px solid #e2e8f0;margin:24px 0 16px;">
              <p style="color:#94a3b8;font-size:11px;margin:0;">
                Link: <a href="${inviteLink}" style="color:#4f46e5;word-break:break-all;">${inviteLink}</a>
              </p>
            </div>
          </div>
        </body>
        </html>
      `,
    });

    if (error) {
      console.error('[email] Resend error:', error);
      return false;
    }
    return true;
  } catch (e) {
    console.error('[email] Failed to send:', e);
    return false;
  }
}
