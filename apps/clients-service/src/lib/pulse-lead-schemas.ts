import { z } from "zod";

export const pulseLeadOtpSendSchema = z.object({
  sessionId: z.string().trim().min(1),
  email: z.string().trim().email(),
});

export const pulseLeadOtpVerifySchema = z.object({
  sessionId: z.string().trim().min(1),
  email: z.string().trim().email(),
  otp: z.string().trim().min(4).max(12),
});

export const pulseLeadCreateSchema = z.object({
  name: z.string().trim().min(1).max(200),
  email: z.string().trim().email(),
  phone: z.string().trim().min(5).max(40),
  businessName: z.string().trim().max(200).optional().default(""),
  websiteUrl: z.string().trim().max(500).optional().default(""),
  socialUrl: z.string().trim().max(500).optional().default(""),
  industry: z.string().trim().max(120).optional().default(""),
  country: z.string().trim().max(80).optional().default(""),
  countryCode: z.string().trim().max(8).optional().default(""),
  businessType: z.enum(["agency", "business_owner"]).optional().default("business_owner"),
  agentName: z.string().trim().max(80).optional().default("Assistant"),
  sessionId: z.string().trim().min(1),
});

export const pulseLeadChatSchema = z.object({
  sessionId: z.string().trim().min(1),
  message: z.string().trim().min(1).max(4000),
  agentName: z.string().trim().max(80).optional(),
});

export function zodErrorMessage(err: z.ZodError): string {
  return err.issues[0]?.message ?? "Invalid request";
}
