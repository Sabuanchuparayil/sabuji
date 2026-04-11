/** Defaults for Pulse lead transactional + WhatsApp copy templates (merged with DB overrides). */
export type PulseLeadMessageTemplates = {
  emailVerifySubject: string;
  emailVerifyHtml: string;
  registrationSubject: string;
  registrationHtml: string;
  whatsappText: string;
};

export const PULSE_LEAD_MESSAGE_TEMPLATE_DEFAULTS: PulseLeadMessageTemplates = {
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
    "Hi {{name}}, your Sabuji access is ready. Open this link to create your account (use email {{email}}): {{signupUrl}}",
};

export function mergePulseLeadTemplates(
  parsed: Partial<PulseLeadMessageTemplates> | null | undefined
): PulseLeadMessageTemplates {
  return { ...PULSE_LEAD_MESSAGE_TEMPLATE_DEFAULTS, ...parsed };
}
