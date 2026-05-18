import express, { Router } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import crypto from "crypto";
import { prisma } from "../lib/db";
import { internalFetch } from "../lib/internal-fetch";
import { sendPasswordResetEmail } from "../lib/email";
import { baseLogger, publicAppOrigin, isValidEmail, verifyTurnstile } from "@sabuji/shared";
import { getServiceUrl } from "../lib/env";
import { loginRateLimit } from "../middleware/login-rate-limit";
import type { JwtPayload } from "@sabuji/types";
import { resolvePermissions } from "@sabuji/types";
import {
  generateCodeVerifier,
  generateCodeChallengeS256,
  signPkceState,
  verifyPkceState,
} from "../lib/oauth-pkce";
import {
  createRefreshToken,
  rotateRefreshToken,
  revokeAllUserTokens,
} from "../lib/refresh-tokens";
import { denyToken } from "../lib/token-denylist";
import { validatePassword } from "../lib/password-policy";
import { isDisposableSignupEmail } from "../lib/disposable-email";
import { generateSignupOtp, issueSignupOtp, verifySignupOtp } from "../lib/otp";
import { sendSignupOtpEmail } from "../lib/send-otp-email";
import { resolveSetting } from "../lib/platform-settings";

async function checkTurnstile(token: string): Promise<boolean> {
  const remoteSecret = await resolveSetting("TURNSTILE_SECRET_KEY");
  const envSecret = process.env.TURNSTILE_SECRET_KEY?.trim() ?? "";
  const hasAnySecret = !!(remoteSecret?.trim() || envSecret);
  if (!hasAnySecret) return true;

  if (await verifyTurnstile(token, remoteSecret)) return true;
  if (envSecret && remoteSecret?.trim() && envSecret !== remoteSecret.trim()) {
    baseLogger.warn(
      { event: "turnstile_verify_retry", reason: "remote_secret_mismatch_trying_env" },
      "security",
    );
    if (await verifyTurnstile(token, envSecret)) return true;
  }

  const skipOnChallengeFail = process.env.TURNSTILE_FAIL_OPEN === "1";
  if (skipOnChallengeFail) {
    baseLogger.warn(
      { event: "turnstile_fail_open", tokenLen: token?.length ?? 0 },
      "security",
    );
    return true;
  }
  return false;
}

const router = Router();

const SIGNUP_VERIFY_JWT_TYP = "signup_email_verify";

function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET?.trim();
  if (!secret) throw new Error("JWT_SECRET not set");
  return secret;
}


async function isAgencySuspended(agencyId: string | null): Promise<boolean> {
  if (!agencyId) return false;
  const platformUrl = getServiceUrl("PLATFORM_SERVICE_URL", "http://localhost:4002");
  try {
    const res = await internalFetch(`${platformUrl}/internal/agency/${agencyId}/suspended`);
    if (!res.ok) {
      baseLogger.warn({ status: res.status, agencyId }, "isAgencySuspended: platform returned non-OK");
      return false;
    }
    const data = await res.json();
    return data.suspended === true;
  } catch (e) {
    baseLogger.error({ agencyId, err: e instanceof Error ? e.message : e }, "isAgencySuspended: failed to reach platform service");
    return false;
  }
}

async function getStakeholderMemberships(userId: string): Promise<{ clientId: string; role: string }[]> {
  const clientsUrl = getServiceUrl("CLIENTS_SERVICE_URL", "http://localhost:4003");
  try {
    const res = await internalFetch(`${clientsUrl}/internal/users/${userId}/stakeholder-memberships`);
    if (!res.ok) return [];
    const data = await res.json();
    return data.memberships ?? [];
  } catch {
    return [];
  }
}

async function getCustomRolePermissions(customRoleId: string | null): Promise<string[] | undefined> {
  if (!customRoleId) return undefined;
  const platformUrl = getServiceUrl("PLATFORM_SERVICE_URL", "http://localhost:4002");
  try {
    const res = await internalFetch(`${platformUrl}/internal/roles/${customRoleId}`);
    if (!res.ok) return undefined;
    const data = await res.json();
    return Array.isArray(data.permissions) ? data.permissions : undefined;
  } catch {
    return undefined;
  }
}

function signToken(payload: Omit<JwtPayload, "iat" | "exp">): string {
  const jti = crypto.randomUUID();
  // Default to 7d to match .env.example. Auto-refresh is not implemented in the frontend,
  // so shorter TTLs (e.g. 15m) would cause frequent logouts. The jti denylist provides
  // explicit revocation on logout for security.
  return jwt.sign({ ...payload, jti }, getJwtSecret(), { algorithm: "HS256", expiresIn: process.env.JWT_EXPIRY ?? "7d" } as jwt.SignOptions);
}

/** POST /login */
router.post("/login", loginRateLimit, async (req, res) => {
  try {
    const { email, password } = req.body ?? {};
    if (!email || !password) {
      return res.status(400).json({ error: "Email and password required" });
    }
    const user = await prisma.user.findUnique({
      where: { email: String(email).trim().toLowerCase() },
      select: { id: true, email: true, name: true, password: true, agencyId: true, agencyRole: true, customRoleId: true, emailVerified: true },
    });
    const clientIp = req.headers["x-forwarded-for"]?.toString().split(",")[0]?.trim() || req.ip || "unknown";
    if (!user) {
      baseLogger.warn({ event: "login_failed", email: String(email).trim().toLowerCase(), ip: clientIp, reason: "user_not_found" }, "security");
      return res.status(401).json({ error: "Invalid credentials" });
    }

    const match = await bcrypt.compare(String(password), user.password);
    if (!match) {
      baseLogger.warn({ event: "login_failed", userId: user.id, ip: clientIp, reason: "wrong_password" }, "security");
      return res.status(401).json({ error: "Invalid credentials" });
    }

    const refreshTokenPromise = createRefreshToken(user.id).catch((rtErr) => {
      baseLogger.warn({ err: rtErr instanceof Error ? rtErr.message : rtErr }, "refresh_token_creation_failed");
      return null;
    });

    const [suspended, memberships, customPerms, rtResult] = await Promise.all([
      isAgencySuspended(user.agencyId),
      getStakeholderMemberships(user.id),
      getCustomRolePermissions(user.customRoleId),
      refreshTokenPromise,
    ]);
    if (suspended) return res.status(403).json({ error: "Agency account is suspended" });
    const perms = resolvePermissions(user.agencyRole, {
      customPermissions: customPerms,
    });
    const token = signToken({
      sub: user.id,
      email: user.email,
      name: user.name,
      agencyId: user.agencyId,
      agencyRole: user.agencyRole,
      isPlatformAdmin: user.agencyId === null && user.agencyRole === "PLATFORM_ADMIN",
      permissions: [...perms],
      stakeholderClients: memberships as { clientId: string; role: "CLIENT_ADMIN" | "CLIENT_EDITOR" | "CLIENT_VIEWER" }[],
      emailVerified: user.emailVerified !== false,
    });
    const refreshTokenStr = rtResult?.token;
    baseLogger.info({ event: "login_success", userId: user.id, ip: clientIp }, "security");
    return res.json({ token, ...(refreshTokenStr ? { refreshToken: refreshTokenStr } : {}), user: { id: user.id, email: user.email, name: user.name } });
  } catch (e) {
    baseLogger.error({ err: e instanceof Error ? e.message : e }, "login_error");
    return res.status(500).json({ error: "Internal server error" });
  }
});

/** POST /signup/send-otp — send 6-digit code for email/password signup */
router.post("/signup/send-otp", loginRateLimit, async (req, res) => {
  try {
    const turnstileToken =
      typeof req.body?.turnstileToken === "string" ? req.body.turnstileToken.trim() : "";
    if (!(await checkTurnstile(turnstileToken))) {
      return res.status(403).json({ error: "Captcha verification failed. Please try again." });
    }
    const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
    if (!email || !isValidEmail(email)) {
      return res.status(400).json({ error: "Valid email is required" });
    }
    if (isDisposableSignupEmail(email)) {
      return res.status(400).json({ error: "Please use a business email address" });
    }
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) return res.status(400).json({ error: "Email already exists" });

    const otp = generateSignupOtp();
    const issued = await issueSignupOtp(email, otp);
    if (!issued.ok) {
      return res.status(issued.status).json({ error: issued.error });
    }
    const sent = await sendSignupOtpEmail(email, otp);
    if (!sent) {
      return res.status(500).json({ error: "Could not send verification email. Try again later." });
    }
    return res.json({ success: true });
  } catch (e) {
    baseLogger.error({ err: e instanceof Error ? e.message : e }, "signup_send_otp_error");
    return res.status(500).json({ error: "Internal server error" });
  }
});

/** POST /signup/verify-otp — validate code; returns short-lived token for POST /signup */
router.post("/signup/verify-otp", loginRateLimit, async (req, res) => {
  try {
    const turnstileToken =
      typeof req.body?.turnstileToken === "string" ? req.body.turnstileToken.trim() : "";
    if (!(await checkTurnstile(turnstileToken))) {
      return res.status(403).json({ error: "Captcha verification failed. Please try again." });
    }
    const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
    const otp = typeof req.body?.otp === "string" ? req.body.otp : "";
    if (!email || !isValidEmail(email)) {
      return res.status(400).json({ error: "Valid email is required" });
    }
    if (!String(otp).trim()) {
      return res.status(400).json({ error: "Verification code is required" });
    }
    const result = await verifySignupOtp(email, otp);
    if (!result.valid) {
      return res.status(400).json({ error: result.error ?? "Verification failed" });
    }
    const emailVerifyToken = jwt.sign(
      { typ: SIGNUP_VERIFY_JWT_TYP, email },
      getJwtSecret(),
      { algorithm: "HS256", expiresIn: "15m" } as jwt.SignOptions
    );
    return res.json({ verified: true, emailVerifyToken });
  } catch (e) {
    baseLogger.error({ err: e instanceof Error ? e.message : e }, "signup_verify_otp_error");
    return res.status(500).json({ error: "Internal server error" });
  }
});

/** POST /signup */
router.post("/signup", loginRateLimit, async (req, res) => {
  try {
    const turnstileToken =
      typeof req.body?.turnstileToken === "string" ? req.body.turnstileToken.trim() : "";
    if (!(await checkTurnstile(turnstileToken))) {
      return res.status(403).json({ error: "Captcha verification failed. Please try again." });
    }
    const { name, email, password, gdprConsent } = req.body ?? {};
    if (!name || !email || !password) {
      return res.status(400).json({ error: "Missing required fields" });
    }
    if (!gdprConsent) {
      return res.status(400).json({ error: "You must accept the privacy policy and terms of service to create an account" });
    }
    const pwCheck = validatePassword(password);
    if (!pwCheck.valid) {
      return res.status(400).json({ error: pwCheck.message });
    }
    if (isDisposableSignupEmail(String(email))) {
      return res.status(400).json({ error: "Please use a business email address" });
    }
    const existing = await prisma.user.findUnique({
      where: { email: String(email).trim().toLowerCase() },
    });
    if (existing) return res.status(400).json({ error: "Email already exists" });

    const count = await prisma.user.count();

    const emailVerifyTokenRaw =
      typeof req.body.emailVerifyToken === "string" ? req.body.emailVerifyToken.trim() : "";
    if (count > 0) {
      if (!emailVerifyTokenRaw) {
        return res.status(400).json({ error: "Email verification required. Request a code first." });
      }
      try {
        const payload = jwt.verify(emailVerifyTokenRaw, getJwtSecret(), {
          algorithms: ["HS256"],
        }) as jwt.JwtPayload & { typ?: string; email?: string };
        if (payload.typ !== SIGNUP_VERIFY_JWT_TYP || payload.email !== String(email).trim().toLowerCase()) {
          return res.status(400).json({ error: "Invalid or expired verification. Request a new code." });
        }
      } catch {
        return res.status(400).json({ error: "Invalid or expired verification. Request a new code." });
      }
    }

    const consentNow = new Date();
    const consentIp = req.headers["x-forwarded-for"]?.toString().split(",")[0]?.trim() ?? req.ip ?? null;
    const consentUa = req.headers["user-agent"] ?? null;

    if (count === 0) {
      const hashed = await bcrypt.hash(String(password), 12);
      const user = await prisma.user.create({
        data: {
          name: String(name).trim(),
          email: String(email).trim().toLowerCase(),
          password: hashed,
          agencyId: null,
          agencyRole: "PLATFORM_ADMIN",
          gdprConsentAt: consentNow,
          termsAcceptedAt: consentNow,
        },
      });
      await prisma.consentLog.create({
        data: { userId: user.id, action: "signup_gdpr_terms", ip: consentIp, userAgent: consentUa },
      });
      return res.status(201).json({ user: { id: user.id, email: user.email, name: user.name } });
    }

    const ref = typeof req.body.ref === "string" ? req.body.ref.trim() : undefined;
    const couponCode = typeof req.body.couponCode === "string" ? req.body.couponCode.trim() : undefined;
    const pulseLeadToken =
      typeof req.body.pulseLeadToken === "string" && req.body.pulseLeadToken.trim().length >= 32
        ? req.body.pulseLeadToken.trim()
        : undefined;
    const platformUrl = getServiceUrl("PLATFORM_SERVICE_URL", "http://localhost:4002");
    const createRes = await internalFetch(`${platformUrl}/internal/create-agency-with-user`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: String(name).trim(),
        email: String(email).trim().toLowerCase(),
        password: String(password),
        ...(ref ? { ref } : {}),
        ...(couponCode ? { couponCode } : {}),
        ...(pulseLeadToken ? { pulseLeadToken } : {}),
      }),
    });
    if (!createRes.ok) {
      const err = await createRes.json().catch(() => ({}));
      return res.status(createRes.status).json(err);
    }
    const result = await createRes.json();
    const userId = result.user?.id;
    if (userId) {
      await prisma.user.update({
        where: { id: userId },
        data: { gdprConsentAt: consentNow, termsAcceptedAt: consentNow },
      }).catch(() => {});
      await prisma.consentLog.create({
        data: { userId, action: "signup_gdpr_terms", ip: consentIp, userAgent: consentUa },
      }).catch(() => {});
    }
    return res.status(201).json({ user: result.user });
  } catch (e) {
    baseLogger.error({ err: e instanceof Error ? e.message : e }, "signup_error");
    return res.status(500).json({ error: "Internal server error" });
  }
});

/** POST /refresh - Rotating refresh token flow. Body: { refreshToken }. Returns new access + refresh tokens. */
router.post("/refresh", loginRateLimit, async (req, res) => {
  try {
    const incomingRefreshToken = req.body?.refreshToken;
    if (!incomingRefreshToken || typeof incomingRefreshToken !== "string") {
      return res.status(401).json({ error: "Refresh token required" });
    }

    const rotated = await rotateRefreshToken(incomingRefreshToken);
    if (!rotated) {
      return res.status(401).json({ error: "Invalid or expired refresh token" });
    }

    const user = await prisma.user.findUnique({
      where: { id: rotated.userId },
      select: { id: true, email: true, name: true, agencyId: true, agencyRole: true, customRoleId: true, emailVerified: true },
    });
    if (!user) return res.status(401).json({ error: "User not found" });

    const suspended = await isAgencySuspended(user.agencyId);
    if (suspended) return res.status(403).json({ error: "Agency account is suspended" });

    const [memberships, customPerms] = await Promise.all([
      getStakeholderMemberships(user.id),
      getCustomRolePermissions(user.customRoleId),
    ]);
    const refreshPerms = resolvePermissions(user.agencyRole, {
      customPermissions: customPerms,
    });
    const newToken = signToken({
      sub: user.id,
      email: user.email,
      name: user.name,
      agencyId: user.agencyId,
      agencyRole: user.agencyRole,
      isPlatformAdmin: user.agencyId === null && user.agencyRole === "PLATFORM_ADMIN",
      permissions: [...refreshPerms],
      stakeholderClients: memberships as { clientId: string; role: "CLIENT_ADMIN" | "CLIENT_EDITOR" | "CLIENT_VIEWER" }[],
      emailVerified: user.emailVerified !== false,
    });
    return res.json({ token: newToken, refreshToken: rotated.token });
  } catch (e) {
    baseLogger.error({ err: e instanceof Error ? e.message : e }, "refresh_error");
    return res.status(401).json({ error: "Invalid or expired refresh token" });
  }
});

/** POST /logout - Invalidate current access token (via jti denylist) and optionally revoke refresh token */
router.post("/logout", async (req, res) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader?.startsWith("Bearer ")) {
      return res.json({ success: true });
    }
    const accessToken = authHeader.slice(7);
    let decoded: { sub?: string; jti?: string; exp?: number } | undefined;
    try {
      decoded = jwt.verify(accessToken, getJwtSecret(), { algorithms: ["HS256"] }) as typeof decoded;
    } catch {
      return res.json({ success: true });
    }
    if (decoded?.jti && decoded?.exp) {
      await denyToken(decoded.jti, decoded.sub ?? null, new Date(decoded.exp * 1000), "logout");
    }
    if (decoded?.sub) {
      await revokeAllUserTokens(decoded.sub).catch(() => {});
    }
    const clientIp = req.headers["x-forwarded-for"]?.toString().split(",")[0]?.trim() || req.ip || "unknown";
    baseLogger.info({ event: "logout", userId: decoded?.sub, ip: clientIp }, "security");
    return res.json({ success: true });
  } catch (e) {
    baseLogger.error({ err: e instanceof Error ? e.message : e }, "logout_error");
    return res.json({ success: true });
  }
});

/** POST /forgot-password */
router.post("/forgot-password", loginRateLimit, async (req, res) => {
  try {
    const { email } = req.body ?? {};
    if (!email || typeof email !== "string") {
      return res.status(400).json({ error: "Email is required" });
    }
    const normalized = email.trim().toLowerCase();
    const user = await prisma.user.findUnique({ where: { email: normalized } });
    const msg = "If that email is registered, you will receive a reset link.";
    if (!user) return res.json({ message: msg });

    const resetToken = crypto.randomBytes(32).toString("hex");
    const expiresAt = new Date();
    expiresAt.setHours(expiresAt.getHours() + 1);
    await prisma.passwordResetToken.create({
      data: { email: user.email, token: resetToken, expiresAt },
    });
    const baseUrl = publicAppOrigin();
    /** Fragment keeps token off server request logs & most Referer headers (client reads hash only). */
    const resetLink = `${baseUrl}/auth/reset-password#token=${encodeURIComponent(resetToken)}`;
    if (process.env.NODE_ENV !== "production") {
      baseLogger.info({ email: user.email, resetLink, dev: true }, "password_reset_link");
    }
    const sent = await sendPasswordResetEmail(user.email, resetLink);
    if (!sent) {
      baseLogger.error({ email: user.email }, "password_reset_email_failed");
      return res.status(503).json({
        error: "Unable to send email right now. Try again later or contact support.",
      });
    }
    return res.json({ message: msg });
  } catch (e) {
    baseLogger.error({ err: e instanceof Error ? e.message : e }, "forgot_password_error");
    return res.status(500).json({ error: "Something went wrong" });
  }
});

/** POST /reset-password */
router.post("/reset-password", loginRateLimit, async (req, res) => {
  try {
    const { token, newPassword } = req.body ?? {};
    if (!token || typeof token !== "string") {
      return res.status(400).json({ error: "Invalid or expired reset link" });
    }
    const pwResetCheck = validatePassword(newPassword);
    if (!pwResetCheck.valid) {
      return res.status(400).json({ error: pwResetCheck.message });
    }
    const record = await prisma.passwordResetToken.findUnique({ where: { token } });
    if (!record || record.expiresAt < new Date()) {
      return res.status(400).json({ error: "Invalid or expired reset link" });
    }
    const hashed = await bcrypt.hash(newPassword, 12);
    await prisma.$transaction([
      prisma.user.update({ where: { email: record.email }, data: { password: hashed } }),
      prisma.passwordResetToken.delete({ where: { id: record.id } }),
    ]);
    baseLogger.info({ event: "password_reset", email: record.email }, "security");
    return res.json({ message: "Password updated. You can sign in now." });
  } catch (e) {
    baseLogger.error({ err: e instanceof Error ? e.message : e }, "reset_password_error");
    return res.status(500).json({ error: "Something went wrong" });
  }
});

/** JWT auth middleware - sets req.user to JwtPayload */
function requireAuth(
  req: express.Request & { user?: JwtPayload },
  res: express.Response,
  next: express.NextFunction
): void {
  const auth = req.headers.authorization;
  const token = auth?.replace(/^Bearer\s+/i, "");
  if (!token) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  try {
    req.user = jwt.verify(token, getJwtSecret(), { algorithms: ["HS256"] }) as JwtPayload;
    next();
  } catch {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
}

/** POST /me/delete - GDPR account deletion (requires Authorization Bearer + password). Permanently anonymizes user and removes data across services. */
router.post("/me/delete", requireAuth as any, async (req: any, res) => {
  const payload = req.user as JwtPayload;
  const { password } = req.body ?? {};
  if (!password || typeof password !== "string") {
    return res.status(400).json({ error: "Password required to confirm deletion" });
  }
  const user = await prisma.user.findUnique({
    where: { id: payload.sub },
    select: { id: true, email: true, password: true },
  });
  if (!user) return res.status(404).json({ error: "User not found" });
  const match = await bcrypt.compare(String(password), user.password);
  if (!match) return res.status(401).json({ error: "Invalid password" });

  const platformUrl = getServiceUrl("PLATFORM_SERVICE_URL", "http://localhost:4002");
  const clientsUrl = getServiceUrl("CLIENTS_SERVICE_URL", "http://localhost:4003");
  const socialUrl = getServiceUrl("SOCIAL_SERVICE_URL", "http://localhost:4004");

  const serviceErrors: string[] = [];
  try {
    const pRes = await internalFetch(`${platformUrl}/internal/users/${user.id}/delete`, { method: "POST" });
    if (!pRes.ok) serviceErrors.push(`platform: ${pRes.status}`);
  } catch (e) {
    serviceErrors.push(`platform: ${e instanceof Error ? e.message : "unreachable"}`);
  }
  try {
    const cRes = await internalFetch(`${clientsUrl}/internal/users/${user.id}/delete`, { method: "POST" });
    if (!cRes.ok) serviceErrors.push(`clients: ${cRes.status}`);
  } catch (e) {
    serviceErrors.push(`clients: ${e instanceof Error ? e.message : "unreachable"}`);
  }
  try {
    const sRes = await internalFetch(`${socialUrl}/internal/users/${user.id}/delete`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ agencyId: payload.agencyId }),
    });
    if (!sRes.ok) serviceErrors.push(`social: ${sRes.status}`);
  } catch (e) {
    serviceErrors.push(`social: ${e instanceof Error ? e.message : "unreachable"}`);
  }

  if (serviceErrors.length > 0) {
    baseLogger.warn({ userId: user.id, serviceErrors }, "gdpr_delete_partial_failures");
  }

  await revokeAllUserTokens(user.id).catch(() => {});

  const deletedEmail = `deleted-${user.id}@deleted.local`;
  const randomPassword = await bcrypt.hash(crypto.randomBytes(32).toString("hex"), 12);
  await prisma.$transaction([
    prisma.user.update({
      where: { id: user.id },
      data: {
        email: deletedEmail,
        name: "Deleted User",
        password: randomPassword,
        agencyId: null,
        agencyRole: "AGENCY_VIEWER",
        profileImage: null,
        stripeId: null,
      },
    }),
    prisma.insight.deleteMany({ where: { userId: user.id } }),
    prisma.oAuthAccount.deleteMany({ where: { userId: user.id } }),
    prisma.passwordResetToken.deleteMany({ where: { email: user.email } }),
    prisma.magicLinkToken.deleteMany({ where: { email: user.email } }),
  ]);

  return res.json({ ok: true, message: "Account deleted. You have been signed out." });
});

/** POST /me/export - GDPR data export (requires Authorization Bearer). Returns JSON of all user data across services. */
router.post("/me/export", requireAuth as any, async (req: any, res) => {
  const payload = req.user as JwtPayload;
  const userId = payload.sub;
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, email: true, name: true, profileImage: true, subscription: true, agencyId: true, agencyRole: true, createdAt: true, updatedAt: true },
  });
  if (!user) return res.status(404).json({ error: "User not found" });

  const insights = await prisma.insight.findMany({
    where: { userId },
    select: { id: true, title: true, description: true, category: true, createdAt: true },
  });

  const platformUrl = getServiceUrl("PLATFORM_SERVICE_URL", "http://localhost:4002");
  const clientsUrl = getServiceUrl("CLIENTS_SERVICE_URL", "http://localhost:4003");
  const socialUrl = getServiceUrl("SOCIAL_SERVICE_URL", "http://localhost:4004");
  let platformData: { agency: unknown; notifications: unknown[] } = { agency: null, notifications: [] };
  let clientsData: { stakeholderMemberships: unknown[]; clientsCreated: unknown[]; approvalRequests: unknown[] } = {
    stakeholderMemberships: [],
    clientsCreated: [],
    approvalRequests: [],
  };
  let socialData: { connections: unknown[]; publishJobs: unknown[] } = { connections: [], publishJobs: [] };

  try {
    const platformRes = await internalFetch(
      `${platformUrl}/internal/users/${userId}/export-data${user.agencyId ? `?agencyId=${encodeURIComponent(user.agencyId)}` : ""}`
    );
    if (platformRes.ok) platformData = await platformRes.json();
  } catch {
    /* continue with partial export */
  }
  try {
    const clientsRes = await internalFetch(`${clientsUrl}/internal/users/${userId}/export-data`);
    if (clientsRes.ok) clientsData = await clientsRes.json();
  } catch {
    /* continue with partial export */
  }
  try {
    const socialRes = await internalFetch(
      `${socialUrl}/internal/users/${userId}/export-data${user.agencyId ? `?agencyId=${encodeURIComponent(user.agencyId)}` : ""}`
    );
    if (socialRes.ok) socialData = await socialRes.json();
  } catch {
    /* continue with partial export */
  }

  const exportPayload = {
    exportedAt: new Date().toISOString(),
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
      profileImage: user.profileImage,
      subscription: user.subscription,
      agencyId: user.agencyId,
      agencyRole: user.agencyRole,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    },
    insights,
    platform: platformData,
    clients: clientsData,
    social: socialData,
  };

  res.setHeader("Content-Type", "application/json");
  res.setHeader("Content-Disposition", `attachment; filename="sabuji-data-export-${userId}-${Date.now()}.json"`);
  return res.json(exportPayload);
});

/** GET /me - current user profile (requires Authorization Bearer) */
router.get("/me", requireAuth as any, async (req: any, res) => {
  const payload = req.user as JwtPayload;
  const user = await prisma.user.findUnique({
    where: { id: payload.sub },
    select: { id: true, email: true, name: true, profileImage: true, agencyId: true, agencyRole: true, emailVerified: true, password: true },
  });
  if (!user) return res.status(404).json({ error: "User not found" });
  const needsPasswordSetup = !user.password || user.password.length === 0;
  const { password: _p, ...rest } = user;
  return res.json({
    ...rest,
    isPlatformAdmin: user.agencyId === null && user.agencyRole === "PLATFORM_ADMIN",
    emailVerified: user.emailVerified !== false,
    needsPasswordSetup,
  });
});

/** PATCH /profile - update name/password (requires Authorization Bearer) */
router.patch("/profile", requireAuth as any, async (req: any, res) => {
  const payload = req.user as JwtPayload;
  const body = req.body ?? {};
  const { name, currentPassword, newPassword } = body;
  const updates: { name?: string; password?: string } = {};
  if (typeof name === "string" && name.trim()) updates.name = name.trim();

  if (newPassword != null && typeof newPassword === "string") {
    const pwProfileCheck = validatePassword(newPassword);
    if (!pwProfileCheck.valid) {
      return res.status(400).json({ error: pwProfileCheck.message });
    }
    const user = await prisma.user.findUnique({ where: { id: payload.sub }, select: { password: true } });
    if (!user) return res.status(404).json({ error: "User not found" });
    const noPassword = !user.password || user.password.length === 0;
    if (noPassword) {
      updates.password = await bcrypt.hash(newPassword, 12);
    } else if (currentPassword != null) {
      const match = await bcrypt.compare(String(currentPassword), user.password);
      if (!match) return res.status(400).json({ error: "Current password is incorrect" });
      updates.password = await bcrypt.hash(newPassword, 12);
    } else {
      return res.status(400).json({ error: "Current password is required to change your password" });
    }
  }

  if (Object.keys(updates).length === 0) {
    return res.status(400).json({ error: "No valid updates" });
  }
  await prisma.user.update({ where: { id: payload.sub }, data: updates });
  if (updates.password) {
    baseLogger.info({ event: "password_changed", userId: payload.sub }, "security");
  }
  return res.json({ ok: true });
});

/** GET /agency/users - list users for current agency (JWT) */
router.get("/agency/users", requireAuth as any, async (req: any, res) => {
  const payload = req.user as JwtPayload;
  if (!payload.agencyId) return res.status(400).json({ error: "Platform admin: list users via an agency context" });
  const allowed = ["AGENCY_SUPER_ADMIN", "AGENCY_ADMIN", "AGENCY_EDITOR", "AGENCY_VIEWER"].includes(payload.agencyRole);
  if (!allowed) return res.status(403).json({ error: "Forbidden" });
  const users = await prisma.user.findMany({
    where: { agencyId: payload.agencyId },
    select: { id: true, email: true, name: true, agencyRole: true, createdAt: true },
    orderBy: { createdAt: "asc" },
  });
  return res.json(users);
});

/** POST /oauth/google/authorize — Google sign-in URL with PKCE (use this from the browser) */
router.post("/oauth/google/authorize", loginRateLimit, async (req, res) => {
  try {
    const [clientId, clientSecret] = await Promise.all([
      resolveSetting("GOOGLE_CLIENT_ID"),
      resolveSetting("GOOGLE_CLIENT_SECRET"),
    ]);
    if (!clientId || !clientSecret) return res.status(503).json({ error: "Google OAuth not configured" });
    const redirectUri =
      (req.body?.redirectUri as string) || `${publicAppOrigin()}/auth/callback/google`;
    const verifier = generateCodeVerifier();
    const challenge = generateCodeChallengeS256(verifier);
    const state = signPkceState({ pv: verifier, typ: "google_oauth" }, getJwtSecret());
    const scope = (await resolveSetting("GOOGLE_OAUTH_SCOPES")) || "openid email profile";
    const params = new URLSearchParams({
      client_id: clientId,
      redirect_uri: redirectUri,
      response_type: "code",
      scope,
      state,
      code_challenge: challenge,
      code_challenge_method: "S256",
      access_type: "offline",
      prompt: "consent",
    });
    const authorizationUrl = `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
    return res.json({ authorizationUrl, state });
  } catch (e) {
    baseLogger.error({ err: e instanceof Error ? e.message : e }, "google_oauth_authorize_error");
    return res.status(500).json({ error: "Internal server error" });
  }
});

/** POST /oauth/google — exchange Google auth code for Sabuji JWT */
router.post("/oauth/google", loginRateLimit, async (req, res) => {
  try {
    const { code, redirectUri, state: stateBody, codeVerifier: codeVerifierBody } = req.body ?? {};
    if (!code) return res.status(400).json({ error: "Authorization code required" });

    const [clientId, clientSecret] = await Promise.all([
      resolveSetting("GOOGLE_CLIENT_ID"),
      resolveSetting("GOOGLE_CLIENT_SECRET"),
    ]);
    if (!clientId || !clientSecret) return res.status(503).json({ error: "Google OAuth not configured" });

    let codeVerifier: string | undefined;
    if (stateBody && typeof stateBody === "string") {
      try {
        const decoded = verifyPkceState(stateBody, getJwtSecret());
        if (decoded.typ !== "google_oauth") return res.status(400).json({ error: "Invalid OAuth state" });
        codeVerifier = decoded.pv;
      } catch {
        return res.status(400).json({ error: "Invalid or expired OAuth state" });
      }
    } else if (typeof codeVerifierBody === "string" && codeVerifierBody.length > 0) {
      codeVerifier = codeVerifierBody;
    }

    const tokenParams = new URLSearchParams({
      code: String(code),
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: redirectUri || `${publicAppOrigin()}/auth/callback/google`,
      grant_type: "authorization_code",
    });
    if (codeVerifier) tokenParams.set("code_verifier", codeVerifier);

    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: tokenParams,
    });
    if (!tokenRes.ok) {
      baseLogger.error({ status: tokenRes.status }, "google_token_exchange_failed");
      return res.status(401).json({ error: "Google authentication failed" });
    }
    const tokens = (await tokenRes.json()) as { access_token: string; refresh_token?: string; id_token?: string };

    const userInfoRes = await fetch("https://www.googleapis.com/oauth2/v2/userinfo", {
      headers: { Authorization: `Bearer ${tokens.access_token}` },
    });
    if (!userInfoRes.ok) return res.status(401).json({ error: "Failed to fetch Google user info" });
    const googleUser = (await userInfoRes.json()) as { id: string; email: string; name: string; picture?: string };

    if (!googleUser.email) return res.status(400).json({ error: "Google account has no email" });
    const normalizedEmail = googleUser.email.trim().toLowerCase();

    let user = await prisma.user.findUnique({ where: { email: normalizedEmail } });
    if (!user) {
      const count = await prisma.user.count();
      if (count === 0) {
        user = await prisma.user.create({
          data: {
            name: googleUser.name || normalizedEmail.split("@")[0],
            email: normalizedEmail,
            password: "",
            profileImage: googleUser.picture ?? null,
            agencyId: null,
            agencyRole: "PLATFORM_ADMIN",
          },
        });
      } else {
        const platformUrl = getServiceUrl("PLATFORM_SERVICE_URL", "http://localhost:4002");
        const createRes = await internalFetch(`${platformUrl}/internal/create-agency-with-user`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: googleUser.name || normalizedEmail.split("@")[0],
            email: normalizedEmail,
            password: "",
            mode: "business",
            profileImage: googleUser.picture ?? null,
          }),
        });
        if (!createRes.ok) {
          const err = await createRes.json().catch(() => ({}));
          return res.status(createRes.status).json(err);
        }
        const result = await createRes.json();
        const createdUserId = result?.user?.id;
        if (!createdUserId) return res.status(500).json({ error: "User creation returned invalid response" });
        user = await prisma.user.findUnique({ where: { id: createdUserId } });
        if (!user) return res.status(500).json({ error: "User creation failed" });
      }
    }

    await prisma.oAuthAccount.upsert({
      where: { provider_providerUserId: { provider: "google", providerUserId: googleUser.id } },
      create: {
        userId: user.id,
        provider: "google",
        providerUserId: googleUser.id,
        email: normalizedEmail,
        accessToken: tokens.access_token,
        refreshToken: tokens.refresh_token ?? null,
      },
      update: {
        userId: user.id,
        email: normalizedEmail,
        accessToken: tokens.access_token,
        refreshToken: tokens.refresh_token ?? undefined,
      },
    });

    if (!user.profileImage && googleUser.picture) {
      await prisma.user.update({ where: { id: user.id }, data: { profileImage: googleUser.picture } });
    }

    const [suspended, memberships, customPerms] = await Promise.all([
      isAgencySuspended(user.agencyId),
      getStakeholderMemberships(user.id),
      getCustomRolePermissions(user.customRoleId),
    ]);
    if (suspended) return res.status(403).json({ error: "Agency account is suspended" });

    const perms = resolvePermissions(user.agencyRole, {
      customPermissions: customPerms,
    });
    const token = signToken({
      sub: user.id,
      email: user.email,
      name: user.name,
      agencyId: user.agencyId,
      agencyRole: user.agencyRole,
      isPlatformAdmin: user.agencyId === null && user.agencyRole === "PLATFORM_ADMIN",
      permissions: [...perms],
      stakeholderClients: memberships as any,
      emailVerified: (user as { emailVerified?: boolean }).emailVerified !== false,
    });
    let googleRtToken: string | undefined;
    try { const rt = await createRefreshToken(user.id); googleRtToken = rt.token; } catch { /* table may not exist */ }
    return res.json({ token, ...(googleRtToken ? { refreshToken: googleRtToken } : {}), user: { id: user.id, email: user.email, name: user.name }, provider: "google" });
  } catch (e) {
    baseLogger.error({ err: e instanceof Error ? e.message : e }, "google_oauth_error");
    return res.status(500).json({ error: "Internal server error" });
  }
});

/** POST /oauth/github/authorize — GitHub sign-in URL with PKCE */
router.post("/oauth/github/authorize", loginRateLimit, async (req, res) => {
  try {
    const clientId = process.env.GITHUB_CLIENT_ID;
    const clientSecret = process.env.GITHUB_CLIENT_SECRET;
    if (!clientId || !clientSecret) return res.status(503).json({ error: "GitHub OAuth not configured" });
    const redirectUri =
      (req.body?.redirectUri as string) || `${publicAppOrigin()}/auth/callback/github`;
    const verifier = generateCodeVerifier();
    const challenge = generateCodeChallengeS256(verifier);
    const state = signPkceState({ pv: verifier, typ: "github_oauth" }, getJwtSecret());
    const params = new URLSearchParams({
      client_id: clientId,
      redirect_uri: redirectUri,
      scope: "user:email",
      state,
      code_challenge: challenge,
      code_challenge_method: "S256",
    });
    const authorizationUrl = `https://github.com/login/oauth/authorize?${params.toString()}`;
    return res.json({ authorizationUrl, state });
  } catch (e) {
    baseLogger.error({ err: e instanceof Error ? e.message : e }, "github_oauth_authorize_error");
    return res.status(500).json({ error: "Internal server error" });
  }
});

/** POST /oauth/github — exchange GitHub auth code for Sabuji JWT */
router.post("/oauth/github", loginRateLimit, async (req, res) => {
  try {
    const { code, redirectUri, state: stateBody, codeVerifier: codeVerifierBody } = req.body ?? {};
    if (!code) return res.status(400).json({ error: "Authorization code required" });

    const clientId = process.env.GITHUB_CLIENT_ID;
    const clientSecret = process.env.GITHUB_CLIENT_SECRET;
    if (!clientId || !clientSecret) return res.status(503).json({ error: "GitHub OAuth not configured" });

    const defaultRedirect = `${publicAppOrigin()}/auth/callback/github`;
    const resolvedRedirect = redirectUri || defaultRedirect;

    let codeVerifier: string | undefined;
    if (stateBody && typeof stateBody === "string") {
      try {
        const decoded = verifyPkceState(stateBody, getJwtSecret());
        if (decoded.typ !== "github_oauth") return res.status(400).json({ error: "Invalid OAuth state" });
        codeVerifier = decoded.pv;
      } catch {
        return res.status(400).json({ error: "Invalid or expired OAuth state" });
      }
    } else if (typeof codeVerifierBody === "string" && codeVerifierBody.length > 0) {
      codeVerifier = codeVerifierBody;
    }

    const tokenBody: Record<string, string> = {
      client_id: clientId,
      client_secret: clientSecret,
      code: String(code),
      redirect_uri: resolvedRedirect,
    };
    if (codeVerifier) tokenBody.code_verifier = codeVerifier;

    const tokenRes = await fetch("https://github.com/login/oauth/access_token", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(tokenBody),
    });
    if (!tokenRes.ok) return res.status(401).json({ error: "GitHub authentication failed" });
    const tokenData = (await tokenRes.json()) as { access_token?: string; error?: string };
    if (!tokenData.access_token) return res.status(401).json({ error: tokenData.error ?? "GitHub authentication failed" });

    const [userRes, emailsRes] = await Promise.all([
      fetch("https://api.github.com/user", {
        headers: { Authorization: `Bearer ${tokenData.access_token}`, Accept: "application/json" },
      }),
      fetch("https://api.github.com/user/emails", {
        headers: { Authorization: `Bearer ${tokenData.access_token}`, Accept: "application/json" },
      }),
    ]);
    if (!userRes.ok) return res.status(401).json({ error: "Failed to fetch GitHub user info" });
    const ghUser = (await userRes.json()) as { id: number; login: string; name?: string; avatar_url?: string; email?: string };

    let email = ghUser.email;
    if (!email && emailsRes.ok) {
      const emailsRaw = await emailsRes.json();
      const emails = Array.isArray(emailsRaw) ? emailsRaw as Array<{ email: string; primary: boolean; verified: boolean }> : [];
      const primary = emails.find((e) => e.primary && e.verified) ?? emails.find((e) => e.verified);
      email = primary?.email;
    }
    if (!email) return res.status(400).json({ error: "No verified email found on GitHub account" });
    const normalizedEmail = email.trim().toLowerCase();

    let user = await prisma.user.findUnique({ where: { email: normalizedEmail } });
    if (!user) {
      const count = await prisma.user.count();
      if (count === 0) {
        user = await prisma.user.create({
          data: {
            name: ghUser.name || ghUser.login,
            email: normalizedEmail,
            password: "",
            profileImage: ghUser.avatar_url ?? null,
            agencyId: null,
            agencyRole: "PLATFORM_ADMIN",
          },
        });
      } else {
        const platformUrl = getServiceUrl("PLATFORM_SERVICE_URL", "http://localhost:4002");
        const createRes = await internalFetch(`${platformUrl}/internal/create-agency-with-user`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: ghUser.name || ghUser.login,
            email: normalizedEmail,
            password: "",
            mode: "business",
            profileImage: ghUser.avatar_url ?? null,
          }),
        });
        if (!createRes.ok) {
          const err = await createRes.json().catch(() => ({}));
          return res.status(createRes.status).json(err);
        }
        const result = await createRes.json();
        const createdUserId = result?.user?.id;
        if (!createdUserId) return res.status(500).json({ error: "User creation returned invalid response" });
        user = await prisma.user.findUnique({ where: { id: createdUserId } });
        if (!user) return res.status(500).json({ error: "User creation failed" });
      }
    }

    await prisma.oAuthAccount.upsert({
      where: { provider_providerUserId: { provider: "github", providerUserId: String(ghUser.id) } },
      create: {
        userId: user.id,
        provider: "github",
        providerUserId: String(ghUser.id),
        email: normalizedEmail,
        accessToken: tokenData.access_token,
      },
      update: {
        userId: user.id,
        email: normalizedEmail,
        accessToken: tokenData.access_token,
      },
    });

    if (!user.profileImage && ghUser.avatar_url) {
      await prisma.user.update({ where: { id: user.id }, data: { profileImage: ghUser.avatar_url } });
    }

    const [suspended, memberships, customPerms] = await Promise.all([
      isAgencySuspended(user.agencyId),
      getStakeholderMemberships(user.id),
      getCustomRolePermissions(user.customRoleId),
    ]);
    if (suspended) return res.status(403).json({ error: "Agency account is suspended" });

    const perms = resolvePermissions(user.agencyRole, {
      customPermissions: customPerms,
    });
    const token = signToken({
      sub: user.id,
      email: user.email,
      name: user.name,
      agencyId: user.agencyId,
      agencyRole: user.agencyRole,
      isPlatformAdmin: user.agencyId === null && user.agencyRole === "PLATFORM_ADMIN",
      permissions: [...perms],
      stakeholderClients: memberships as any,
      emailVerified: (user as { emailVerified?: boolean }).emailVerified !== false,
    });
    let ghRtToken: string | undefined;
    try { const rt = await createRefreshToken(user.id); ghRtToken = rt.token; } catch { /* table may not exist */ }
    return res.json({ token, ...(ghRtToken ? { refreshToken: ghRtToken } : {}), user: { id: user.id, email: user.email, name: user.name }, provider: "github" });
  } catch (e) {
    baseLogger.error({ err: e instanceof Error ? e.message : e }, "github_oauth_error");
    return res.status(500).json({ error: "Internal server error" });
  }
});

async function getFacebookOAuthAppConfig(): Promise<{ appId: string; appSecret: string; graphVer: string } | null> {
  let fbId: string | null = null;
  let fbSecret: string | null = null;
  let metaId: string | null = null;
  let metaSecret: string | null = null;
  let rawVer: string | null = null;
  try {
    [fbId, fbSecret, metaId, metaSecret, rawVer] = await Promise.all([
      resolveSetting("FACEBOOK_APP_ID"),
      resolveSetting("FACEBOOK_APP_SECRET"),
      resolveSetting("META_APP_ID"),
      resolveSetting("META_APP_SECRET"),
      resolveSetting("FACEBOOK_GRAPH_VERSION"),
    ]);
  } catch (e) {
    baseLogger.warn(
      { err: e instanceof Error ? e.message : e },
      "facebook_oauth_resolve_failed"
    );
    fbId = process.env.FACEBOOK_APP_ID?.trim() ?? null;
    fbSecret = process.env.FACEBOOK_APP_SECRET?.trim() ?? null;
    metaId = process.env.META_APP_ID?.trim() ?? null;
    metaSecret = process.env.META_APP_SECRET?.trim() ?? null;
    rawVer = process.env.FACEBOOK_GRAPH_VERSION?.trim() ?? null;
  }
  const appId = (fbId || metaId || "").trim();
  const appSecret = (fbSecret || metaSecret || "").trim();
  const verRaw = (rawVer || "v21.0").trim();
  const graphVer = verRaw.toLowerCase().startsWith("v") ? verRaw : `v${verRaw}`;
  if (!appId || !appSecret) return null;
  return { appId, appSecret, graphVer };
}

/** POST /oauth/facebook/authorize — Facebook Login URL with PKCE */
router.post("/oauth/facebook/authorize", loginRateLimit, async (req, res) => {
  try {
    const cfg = await getFacebookOAuthAppConfig();
    if (!cfg) return res.status(503).json({ error: "Facebook OAuth not configured" });
    const redirectUri =
      (req.body?.redirectUri as string) || `${publicAppOrigin()}/auth/callback/facebook`;
    const verifier = generateCodeVerifier();
    const challenge = generateCodeChallengeS256(verifier);
    const state = signPkceState({ pv: verifier, typ: "facebook_oauth" }, getJwtSecret());
    const resolvedScopes = await resolveSetting("FACEBOOK_LOGIN_SCOPES");
    const scope = (resolvedScopes ?? "").trim() || "email,public_profile";
    const params = new URLSearchParams({
      client_id: cfg.appId,
      redirect_uri: redirectUri,
      response_type: "code",
      scope,
      state,
      code_challenge: challenge,
      code_challenge_method: "S256",
    });
    const authorizationUrl = `https://www.facebook.com/${cfg.graphVer}/dialog/oauth?${params.toString()}`;
    return res.json({ authorizationUrl, state });
  } catch (e) {
    baseLogger.error({ err: e instanceof Error ? e.message : e }, "facebook_oauth_authorize_error");
    return res.status(500).json({ error: "Internal server error" });
  }
});

/** POST /oauth/facebook — exchange Facebook auth code for Sabuji JWT */
router.post("/oauth/facebook", loginRateLimit, async (req, res) => {
  try {
    const { code, redirectUri, state: stateBody, codeVerifier: codeVerifierBody } = req.body ?? {};
    if (!code) return res.status(400).json({ error: "Authorization code required" });

    const cfg = await getFacebookOAuthAppConfig();
    if (!cfg) return res.status(503).json({ error: "Facebook OAuth not configured" });

    let codeVerifier: string | undefined;
    if (stateBody && typeof stateBody === "string") {
      try {
        const decoded = verifyPkceState(stateBody, getJwtSecret());
        if (decoded.typ !== "facebook_oauth") return res.status(400).json({ error: "Invalid OAuth state" });
        codeVerifier = decoded.pv;
      } catch {
        return res.status(400).json({ error: "Invalid or expired OAuth state" });
      }
    } else if (typeof codeVerifierBody === "string" && codeVerifierBody.length > 0) {
      codeVerifier = codeVerifierBody;
    }
    if (!codeVerifier) {
      return res.status(400).json({ error: "Invalid OAuth state" });
    }

    const tokenParams = new URLSearchParams({
      client_id: cfg.appId,
      client_secret: cfg.appSecret,
      redirect_uri: redirectUri || `${publicAppOrigin()}/auth/callback/facebook`,
      code: String(code),
      code_verifier: codeVerifier,
    });

    const tokenRes = await fetch(`https://graph.facebook.com/${cfg.graphVer}/oauth/access_token`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: tokenParams,
      signal: AbortSignal.timeout(30_000),
    });
    if (!tokenRes.ok) {
      baseLogger.error({ status: tokenRes.status }, "facebook_token_exchange_failed");
      return res.status(401).json({ error: "Facebook authentication failed" });
    }
    const tokens = (await tokenRes.json()) as { access_token?: string; error?: { message?: string } };
    if (!tokens.access_token) {
      return res.status(401).json({ error: tokens.error?.message ?? "Facebook authentication failed" });
    }

    const meUrl = new URL(`https://graph.facebook.com/${cfg.graphVer}/me`);
    meUrl.searchParams.set("fields", "id,name,email,picture.type(large)");
    meUrl.searchParams.set("access_token", tokens.access_token);

    const userInfoRes = await fetch(meUrl.toString(), { signal: AbortSignal.timeout(30_000) });
    if (!userInfoRes.ok) return res.status(401).json({ error: "Failed to fetch Facebook user info" });
    const fbUser = (await userInfoRes.json()) as {
      id: string;
      name?: string;
      email?: string;
      picture?: { data?: { url?: string } };
    };

    if (!fbUser.email) {
      return res.status(400).json({
        error: "Your Facebook account has no email on file. Use an email/password account or another provider.",
      });
    }
    const normalizedEmail = fbUser.email.trim().toLowerCase();
    const profileImage = fbUser.picture?.data?.url ?? null;

    let user = await prisma.user.findUnique({ where: { email: normalizedEmail } });
    if (!user) {
      const count = await prisma.user.count();
      if (count === 0) {
        user = await prisma.user.create({
          data: {
            name: fbUser.name || normalizedEmail.split("@")[0],
            email: normalizedEmail,
            password: "",
            profileImage,
            agencyId: null,
            agencyRole: "PLATFORM_ADMIN",
          },
        });
      } else {
        const platformUrl = getServiceUrl("PLATFORM_SERVICE_URL", "http://localhost:4002");
        const createRes = await internalFetch(`${platformUrl}/internal/create-agency-with-user`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: fbUser.name || normalizedEmail.split("@")[0],
            email: normalizedEmail,
            password: "",
            mode: "business",
            profileImage,
          }),
        });
        if (!createRes.ok) {
          const err = await createRes.json().catch(() => ({}));
          return res.status(createRes.status).json(err);
        }
        const result = await createRes.json();
        const createdUserId = result?.user?.id;
        if (!createdUserId) return res.status(500).json({ error: "User creation returned invalid response" });
        user = await prisma.user.findUnique({ where: { id: createdUserId } });
        if (!user) return res.status(500).json({ error: "User creation failed" });
      }
    }

    await prisma.oAuthAccount.upsert({
      where: { provider_providerUserId: { provider: "facebook", providerUserId: fbUser.id } },
      create: {
        userId: user.id,
        provider: "facebook",
        providerUserId: fbUser.id,
        email: normalizedEmail,
        accessToken: tokens.access_token,
      },
      update: {
        userId: user.id,
        email: normalizedEmail,
        accessToken: tokens.access_token,
      },
    });

    if (!user.profileImage && profileImage) {
      await prisma.user.update({ where: { id: user.id }, data: { profileImage } });
    }

    const [suspended, memberships, customPerms] = await Promise.all([
      isAgencySuspended(user.agencyId),
      getStakeholderMemberships(user.id),
      getCustomRolePermissions(user.customRoleId),
    ]);
    if (suspended) return res.status(403).json({ error: "Agency account is suspended" });

    const perms = resolvePermissions(user.agencyRole, {
      customPermissions: customPerms,
    });
    const token = signToken({
      sub: user.id,
      email: user.email,
      name: user.name,
      agencyId: user.agencyId,
      agencyRole: user.agencyRole,
      isPlatformAdmin: user.agencyId === null && user.agencyRole === "PLATFORM_ADMIN",
      permissions: [...perms],
      stakeholderClients: memberships as any,
      emailVerified: (user as { emailVerified?: boolean }).emailVerified !== false,
    });
    let fbRtToken: string | undefined;
    try {
      const rt = await createRefreshToken(user.id);
      fbRtToken = rt.token;
    } catch {
      /* table may not exist */
    }
    return res.json({
      token,
      ...(fbRtToken ? { refreshToken: fbRtToken } : {}),
      user: { id: user.id, email: user.email, name: user.name },
      provider: "facebook",
    });
  } catch (e) {
    baseLogger.error({ err: e instanceof Error ? e.message : e }, "facebook_oauth_error");
    return res.status(500).json({ error: "Internal server error" });
  }
});

/** GET /oauth/providers — list configured OAuth providers */
router.get("/oauth/providers", async (_req, res) => {
  try {
    const fbCfg = await getFacebookOAuthAppConfig();
    let googleId: string | null = null;
    let googleSecret: string | null = null;
    try {
      [googleId, googleSecret] = await Promise.all([
        resolveSetting("GOOGLE_CLIENT_ID"),
        resolveSetting("GOOGLE_CLIENT_SECRET"),
      ]);
    } catch (e) {
      baseLogger.warn({ err: e instanceof Error ? e.message : e }, "oauth_providers_google_resolve_failed");
      googleId = process.env.GOOGLE_CLIENT_ID?.trim() ?? null;
      googleSecret = process.env.GOOGLE_CLIENT_SECRET?.trim() ?? null;
    }
    const providers: { id: string; name: string; configured: boolean }[] = [
      { id: "google", name: "Google", configured: !!(googleId && googleSecret) },
      { id: "facebook", name: "Facebook", configured: !!fbCfg },
      { id: "github", name: "GitHub", configured: !!(process.env.GITHUB_CLIENT_ID && process.env.GITHUB_CLIENT_SECRET) },
    ];
    return res.json({ providers });
  } catch (e) {
    baseLogger.error({ err: e instanceof Error ? e.message : e }, "oauth_providers_error");
    return res.status(500).json({ error: "Internal server error" });
  }
});

/** POST /magic-link/send — send a magic login link */
router.post("/magic-link/send", loginRateLimit, async (req, res) => {
  try {
    const { email } = req.body ?? {};
    if (!email || typeof email !== "string") return res.status(400).json({ error: "Email is required" });
    const normalizedEmail = email.trim().toLowerCase();
    const genericMsg = "If that email is registered, you will receive a login link.";

    const user = await prisma.user.findUnique({ where: { email: normalizedEmail } });
    if (!user) return res.json({ message: genericMsg });

    const suspended = await isAgencySuspended(user.agencyId);
    if (suspended) return res.json({ message: genericMsg });

    const magicToken = crypto.randomBytes(32).toString("hex");
    const expiresAt = new Date();
    expiresAt.setMinutes(expiresAt.getMinutes() + 15);

    await prisma.magicLinkToken.create({
      data: { email: normalizedEmail, token: magicToken, expiresAt },
    });

    const baseUrl = publicAppOrigin();
    const loginLink = `${baseUrl}/auth/magic-link?token=${magicToken}`;
    if (process.env.NODE_ENV !== "production") {
      baseLogger.info({ email: normalizedEmail, loginLink, dev: true }, "magic_login_link");
    }

    const { sendMagicLinkEmail } = await import("../lib/email");
    await sendMagicLinkEmail(normalizedEmail, loginLink).catch((e: Error) => {
      baseLogger.error({ err: e.message }, "magic_link_email_failed");
    });

    return res.json({ message: genericMsg });
  } catch (e) {
    baseLogger.error({ err: e instanceof Error ? e.message : e }, "magic_link_send_error");
    return res.status(500).json({ error: "Internal server error" });
  }
});

/** POST /magic-link/verify — verify a magic link token and return JWT */
router.post("/magic-link/verify", loginRateLimit, async (req, res) => {
  try {
    const { token } = req.body ?? {};
    if (!token || typeof token !== "string") return res.status(400).json({ error: "Token is required" });

    const record = await prisma.magicLinkToken.findUnique({ where: { token } });
    if (!record || record.used || record.expiresAt < new Date()) {
      return res.status(400).json({ error: "Invalid or expired magic link" });
    }

    await prisma.magicLinkToken.update({ where: { id: record.id }, data: { used: true } });

    const user = await prisma.user.findUnique({
      where: { email: record.email },
      select: { id: true, email: true, name: true, agencyId: true, agencyRole: true, customRoleId: true, emailVerified: true },
    });
    if (!user) return res.status(401).json({ error: "User not found" });

    const [suspended, memberships, customPerms] = await Promise.all([
      isAgencySuspended(user.agencyId),
      getStakeholderMemberships(user.id),
      getCustomRolePermissions(user.customRoleId),
    ]);
    if (suspended) return res.status(403).json({ error: "Agency account is suspended" });

    const perms = resolvePermissions(user.agencyRole, {
      customPermissions: customPerms,
    });
    const jwtToken = signToken({
      sub: user.id,
      email: user.email,
      name: user.name,
      agencyId: user.agencyId,
      agencyRole: user.agencyRole,
      isPlatformAdmin: user.agencyId === null && user.agencyRole === "PLATFORM_ADMIN",
      permissions: [...perms],
      stakeholderClients: memberships as any,
      emailVerified: user.emailVerified !== false,
    });
    let magicRtToken: string | undefined;
    try { const rt = await createRefreshToken(user.id); magicRtToken = rt.token; } catch { /* table may not exist */ }
    return res.json({ token: jwtToken, ...(magicRtToken ? { refreshToken: magicRtToken } : {}), user: { id: user.id, email: user.email, name: user.name } });
  } catch (e) {
    baseLogger.error({ err: e instanceof Error ? e.message : e }, "magic_link_verify_error");
    return res.status(500).json({ error: "Internal server error" });
  }
});

export { router as authRoutes };
