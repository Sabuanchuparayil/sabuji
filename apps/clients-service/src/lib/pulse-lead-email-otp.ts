import crypto from "crypto";
import { prisma } from "./db";

const WINDOW_MS = 60 * 60 * 1000;
const MAX_SENDS_PER_WINDOW = 3;

export function generatePulseLeadOtp(): string {
  return crypto.randomInt(100000, 999999).toString();
}

export type IssuePulseOtpResult = { ok: true } | { ok: false; error: string; status: number };

export async function issuePulseLeadOtp(leadId: string, otp: string): Promise<IssuePulseOtpResult> {
  const now = new Date();
  const expiresAt = new Date(now.getTime() + 10 * 60 * 1000);
  const lead = await prisma.pulseLead.findUnique({ where: { id: leadId } });
  if (!lead) return { ok: false, error: "Not found", status: 404 };

  let nextWindowStart = now;
  let nextSendCount = 1;

  if (lead.emailOtpSendWindowStart) {
    const windowAge = now.getTime() - lead.emailOtpSendWindowStart.getTime();
    if (windowAge < WINDOW_MS) {
      if (lead.emailOtpSendCount >= MAX_SENDS_PER_WINDOW) {
        return {
          ok: false,
          error: "Too many verification codes sent. Try again in an hour.",
          status: 429,
        };
      }
      nextWindowStart = lead.emailOtpSendWindowStart;
      nextSendCount = lead.emailOtpSendCount + 1;
    }
  }

  await prisma.pulseLead.update({
    where: { id: leadId },
    data: {
      emailOtp: otp,
      emailOtpExpiresAt: expiresAt,
      emailOtpAttempts: 0,
      emailOtpSendCount: nextSendCount,
      emailOtpSendWindowStart: nextWindowStart,
    },
  });

  return { ok: true };
}

export type VerifyPulseOtpResult = { ok: true } | { ok: false; error: string; status?: number };

export async function verifyPulseLeadOtp(leadId: string, otp: string): Promise<VerifyPulseOtpResult> {
  const lead = await prisma.pulseLead.findUnique({ where: { id: leadId } });
  if (!lead) return { ok: false, error: "Not found", status: 404 };
  if (lead.emailOtpAttempts >= 5) {
    return { ok: false, error: "Too many attempts. Request a new code." };
  }
  if (!lead.emailOtpExpiresAt || lead.emailOtpExpiresAt < new Date()) {
    return { ok: false, error: "Code expired. Request a new one." };
  }

  const trimmed = otp.trim().replace(/\s/g, "");
  if (lead.emailOtp !== trimmed) {
    await prisma.pulseLead.update({
      where: { id: leadId },
      data: { emailOtpAttempts: { increment: 1 } },
    });
    return { ok: false, error: "Incorrect code." };
  }

  await prisma.pulseLead.update({
    where: { id: leadId },
    data: {
      emailOtp: null,
      emailOtpExpiresAt: null,
      emailOtpAttempts: 0,
      emailVerifiedAt: new Date(),
    },
  });

  return { ok: true };
}
