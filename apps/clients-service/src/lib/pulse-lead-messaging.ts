import crypto from "crypto";
import { defaultTransactionalFromHeader, publicAppOrigin, sendBrevoTransactional } from "@sabuji/shared";
import { prisma } from "./db";
import { internalFetch } from "./internal-fetch";
import { resolveSetting } from "./platform-settings";
import { getServiceUrl } from "./env";
import { sendActionEmail } from "./send-action-email";

type PulseLeadTemplates = {
  emailVerifySubject: string;
  emailVerifyHtml: string;
  registrationSubject: string;
  registrationHtml: string;
  whatsappText: string;
};

const DEFAULT_TEMPLATES: PulseLeadTemplates = {
  emailVerifySubject: "Confirm your email — {{brand}}",
  emailVerifyHtml: `<div style="max-width:480px;margin:40px auto;padding:32px;font-family:sans-serif;">
  <h2 style="color:#1e293b;">Verify your email</h2>
  <p style="color:#475569;line-height:1.6;">Hi {{name}}, please confirm this address so we can send your Sabuji registration link after our team approves your request.</p>
  <p style="margin:24px 0;"><a href="{{verifyUrl}}" style="display:inline-block;background:#4f46e5;color:#fff;padding:12px 28px;border-radius:8px;text-decoration:none;">Verify email</a></p>
  <p style="color:#94a3b8;font-size:12px;">If you did not use the Pulse chat on our site, you can ignore this message.</p>
</div>`,
  registrationSubject: "Complete your {{brand}} registration",
  registrationHtml: `<div style="max-width:480px;margin:40px auto;padding:32px;font-family:sans-serif;">
  <h2 style="color:#1e293b;">You're approved — create your account</h2>
  <p style="color:#475569;line-height:1.6;">Hi {{name}}, your request for <strong>{{businessName}}</strong> is approved. Use the same email address you verified (<strong>{{email}}</strong>) to create your workspace.</p>
  <p style="margin:24px 0;"><a href="{{signupUrl}}" style="display:inline-block;background:#059669;color:#fff;padding:12px 28px;border-radius:8px;text-decoration:none;">Create account</a></p>
</div>`,
  whatsappText:
    "Hi {{name}}, your Sabuji access is ready. Open this link on your phone or computer to create your account (use email {{email}}): {{signupUrl}}",
};

function interpolate(template: string, vars: Record<string, string>): string {
  let out = template;
  for (const [k, v] of Object.entries(vars)) {
    out = out.split(`{{${k}}}`).join(v);
  }
  return out;
}

async function fetchTemplates(): Promise<PulseLeadTemplates> {
  let platformUrl: string;
  try {
    platformUrl = getServiceUrl("PLATFORM_SERVICE_URL", "http://localhost:4002");
  } catch {
    return DEFAULT_TEMPLATES;
  }
  try {
    const res = await internalFetch(`${platformUrl}/internal/pulse-lead-message-templates`, {
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return DEFAULT_TEMPLATES;
    const data = (await res.json()) as Partial<PulseLeadTemplates>;
    return { ...DEFAULT_TEMPLATES, ...data };
  } catch {
    return DEFAULT_TEMPLATES;
  }
}

async function emailSendContext(): Promise<{
  key: string | null;
  from: string;
  brand: string;
  appBase: string;
}> {
  const [brevoKey, fromEmail, platformName, appUrlSetting] = await Promise.all([
    resolveSetting("BREVO_API_KEY"),
    resolveSetting("EMAIL_FROM"),
    resolveSetting("PLATFORM_NAME"),
    resolveSetting("APP_URL"),
  ]);
  const key = brevoKey?.trim() ?? null;
  const configured =
    (appUrlSetting || process.env.BASE_URL || process.env.NEXT_PUBLIC_APP_URL)?.replace(/\/$/, "") || "";
  const appBase =
    configured && !configured.includes("railway.app") && !configured.includes("railway.internal")
      ? configured
      : publicAppOrigin();
  const brand = platformName?.trim() || process.env.NEUTRAL_PLATFORM_NAME?.trim() || "Sabuji";
  const from = fromEmail?.trim() || process.env.EMAIL_FROM?.trim() || defaultTransactionalFromHeader();
  return {
    key,
    from,
    brand,
    appBase,
  };
}

export type OtpEmailResult = { ok: true } | { ok: false; code: "NOT_CONFIGURED" | "SEND_FAILED"; error: string };

/** 6-digit OTP after chatbot lead capture. */
export async function sendPulseLeadOtpEmail(lead: { email: string; name: string; otp: string }): Promise<OtpEmailResult> {
  const sent = await sendActionEmail({
    slug: "pulse_lead_otp",
    to: lead.email,
    variables: { otp: lead.otp, name: lead.name },
  }).catch(() => false);
  if (sent) return { ok: true };

  const { key, from, brand } = await emailSendContext();
  if (!key?.trim() || !from?.trim()) {
    const missing = [!key?.trim() && "BREVO_API_KEY", !from?.trim() && "EMAIL_FROM"].filter(Boolean).join(", ");
    console.warn(`[pulse-lead] OTP email not sent: ${missing} missing. Configure in Admin → API Settings.`);
    return { ok: false, code: "NOT_CONFIGURED", error: `Email service not configured (${missing}). Ask your admin to set up Brevo in API Settings.` };
  }
  const result = await sendBrevoTransactional({
    apiKey: key,
    from,
    fromName: brand,
    to: lead.email,
    subject: `${lead.otp} is your ${brand} verification code`,
    html: `
      <div style="max-width:480px;margin:40px auto;padding:32px;font-family:sans-serif;text-align:center;">
        <h2 style="color:#1e293b;margin:0 0 8px;">Hi ${lead.name}</h2>
        <p style="color:#475569;line-height:1.6;">Enter this code in the Sabuji chat to verify your email:</p>
        <div style="font-size:36px;font-weight:700;letter-spacing:8px;color:#4f46e5;margin:24px 0;">${lead.otp}</div>
        <p style="color:#94a3b8;font-size:13px;">Expires in 10 minutes. If you didn't use the Pulse chat on our site, ignore this email.</p>
      </div>
    `,
  });
  if (!result.ok) {
    console.error("[pulse-lead] OTP email:", result.error);
    return { ok: false, code: "SEND_FAILED", error: result.error ?? "Email delivery failed" };
  }
  return { ok: true };
}

export async function sendPulseLeadEmailVerification(lead: {
  id: string;
  email: string;
  name: string;
  emailVerifyToken: string;
}): Promise<boolean> {
  const { key, from, brand, appBase } = await emailSendContext();
  if (!key?.trim() || !from?.trim() || !appBase) {
    if (process.env.NODE_ENV === "production") {
      console.warn("[pulse-lead] Email not sent: BREVO_API_KEY, EMAIL_FROM, or APP_URL missing");
    }
    return false;
  }
  const verifyUrl = `${appBase}/api/public/pulse-leads/verify-email?token=${encodeURIComponent(lead.emailVerifyToken)}`;
  const tpl = await fetchTemplates();
  const vars = { name: lead.name, brand, verifyUrl, email: lead.email };
  const subject = interpolate(tpl.emailVerifySubject, vars);
  const html = interpolate(tpl.emailVerifyHtml, vars);
  const result = await sendBrevoTransactional({
    apiKey: key,
    from,
    fromName: brand,
    to: lead.email,
    subject,
    html,
  });
  if (!result.ok) console.error("[pulse-lead] verification email:", result.error);
  return result.ok;
}

/** After email is verified + lead is approved: send registration link and record magicLinkSentAt. */
export async function tryDeliverPulseLeadRegistrationEmail(leadId: string, force = false): Promise<boolean> {
  const lead = await prisma.pulseLead.findUnique({ where: { id: leadId } });
  if (!lead?.emailVerifiedAt || lead.status !== "approved" || !lead.magicToken) {
    return false;
  }
  if (lead.magicLinkSentAt && !force) {
    return true;
  }

  const { key, from, brand, appBase } = await emailSendContext();
  if (!key?.trim() || !from?.trim() || !appBase) {
    return false;
  }

  const signupUrl = `${appBase}/auth/signup?pulseLead=${encodeURIComponent(lead.magicToken)}`;
  const tpl = await fetchTemplates();
  const vars = {
    name: lead.name,
    brand,
    email: lead.email,
    businessName: lead.businessName,
    signupUrl,
  };
  const subject = interpolate(tpl.registrationSubject, vars);
  const html = interpolate(tpl.registrationHtml, vars);

  const result = await sendBrevoTransactional({
    apiKey: key,
    from,
    fromName: brand,
    to: lead.email,
    subject,
    html,
  });
  if (!result.ok) {
    console.error("[pulse-lead] registration email:", result.error);
    return false;
  }

  await prisma.pulseLead.update({
    where: { id: leadId },
    data: {
      magicLinkSentAt: new Date(),
      status: "link_sent",
    },
  });
  return true;
}

export function generateEmailVerifyToken(): string {
  return crypto.randomBytes(32).toString("hex");
}
