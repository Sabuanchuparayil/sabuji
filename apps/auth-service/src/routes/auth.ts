import express, { Router } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import crypto from "crypto";
import { prisma } from "../lib/db";
import { internalFetch } from "../lib/internal-fetch";
import { sendPasswordResetEmail } from "../lib/email";
import { getServiceUrl } from "../lib/env";
import type { JwtPayload } from "../types/shared";

const router = Router();
const JWT_SECRET = process.env.JWT_SECRET!;
const JWT_EXPIRY = process.env.JWT_EXPIRY ?? "7d";

async function isAgencySuspended(agencyId: string | null): Promise<boolean> {
  if (!agencyId) return false;
  const platformUrl = getServiceUrl("PLATFORM_SERVICE_URL", "http://localhost:4002");
  try {
    const res = await internalFetch(`${platformUrl}/internal/agency/${agencyId}/suspended`);
    if (!res.ok) return false;
    const data = await res.json();
    return data.suspended === true;
  } catch {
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

function signToken(payload: Omit<JwtPayload, "iat" | "exp">): string {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: JWT_EXPIRY } as jwt.SignOptions);
}

/** POST /login */
router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body ?? {};
    if (!email || !password) {
      return res.status(400).json({ error: "Email and password required" });
    }
    const user = await prisma.user.findUnique({
      where: { email: String(email).trim().toLowerCase() },
    });
    if (!user) return res.status(401).json({ error: "Invalid credentials" });

    const suspended = await isAgencySuspended(user.agencyId);
    if (suspended) return res.status(403).json({ error: "Agency account is suspended" });

    const match = await bcrypt.compare(String(password), user.password);
    if (!match) return res.status(401).json({ error: "Invalid credentials" });

    const memberships = await getStakeholderMemberships(user.id);
    const token = signToken({
      sub: user.id,
      email: user.email,
      name: user.name,
      agencyId: user.agencyId,
      agencyRole: user.agencyRole,
      isPlatformAdmin: user.agencyId === null,
      stakeholderClients: memberships as { clientId: string; role: "CLIENT_ADMIN" | "CLIENT_EDITOR" | "CLIENT_VIEWER" }[],
    });
    return res.json({ token, user: { id: user.id, email: user.email, name: user.name } });
  } catch (e) {
    console.error("Login error:", e);
    return res.status(500).json({ error: "Internal server error" });
  }
});

const MIN_PASSWORD_LENGTH = 8;

/** POST /signup */
router.post("/signup", async (req, res) => {
  try {
    const { name, email, password } = req.body ?? {};
    if (!name || !email || !password) {
      return res.status(400).json({ error: "Missing required fields" });
    }
    if (typeof password !== "string" || password.length < MIN_PASSWORD_LENGTH) {
      return res.status(400).json({ error: "Password must be at least 8 characters" });
    }
    if (!/[0-9]/.test(password) && !/[^A-Za-z0-9]/.test(password)) {
      return res.status(400).json({ error: "Password should include a number or special character" });
    }
    const existing = await prisma.user.findUnique({
      where: { email: String(email).trim().toLowerCase() },
    });
    if (existing) return res.status(400).json({ error: "Email already exists" });

    const count = await prisma.user.count();
    const allowSignup = process.env.ALLOW_SIGNUP === "true" || process.env.ALLOW_SIGNUP === "1";
    if (count > 0 && !allowSignup) {
      return res.status(403).json({
        error: "Signup is disabled. Ask your agency admin for an invite link, or contact Sabuji.",
      });
    }

    const hashed = await bcrypt.hash(String(password), 10);
    const user = await prisma.user.create({
      data: {
        name: String(name).trim(),
        email: String(email).trim().toLowerCase(),
        password: hashed,
        agencyId: null,
        agencyRole: "PLATFORM_ADMIN",
      },
    });
    return res.status(201).json({ user: { id: user.id, email: user.email, name: user.name } });
  } catch (e) {
    console.error("Signup error:", e);
    return res.status(500).json({ error: "Internal server error" });
  }
});

/** POST /refresh - body: { token } or Authorization Bearer; returns new token with fresh memberships */
router.post("/refresh", async (req, res) => {
  try {
    const token = req.body?.token ?? req.headers.authorization?.replace(/^Bearer\s+/i, "");
    if (!token) return res.status(401).json({ error: "Token required" });
    const decoded = jwt.verify(token, JWT_SECRET) as JwtPayload;
    const user = await prisma.user.findUnique({
      where: { id: decoded.sub },
      select: { id: true, email: true, name: true, agencyId: true, agencyRole: true },
    });
    if (!user) return res.status(401).json({ error: "User not found" });
    const suspended = await isAgencySuspended(user.agencyId);
    if (suspended) return res.status(403).json({ error: "Agency account is suspended" });
    const memberships = await getStakeholderMemberships(user.id);
    const newToken = signToken({
      sub: user.id,
      email: user.email,
      name: user.name,
      agencyId: user.agencyId,
      agencyRole: user.agencyRole,
      isPlatformAdmin: user.agencyId === null,
      stakeholderClients: memberships as { clientId: string; role: "CLIENT_ADMIN" | "CLIENT_EDITOR" | "CLIENT_VIEWER" }[],
    });
    return res.json({ token: newToken });
  } catch {
    return res.status(401).json({ error: "Invalid or expired token" });
  }
});

/** POST /forgot-password */
router.post("/forgot-password", async (req, res) => {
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
    const baseUrl = getServiceUrl("BASE_URL", "http://localhost:3000");
    const resetLink = `${baseUrl}/auth/reset-password?token=${resetToken}`;
    if (process.env.NODE_ENV !== "production") {
      return res.json({ message: msg, resetLink });
    }
    const sent = await sendPasswordResetEmail(user.email, resetLink);
    if (!sent) {
      console.error("Failed to send password reset email to", user.email);
    }
    return res.json({ message: msg });
  } catch (e) {
    console.error("Forgot password error:", e);
    return res.status(500).json({ error: "Something went wrong" });
  }
});

/** POST /reset-password */
router.post("/reset-password", async (req, res) => {
  try {
    const { token, newPassword } = req.body ?? {};
    if (!token || typeof token !== "string") {
      return res.status(400).json({ error: "Invalid or expired reset link" });
    }
    if (typeof newPassword !== "string" || newPassword.length < 8) {
      return res.status(400).json({ error: "Password must be at least 8 characters" });
    }
    if (!/[0-9]/.test(newPassword) && !/[^A-Za-z0-9]/.test(newPassword)) {
      return res.status(400).json({ error: "Password should include a number or special character" });
    }
    const record = await prisma.passwordResetToken.findUnique({ where: { token } });
    if (!record || record.expiresAt < new Date()) {
      return res.status(400).json({ error: "Invalid or expired reset link" });
    }
    const hashed = await bcrypt.hash(newPassword, 10);
    await prisma.$transaction([
      prisma.user.update({ where: { email: record.email }, data: { password: hashed } }),
      prisma.passwordResetToken.delete({ where: { id: record.id } }),
    ]);
    return res.json({ message: "Password updated. You can sign in now." });
  } catch (e) {
    console.error("Reset password error:", e);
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
  const token = auth?.replace(/^Bearer\s+/i, "") ?? req.body?.token;
  if (!token) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  try {
    req.user = jwt.verify(token, JWT_SECRET) as JwtPayload;
    next();
  } catch {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
}

/** GET /me - current user profile (requires Authorization Bearer) */
router.get("/me", requireAuth as any, async (req: any, res) => {
  const payload = req.user as JwtPayload;
  const user = await prisma.user.findUnique({
    where: { id: payload.sub },
    select: { id: true, email: true, name: true, profileImage: true, agencyId: true, agencyRole: true },
  });
  if (!user) return res.status(404).json({ error: "User not found" });
  return res.json({
    id: user.id,
    email: user.email,
    name: user.name,
    profileImage: user.profileImage,
    agencyId: user.agencyId,
    agencyRole: user.agencyRole,
    isPlatformAdmin: user.agencyId === null,
  });
});

/** PATCH /profile - update name/password (requires Authorization Bearer) */
router.patch("/profile", requireAuth as any, async (req: any, res) => {
  const payload = req.user as JwtPayload;
  const body = req.body ?? {};
  const { name, currentPassword, newPassword } = body;
  const updates: { name?: string; password?: string } = {};
  if (typeof name === "string" && name.trim()) updates.name = name.trim();
  if (currentPassword != null && newPassword != null) {
    if (typeof newPassword !== "string" || newPassword.length < 8) {
      return res.status(400).json({ error: "New password must be at least 8 characters" });
    }
    const user = await prisma.user.findUnique({ where: { id: payload.sub }, select: { password: true } });
    if (!user) return res.status(404).json({ error: "User not found" });
    const match = await bcrypt.compare(String(currentPassword), user.password);
    if (!match) return res.status(400).json({ error: "Current password is incorrect" });
    updates.password = await bcrypt.hash(newPassword, 10);
  }
  if (Object.keys(updates).length === 0) {
    return res.status(400).json({ error: "No valid updates" });
  }
  await prisma.user.update({ where: { id: payload.sub }, data: updates });
  return res.json({ ok: true });
});

/** GET /agency/users - list users for current agency (JWT) */
router.get("/agency/users", requireAuth as any, async (req: any, res) => {
  const payload = req.user as JwtPayload;
  if (!payload.agencyId) return res.status(400).json({ error: "Platform admin: list users via an agency context" });
  const allowed = ["AGENCY_SUPER_ADMIN", "AGENCY_ADMIN", "AGENCY_EDITOR"].includes(payload.agencyRole);
  if (!allowed) return res.status(403).json({ error: "Forbidden" });
  const users = await prisma.user.findMany({
    where: { agencyId: payload.agencyId },
    select: { id: true, email: true, name: true, agencyRole: true, createdAt: true },
    orderBy: { createdAt: "asc" },
  });
  return res.json(users);
});

export { router as authRoutes };
