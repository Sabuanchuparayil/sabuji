import { Resend } from "resend";

const FROM_EMAIL = process.env.EMAIL_FROM || "Sabuji <noreply@sabuji.com>";

export async function sendApprovalRequestEmail(to: string[], clientName: string, contentType: string): Promise<boolean> {
  const key = process.env.RESEND_API_KEY;
  if (!key || to.length === 0) return false;
  try {
    const resend = new Resend(key);
    const { error } = await resend.emails.send({
      from: FROM_EMAIL,
      to,
      subject: `Sabuji: Approval requested for ${clientName}`,
      html: `
        <div style="max-width:480px;margin:40px auto;padding:32px;font-family:sans-serif;">
          <h2 style="color:#1e293b;">Approval requested</h2>
          <p style="color:#475569;line-height:1.6;">Your agency has requested approval for <strong>${contentType}</strong> for <strong>${clientName}</strong>. Please log in to the portal to review and approve.</p>
          <a href="${process.env.BASE_URL || "https://app.sabuji.com"}/portal" style="display:inline-block;background:#4f46e5;color:#fff;padding:12px 28px;border-radius:8px;text-decoration:none;margin:16px 0;">Review in portal</a>
        </div>
      `,
    });
    return !error;
  } catch {
    return false;
  }
}

export async function sendStrategyReadyEmail(to: string[], clientName: string): Promise<boolean> {
  const key = process.env.RESEND_API_KEY;
  if (!key || to.length === 0) return false;
  try {
    const resend = new Resend(key);
    const { error } = await resend.emails.send({
      from: FROM_EMAIL,
      to,
      subject: `Sabuji: Strategy ready for ${clientName}`,
      html: `
        <div style="max-width:480px;margin:40px auto;padding:32px;font-family:sans-serif;">
          <h2 style="color:#1e293b;">Strategy ready</h2>
          <p style="color:#475569;line-height:1.6;">Your marketing strategy for <strong>${clientName}</strong> is ready. Log in to the portal to view it.</p>
          <a href="${process.env.BASE_URL || "https://app.sabuji.com"}/portal" style="display:inline-block;background:#4f46e5;color:#fff;padding:12px 28px;border-radius:8px;text-decoration:none;margin:16px 0;">View portal</a>
        </div>
      `,
    });
    return !error;
  } catch {
    return false;
  }
}

export async function sendClientInviteEmail(to: string, inviteLink: string, clientName: string): Promise<boolean> {
  const key = process.env.RESEND_API_KEY;
  if (!key) {
    if (process.env.NODE_ENV === "production") console.warn("RESEND_API_KEY not set; skipping client invite email");
    return false;
  }
  try {
    const resend = new Resend(key);
    const { error } = await resend.emails.send({
      from: FROM_EMAIL,
      to,
      subject: `You're invited to ${clientName} on Sabuji`,
      html: `
        <div style="max-width:480px;margin:40px auto;padding:32px;font-family:sans-serif;">
          <h2 style="color:#1e293b;">You've been invited!</h2>
          <p style="color:#475569;line-height:1.6;">You've been invited to join <strong>${clientName}</strong> on Sabuji. Click below to accept and access the client portal.</p>
          <a href="${inviteLink}" style="display:inline-block;background:#4f46e5;color:#fff;padding:12px 28px;border-radius:8px;text-decoration:none;margin:16px 0;">Accept invite</a>
          <p style="color:#94a3b8;font-size:12px;">This link expires in 7 days.</p>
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
