import { Router, type Request, type Response } from "express";
import { prisma } from "../lib/db";
import { isValidEmail, getServiceUrl, publicAppOrigin } from "@sabuji/shared";
import {
  isDisposableEmailDomain,
  validatePhoneForCountry,
  normalizePhoneDigits,
  nationalDigitsFromInternational,
  generateConfirmCode,
} from "../lib/pulse-lead-validation";
import { runWithAiFallback, AiConfigError } from "../lib/ai";
import { internalFetch } from "../lib/internal-fetch";
import {
  generateEmailVerifyToken,
  sendPulseLeadEmailVerification,
  tryDeliverPulseLeadRegistrationEmail,
} from "../lib/pulse-lead-messaging";
import { resolveSetting } from "../lib/platform-settings";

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

const RATE_WINDOW_MS = 60 * 60 * 1000;
const RATE_MAX = 5;
const ipHits = new Map<string, number[]>();

const CHAT_RATE_WINDOW_MS = 60 * 1000;
const CHAT_RATE_MAX = 10;
const chatHits = new Map<string, number[]>();

const CONFIRM_RATE_WINDOW_MS = 60 * 1000;
const CONFIRM_RATE_MAX = 20;
const confirmHits = new Map<string, number[]>();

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

const STORE_MAX_SIZE = 10_000;
let lastStoreCleanup = Date.now();

function cleanupStores(): void {
  const now = Date.now();
  if (now - lastStoreCleanup < 60_000) return;
  lastStoreCleanup = now;
  for (const [store, windowMs] of [
    [ipHits, RATE_WINDOW_MS],
    [chatHits, CHAT_RATE_WINDOW_MS],
    [confirmHits, CONFIRM_RATE_WINDOW_MS],
  ] as [Map<string, number[]>, number][]) {
    const cutoff = now - windowMs;
    for (const [key, arr] of store) {
      const filtered = arr.filter((t) => t > cutoff);
      if (filtered.length === 0) store.delete(key);
      else store.set(key, filtered);
    }
    if (store.size > STORE_MAX_SIZE) {
      const excess = store.size - STORE_MAX_SIZE;
      const iter = store.keys();
      for (let i = 0; i < excess; i++) {
        const next = iter.next();
        if (!next.done) store.delete(next.value);
      }
    }
  }
}

function slidingWindowCheck(store: Map<string, number[]>, key: string, windowMs: number, max: number): boolean {
  cleanupStores();
  const now = Date.now();
  const windowStart = now - windowMs;
  let arr = store.get(key) ?? [];
  arr = arr.filter((t) => t > windowStart);
  if (arr.length >= max) {
    store.set(key, arr);
    return false;
  }
  arr.push(now);
  store.set(key, arr);
  return true;
}

function rateLimitOk(ip: string): boolean {
  return slidingWindowCheck(ipHits, ip, RATE_WINDOW_MS, RATE_MAX);
}

function chatRateLimitOk(ip: string): boolean {
  return slidingWindowCheck(chatHits, ip, CHAT_RATE_WINDOW_MS, CHAT_RATE_MAX);
}

function confirmRateLimitOk(ip: string): boolean {
  return slidingWindowCheck(confirmHits, ip, CONFIRM_RATE_WINDOW_MS, CONFIRM_RATE_MAX);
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

/** POST /public/pulse-leads — create lead (rate-limited) */
router.post("/pulse-leads", async (req: Request, res: Response) => {
  const ip = getClientIp(req);
  if (!rateLimitOk(ip)) {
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
  const businessType = typeof body.businessType === "string" ? body.businessType.trim() : "";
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
      businessType,
      agentName,
      sessionId,
      confirmCode,
      confirmCodeExp,
      emailVerifyToken,
      status: "pending",
    },
  });

  void sendPulseLeadEmailVerification({
    id: row.id,
    email: row.email,
    name: row.name,
    emailVerifyToken,
  }).catch(() => {});

  return res.status(201).json({
    id: row.id,
    sessionId: row.sessionId,
    confirmCode,
    confirmCodeExp: row.confirmCodeExp?.toISOString(),
    emailVerificationSent: true,
  });
});

/** GET /public/pulse-leads/confirm-status?sessionId= */
router.get("/pulse-leads/confirm-status", async (req: Request, res: Response) => {
  const ip = getClientIp(req);
  if (!confirmRateLimitOk(ip)) {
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
  if (!confirmRateLimitOk(ip)) {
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

  await tryDeliverPulseLeadRegistrationEmail(row.id).catch(() => {});

  const configured =
    (await resolveSetting("APP_URL"))?.replace(/\/$/, "") ||
    process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "") ||
    process.env.BASE_URL?.replace(/\/$/, "") ||
    "";
  const base =
    configured && !configured.includes("railway.app") ? configured : publicAppOrigin();
  return res.redirect(302, `${base}/pulse?emailVerified=1`);
});

/** GET /public/pulse-leads/registration-preview?token= — prefill signup after admin approval (magic token) */
router.get("/pulse-leads/registration-preview", async (req: Request, res: Response) => {
  const ip = getClientIp(req);
  if (!confirmRateLimitOk(ip)) {
    return res.status(429).json({ error: "Too many requests. Please slow down." });
  }
  const token = typeof req.query.token === "string" ? req.query.token.trim() : "";
  if (token.length < 32) {
    return res.status(400).json({ error: "Invalid token" });
  }
  const row = await prisma.pulseLead.findUnique({ where: { magicToken: token } });
  if (!row || row.status !== "approved") {
    return res.status(404).json({ error: "Invalid or expired invitation" });
  }
  if (!row.emailVerifiedAt) {
    return res.status(403).json({ error: "Verify your email first (check your inbox for the confirmation message)" });
  }
  if (!row.phoneConfirmed) {
    return res.status(403).json({ error: "This invitation is not active yet" });
  }
  return res.json({
    name: row.name,
    email: row.email,
    businessName: row.businessName,
    industry: row.industry,
  });
});

/** POST /public/pulse-leads/chat — AI reply only after phone confirmed */
router.post("/pulse-leads/chat", async (req: Request, res: Response) => {
  const ip = getClientIp(req);
  if (!chatRateLimitOk(ip)) {
    return res.status(429).json({ error: "Too many requests. Please slow down." });
  }
  const body = req.body ?? {};
  const sessionId = typeof body.sessionId === "string" ? body.sessionId.trim() : "";
  const message = typeof body.message === "string" ? body.message.trim() : "";
  if (!sessionId || !message) return res.status(400).json({ error: "sessionId and message required" });

  const lead = await prisma.pulseLead.findUnique({ where: { sessionId } });
  if (!lead) return res.status(404).json({ error: "Not found" });
  if (!lead.phoneConfirmed) {
    return res.status(403).json({ error: "Confirm your WhatsApp number first" });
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
    console.error("[pulse-leads chat]", e);
    return res.status(500).json({ error: "Failed to generate reply" });
  }
});

export { router as pulseLeadsPublicRoutes };
