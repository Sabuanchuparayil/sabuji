import { Router, type Request, type Response } from "express";
import { prisma } from "../lib/db";
import {
  isValidEmail,
  getServiceUrl,
  publicAppOrigin,
  svcLog,
} from "@sabuji/shared";
import {
  checkPulseLeadIpRateLimit,
  checkPulseLeadChatRateLimit,
  checkPulseLeadConfirmRateLimit,
} from "@sabuji/shared/server";
import {
  isDisposableEmailDomain,
  validatePhoneForCountry,
  normalizePhoneDigits,
  nationalDigitsFromInternational,
  generateConfirmCode,
} from "../lib/pulse-lead-validation";
import { runWithAiFallback, AiConfigError } from "../lib/ai";
import { internalFetch } from "../lib/internal-fetch";
import { generateEmailVerifyToken, sendPulseLeadOtpEmail } from "../lib/pulse-lead-messaging";
import { resolveSetting } from "../lib/platform-settings";
import { generatePulseLeadOtp, issuePulseLeadOtp, verifyPulseLeadOtp } from "../lib/pulse-lead-email-otp";
import {
  autoApproveVerifiedPulseLead,
  runProspectScanForLead,
} from "../lib/pulse-lead-after-verify";

const router = Router();

const DEFAULT_PULSE_AGENTS = ["Vinod", "Anjana", "Revathy", "Sarah", "Stephen"];

/** GET /public/pulse-chatbot-config — agent names for UI (proxied from platform). */
router.get("/pulse-chatbot-config", async (_req: Request, res: Response) => {
  const platformUrl = getServiceUrl("PLATFORM_SERVICE_URL", "http://localhost:4002");
  try {
    const r = await internalFetch(`${platformUrl}/internal/pulse-chatbot-public`);
    if (!r.ok) {
      return res.json({ agentNames: DEFAULT_PULSE_AGENTS });
    }
    return res.json(await r.json());
  } catch {
    return res.json({ agentNames: DEFAULT_PULSE_AGENTS });
  }
});

function getClientIp(req: Request): string {
  const xf = req.headers["x-forwarded-for"];
  if (typeof xf === "string") {
    const parts = xf.split(",").map((s) => s.trim()).filter(Boolean);
    const trustedProxyCount = parseInt(process.env.TRUSTED_PROXY_COUNT || "1", 10);
    const idx = Math.max(0, parts.length - trustedProxyCount);
    return parts[idx] || req.socket.remoteAddress || "unknown";
  }
  return req.socket.remoteAddress || "unknown";
}

const KB = `You are a Sabuji assistant. Help users understand the product briefly.
Sabuji is an AI-powered social media management platform for agencies and client brands.
Features: multi-client dashboard, AI discovery and strategy, content calendar, Pulse competitive analysis, analytics, team and stakeholders, client portal, social connections (Instagram, Facebook, X, LinkedIn, TikTok, YouTube, Threads, Bluesky, Google Business).
Do NOT quote exact pricing — say pricing is on the website and link to /pricing or homepage sections.
For broad product overview, point to the homepage (#pulse, #features, #preview).
After confirmation, give helpful concise answers. Sign with your agent name when provided.
`;

function chatSystemPrompt(agentName: string, userName: string | null): string {
  return `${KB}\nYour name is ${agentName}. Address the user as ${userName ?? "there"}.`;
}

async function pulseLeadAppBase(): Promise<string> {
  const configured =
    (await resolveSetting("APP_URL"))?.replace(/\/$/, "") ||
    process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "") ||
    process.env.BASE_URL?.replace(/\/$/, "") ||
    "";
  return configured && !configured.includes("railway.app") ? configured : publicAppOrigin();
}

/** POST /public/pulse-leads/send-email-otp — 6-digit code after lead created */
router.post("/pulse-leads/send-email-otp", async (req: Request, res: Response) => {
  const ip = getClientIp(req);
  if (!(await checkPulseLeadIpRateLimit(ip))) {
    return res.status(429).json({ error: "Too many requests. Try again later." });
  }
  const body = req.body ?? {};
  const sessionId = typeof body.sessionId === "string" ? body.sessionId.trim() : "";
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  if (!sessionId || !email) {
    return res.status(400).json({ error: "sessionId and email required" });
  }
  if (!isValidEmail(email)) {
    return res.status(400).json({ error: "Invalid email" });
  }
  const lead = await prisma.pulseLead.findUnique({ where: { sessionId } });
  if (!lead) {
    svcLog.warn("[pulse-lead otp] no lead for sessionId", { sessionId: sessionId.slice(0, 8) });
    return res.status(404).json({ error: "Lead not found" });
  }
  if (lead.email !== email) {
    svcLog.warn("[pulse-lead otp] email mismatch", { expected: lead.email, got: email });
    return res.status(404).json({ error: "Lead not found" });
  }
  const otp = generatePulseLeadOtp();
  const issued = await issuePulseLeadOtp(lead.id, otp);
  if (!issued.ok) {
    return res.status(issued.status).json({ error: issued.error });
  }
  const sent = await sendPulseLeadOtpEmail({ email: lead.email, name: lead.name, otp });
  if (!sent) {
    svcLog.error("[pulse-lead otp] email send failed", { email: lead.email });
    return res.status(500).json({ error: "Could not send verification email. Try again later." });
  }
  return res.json({ success: true });
});

/** POST /public/pulse-leads/verify-email-otp */
router.post("/pulse-leads/verify-email-otp", async (req: Request, res: Response) => {
  const ip = getClientIp(req);
  if (!(await checkPulseLeadConfirmRateLimit(ip))) {
    return res.status(429).json({ error: "Too many requests. Please slow down." });
  }
  const body = req.body ?? {};
  const sessionId = typeof body.sessionId === "string" ? body.sessionId.trim() : "";
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const otp = typeof body.otp === "string" ? body.otp : "";
  if (!sessionId || !email || !String(otp).trim()) {
    return res.status(400).json({ error: "sessionId, email, and otp required" });
  }
  const lead = await prisma.pulseLead.findUnique({ where: { sessionId } });
  if (!lead || lead.email !== email) {
    return res.status(404).json({ error: "Lead not found" });
  }
  const verified = await verifyPulseLeadOtp(lead.id, otp);
  if (!verified.ok) {
    return res.status(verified.status ?? 400).json({ error: verified.error });
  }

  let magicToken: string;
  try {
    ({ magicToken } = await autoApproveVerifiedPulseLead(lead.id));
  } catch (err) {
    svcLog.error("[pulse-lead verify-email-otp] auto-approve failed:", err instanceof Error ? err.message : err);
    return res.status(500).json({ error: "Verification succeeded but setup failed. Please contact support." });
  }

  const reloaded = await prisma.pulseLead.findUnique({ where: { id: lead.id } });
  const base = await pulseLeadAppBase();
  const registrationUrl = `${base}/auth/signup?pulseLead=${encodeURIComponent(magicToken)}`;

  let pulseScan: Awaited<ReturnType<typeof runProspectScanForLead>> = null;
  if (reloaded?.websiteUrl?.trim()) {
    pulseScan = await runProspectScanForLead({
      websiteUrl: reloaded.websiteUrl.trim(),
      email: reloaded.email,
    });
  }

  return res.json({
    verified: true,
    registrationUrl,
    ...(pulseScan ? { pulseScan } : {}),
  });
});

/** POST /public/pulse-leads — create lead (rate-limited) */
router.post("/pulse-leads", async (req: Request, res: Response) => {
  const ip = getClientIp(req);
  if (!(await checkPulseLeadIpRateLimit(ip))) {
    return res.status(429).json({ error: "Too many requests. Try again later." });
  }

  const body = req.body ?? {};
  const name = typeof body.name === "string" ? body.name.trim() : "";
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const phone = typeof body.phone === "string" ? body.phone.trim() : "";
  const businessName = typeof body.businessName === "string" ? body.businessName.trim() : "";
  const websiteUrl = typeof body.websiteUrl === "string" ? body.websiteUrl.trim() : "";
  const socialUrl = typeof body.socialUrl === "string" ? body.socialUrl.trim() : "";
  const industry = typeof body.industry === "string" ? body.industry.trim() : "";
  const country = typeof body.country === "string" ? body.country.trim() : "";
  const countryCode = typeof body.countryCode === "string" ? body.countryCode.trim() : "";
  const businessTypeRaw = typeof body.businessType === "string" ? body.businessType.trim() : "";
  let normalizedBusinessType: string;
  if (businessTypeRaw === "agency" || businessTypeRaw === "business_owner") {
    normalizedBusinessType = businessTypeRaw;
  } else if (!businessTypeRaw) {
    normalizedBusinessType = "business_owner";
  } else {
    return res.status(400).json({ error: "Invalid business type" });
  }
  const agentName = typeof body.agentName === "string" ? body.agentName.trim() : "Assistant";
  const sessionId = typeof body.sessionId === "string" ? body.sessionId.trim() : "";

  if (!name || !email || !phone || !businessName || !industry || !country || !sessionId) {
    return res.status(400).json({ error: "Missing required fields" });
  }
  if (!isValidEmail(email)) {
    return res.status(400).json({ error: "Invalid email" });
  }
  if (isDisposableEmailDomain(email)) {
    return res.status(400).json({ error: "Disposable email addresses are not accepted" });
  }

  const allDigits = normalizePhoneDigits(phone.replace(/^\+/, ""));
  const national = nationalDigitsFromInternational(allDigits, countryCode, country);
  if (!validatePhoneForCountry(country, national)) {
    return res.status(400).json({ error: "Invalid phone number for selected country" });
  }

  const ccDigits = normalizePhoneDigits(countryCode.replace(/^\+/, ""));
  const e164 =
    country === "OTHER"
      ? (phone.startsWith("+") ? phone : `+${allDigits}`)
      : `+${ccDigits}${national}`;

  const existing = await prisma.pulseLead.findUnique({ where: { sessionId } });
  if (existing) {
    return res.status(409).json({ error: "Session already registered" });
  }

  const short = generateConfirmCode();
  const confirmCode = `SABUJI-${short}`;
  const confirmCodeExp = new Date(Date.now() + 10 * 60 * 1000);
  const emailVerifyToken = generateEmailVerifyToken();

  const row = await prisma.pulseLead.create({
    data: {
      name,
      email,
      phone: e164,
      businessName,
      websiteUrl: websiteUrl || null,
      socialUrl: socialUrl || null,
      industry,
      country,
      countryCode,
      businessType: normalizedBusinessType,
      agentName,
      sessionId,
      confirmCode,
      confirmCodeExp,
      emailVerifyToken,
      status: "pending",
    },
  });

  return res.status(201).json({
    id: row.id,
    sessionId: row.sessionId,
  });
});

/** GET /public/pulse-leads/confirm-status?sessionId= */
router.get("/pulse-leads/confirm-status", async (req: Request, res: Response) => {
  const ip = getClientIp(req);
  if (!(await checkPulseLeadConfirmRateLimit(ip))) {
    return res.status(429).json({ error: "Too many requests. Please slow down." });
  }
  const sessionId = typeof req.query.sessionId === "string" ? req.query.sessionId : "";
  if (!sessionId) return res.status(400).json({ error: "sessionId required" });
  const row = await prisma.pulseLead.findUnique({ where: { sessionId } });
  if (!row) return res.status(404).json({ error: "Not found" });
  return res.json({ confirmed: row.phoneConfirmed, status: row.status });
});

/** GET /public/pulse-leads/verify-email?token= — double opt-in; may send registration email if already approved */
router.get("/pulse-leads/verify-email", async (req: Request, res: Response) => {
  const ip = getClientIp(req);
  if (!(await checkPulseLeadConfirmRateLimit(ip))) {
    return res.status(429).send("Too many requests. Please try again later.");
  }
  const token = typeof req.query.token === "string" ? req.query.token.trim() : "";
  if (token.length < 32) {
    return res.status(400).send("Invalid verification link.");
  }
  const row = await prisma.pulseLead.findUnique({ where: { emailVerifyToken: token } });
  if (!row) {
    return res.status(404).send("This verification link is invalid or was already used.");
  }

  await prisma.pulseLead.update({
    where: { id: row.id },
    data: { emailVerifiedAt: new Date(), emailVerifyToken: null },
  });

  try {
    await autoApproveVerifiedPulseLead(row.id);
  } catch (err) {
    svcLog.error("[pulse-lead verify-email] auto-approve failed:", err instanceof Error ? err.message : err);
  }

  const configured =
    (await resolveSetting("APP_URL"))?.replace(/\/$/, "") ||
    process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "") ||
    process.env.BASE_URL?.replace(/\/$/, "") ||
    "";
  const base =
    configured && !configured.includes("railway.app") ? configured : publicAppOrigin();
  return res.redirect(302, `${base}/pulse-scan?emailVerified=1`);
});

/** GET /public/pulse-leads/registration-preview?token= — prefill signup after admin approval (magic token) */
router.get("/pulse-leads/registration-preview", async (req: Request, res: Response) => {
  const ip = getClientIp(req);
  if (!(await checkPulseLeadConfirmRateLimit(ip))) {
    return res.status(429).json({ error: "Too many requests. Please slow down." });
  }
  const token = typeof req.query.token === "string" ? req.query.token.trim() : "";
  if (token.length < 32) {
    return res.status(400).json({ error: "Invalid token" });
  }
  const row = await prisma.pulseLead.findUnique({ where: { magicToken: token } });
  const validStatuses = new Set(["approved", "link_sent"]);
  if (!row || !validStatuses.has(row.status)) {
    return res.status(404).json({ error: "Invalid or expired invitation" });
  }
  if (!row.emailVerifiedAt) {
    return res.status(403).json({ error: "Verify your email first (check your inbox for the confirmation message)" });
  }
  return res.json({
    name: row.name,
    email: row.email,
    businessName: row.businessName,
    industry: row.industry,
  });
});

/** POST /public/pulse-leads/chat — AI reply after email verified (OTP or link) */
router.post("/pulse-leads/chat", async (req: Request, res: Response) => {
  const ip = getClientIp(req);
  if (!(await checkPulseLeadChatRateLimit(ip))) {
    return res.status(429).json({ error: "Too many requests. Please slow down." });
  }
  const body = req.body ?? {};
  const sessionId = typeof body.sessionId === "string" ? body.sessionId.trim() : "";
  const message = typeof body.message === "string" ? body.message.trim() : "";
  if (!sessionId || !message) return res.status(400).json({ error: "sessionId and message required" });

  const lead = await prisma.pulseLead.findUnique({ where: { sessionId } });
  if (!lead) return res.status(404).json({ error: "Not found" });
  if (!lead.emailVerifiedAt) {
    return res.status(403).json({ error: "Verify your email first" });
  }

  try {
    const reply = await runWithAiFallback(null, "pulse_chat", async ({ client, model }) => {
      const r = await client.messages.create({
        model,
        max_tokens: 1024,
        messages: [
          {
            role: "user",
            content: `${chatSystemPrompt(lead.agentName, lead.name)}\n\nUser message: ${message}`,
          },
        ],
      });
      const text = r.content?.[0]?.type === "text" ? (r.content[0] as { text: string }).text : "";
      return text.trim() || "I'm here to help — could you rephrase your question?";
    });
    return res.json({ reply });
  } catch (e) {
    if (e instanceof AiConfigError) {
      return res.status(503).json({ error: "AI is not configured" });
    }
    svcLog.error("[pulse-leads chat]", e);
    return res.status(500).json({ error: "Failed to generate reply" });
  }
});

export { router as pulseLeadsPublicRoutes };
