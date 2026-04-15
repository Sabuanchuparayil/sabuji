import crypto from "crypto";
import { prisma } from "./db";

const WINDOW_MS = 60 * 60 * 1000;
const MAX_SENDS_PER_WINDOW = 3;

export function generateSignupOtp(): string {
  return crypto.randomInt(100000, 999999).toString();
}

export type IssueOtpResult = { ok: true } | { ok: false; error: string; status: number };

export async function issueSignupOtp(email: string, otp: string): Promise<IssueOtpResult> {
  const normalized = email.toLowerCase();
  const now = new Date();
  const expiresAt = new Date(now.getTime() + 10 * 60 * 1000);

  const existing = await prisma.emailOtp.findUnique({ where: { email: normalized } });

  let nextWindowStart = now;
  let nextSendCount = 1;

  if (existing?.otpSendWindowStart) {
    const windowAge = now.getTime() - existing.otpSendWindowStart.getTime();
    if (windowAge < WINDOW_MS) {
      if (existing.otpSendCount >= MAX_SENDS_PER_WINDOW) {
        return {
          ok: false,
          error: "Too many verification codes sent. Try again in an hour.",
          status: 429,
        };
      }
      nextWindowStart = existing.otpSendWindowStart;
      nextSendCount = existing.otpSendCount + 1;
    }
  }

  await prisma.emailOtp.upsert({
    where: { email: normalized },
    create: {
      email: normalized,
      otp,
      expiresAt,
      attempts: 0,
      otpSendCount: 1,
      otpSendWindowStart: now,
    },
    update: {
      otp,
      expiresAt,
      attempts: 0,
      otpSendCount: nextSendCount,
      otpSendWindowStart: nextWindowStart,
    },
  });

  return { ok: true };
}

export async function verifySignupOtp(email: string, otp: string): Promise<{ valid: boolean; error?: string }> {
  const normalized = email.toLowerCase();
  const record = await prisma.emailOtp.findUnique({ where: { email: normalized } });
  if (!record) return { valid: false, error: "No OTP found. Request a new one." };
  if (record.attempts >= 5) return { valid: false, error: "Too many attempts. Request a new OTP." };
  if (record.expiresAt < new Date()) return { valid: false, error: "OTP expired. Request a new one." };

  const trimmed = otp.trim().replace(/\s/g, "");
  if (record.otp !== trimmed) {
    await prisma.emailOtp.update({
      where: { email: normalized },
      data: { attempts: { increment: 1 } },
    });
    return { valid: false, error: "Incorrect code." };
  }

  await prisma.emailOtp.delete({ where: { email: normalized } });
  return { valid: true };
}
