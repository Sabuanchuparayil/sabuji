import { Resend } from "resend";

const FROM_EMAIL = process.env.EMAIL_FROM || "Sabuji <noreply@sabuji.com>";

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
