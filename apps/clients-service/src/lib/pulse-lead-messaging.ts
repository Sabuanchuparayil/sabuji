import crypto from "crypto";
import { Resend } from "resend";
import { prisma } from "./db";
import { internalFetch } from "./internal-fetch";
import { resolveSetting } from "./platform-settings";
import { defaultTransactionalFromHeader, publicAppOrigin } from "@sabuji/shared";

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
  const platformUrl = process.env.PLATFORM_SERVICE_URL?.trim()?.replace(/\/$/, "");
  if (!platformUrl) return DEFAULT_TEMPLATES;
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
  const [key, fromEmail, platformName, appUrlSetting] = await Promise.all([
    resolveSetting("RESEND_API_KEY"),
    resolveSetting("EMAIL_FROM"),
    resolveSetting("PLATFORM_NAME"),
    resolveSetting("APP_URL"),
  ]);
  const configured =
    (appUrlSetting || process.env.BASE_URL || process.env.NEXT_PUBLIC_APP_URL)?.replace(/\/$/, "") || "";
  const appBase =
    configured && !configured.includes("railway.app") ? configured : publicAppOrigin();
  const brand = platformName?.trim() || process.env.NEUTRAL_PLATFORM_NAME?.trim() || "Sabuji";
  const from = fromEmail?.trim() || process.env.EMAIL_FROM?.trim() || defaultTransactionalFromHeader();
  return {
    key: key ?? process.env.RESEND_API_KEY?.trim() ?? null,
    from,
    brand,
    appBase,
  };
}

/** Send “verify your email” after chatbot lead capture. */
/** 6-digit OTP after chatbot lead capture (replaces link-only flow for immediate verification). */
export async function sendPulseLeadOtpEmail(lead: { email: string; name: string; otp: string }): Promise<boolean> {
  const { key, from, brand } = await emailSendContext();
  if (!key?.trim() || !from?.trim()) {
    if (process.env.NODE_ENV === "production") {
      console.warn("[pulse-lead] OTP email not sent: RESEND_API_KEY or EMAIL_FROM missing");
    }
    return false;
  }
  try {
    const resend = new Resend(key);
    const { error } = await resend.emails.send({
      from,
      to: [lead.email],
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
    return !error;
  } catch (e) {
    console.error("[pulse-lead] OTP email:", e);
    return false;
  }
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
      console.warn("[pulse-lead] Email not sent: RESEND_API_KEY, EMAIL_FROM, or APP_URL missing");
    }
    return false;
  }
  const verifyUrl = `${appBase}/api/public/pulse-leads/verify-email?token=${encodeURIComponent(lead.emailVerifyToken)}`;
  const tpl = await fetchTemplates();
  const vars = { name: lead.name, brand, verifyUrl, email: lead.email };
  const subject = interpolate(tpl.emailVerifySubject, vars);
  const html = interpolate(tpl.emailVerifyHtml, vars);
  try {
    const resend = new Resend(key);
    const { error } = await resend.emails.send({
      from,
      to: [lead.email],
      subject,
      html,
    });
    return !error;
  } catch (e) {
    console.error("[pulse-lead] verification email:", e);
    return false;
  }
}

/** After email is verified + lead is approved: send registration link and record magicLinkSentAt. */
export async function tryDeliverPulseLeadRegistrationEmail(leadId: string): Promise<boolean> {
  const lead = await prisma.pulseLead.findUnique({ where: { id: leadId } });
  if (!lead?.emailVerifiedAt || lead.status !== "approved" || !lead.magicToken) {
    return false;
  }
  if (lead.magicLinkSentAt) {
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

  try {
    const resend = new Resend(key);
    const { error } = await resend.emails.send({
      from,
      to: [lead.email],
      subject,
      html,
    });
    if (error) {
      console.error("[pulse-lead] registration email:", error);
      return false;
    }
  } catch (e) {
    console.error("[pulse-lead] registration email:", e);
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
