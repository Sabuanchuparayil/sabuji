import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import express from "express";
import request from "supertest";

vi.mock("../lib/db", () => ({
  prisma: {
    user: {
      findUnique: vi.fn(),
      findMany: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      count: vi.fn(),
    },
    passwordResetToken: {
      create: vi.fn(),
      findUnique: vi.fn(),
      delete: vi.fn(),
      deleteMany: vi.fn(),
    },
    oAuthAccount: {
      upsert: vi.fn(),
    },
    magicLinkToken: {
      create: vi.fn(),
      findUnique: vi.fn(),
      update: vi.fn(),
    },
    consentLog: {
      create: vi.fn(),
    },
    emailOtp: {
      findUnique: vi.fn(),
      upsert: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
    insight: { deleteMany: vi.fn() },
    $transaction: vi.fn(),
  },
}));

vi.mock("../lib/send-otp-email", () => ({
  sendSignupOtpEmail: vi.fn().mockResolvedValue(true),
}));

vi.mock("../lib/internal-fetch", () => ({
  internalFetch: vi.fn().mockResolvedValue({ ok: true, json: () => Promise.resolve({}) }),
}));

vi.mock("../lib/email", () => ({
  sendPasswordResetEmail: vi.fn().mockResolvedValue(true),
  sendMagicLinkEmail: vi.fn().mockResolvedValue(true),
}));

vi.mock("../middleware/login-rate-limit", () => ({
  loginRateLimit: (_req: any, _res: any, next: any) => next(),
  resetLoginRateLimitStore: vi.fn(),
}));

import { authRoutes } from "./auth";
import { prisma } from "../lib/db";
import bcrypt from "bcryptjs";
import jwt, { type SignOptions } from "jsonwebtoken";

const JWT_SECRET = "test-jwt-secret";

function createApp() {
  const app = express();
  app.use(express.json());
  app.use("/", authRoutes);
  return app;
}

describe("Auth Routes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("JWT_SECRET", JWT_SECRET);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  describe("POST /login", () => {
    it("returns 400 when email/password missing", async () => {
      const app = createApp();
      const res = await request(app).post("/login").send({});
      expect(res.status).toBe(400);
      expect(res.body.error).toMatch(/email.*password/i);
    });

    it("returns 401 for nonexistent user", async () => {
      (prisma.user.findUnique as any).mockResolvedValue(null);
      const app = createApp();
      const res = await request(app).post("/login").send({ email: "test@test.com", password: "password1!" });
      expect(res.status).toBe(401);
    });

    it("returns 401 for wrong password", async () => {
      const hash = await bcrypt.hash("correct-pass1!", 10);
      (prisma.user.findUnique as any).mockResolvedValue({
        id: "u1", email: "test@test.com", name: "Test", password: hash,
        agencyId: "a1", agencyRole: "AGENCY_ADMIN", customRoleId: null,
      });
      const app = createApp();
      const res = await request(app).post("/login").send({ email: "test@test.com", password: "wrong-pass1!" });
      expect(res.status).toBe(401);
    });

    it("returns JWT token on valid credentials", async () => {
      const hash = await bcrypt.hash("correct1!", 10);
      (prisma.user.findUnique as any).mockResolvedValue({
        id: "u1", email: "test@test.com", name: "Test User", password: hash,
        agencyId: "a1", agencyRole: "AGENCY_ADMIN", customRoleId: null,
      });
      const app = createApp();
      const res = await request(app).post("/login").send({ email: "test@test.com", password: "correct1!" });
      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty("token");
      expect(res.body).toHaveProperty("user");
      expect(res.body.user.email).toBe("test@test.com");
      const decoded = jwt.verify(res.body.token, JWT_SECRET) as any;
      expect(decoded.sub).toBe("u1");
    });
  });

  describe("POST /signup", () => {
    it("returns 400 when fields missing", async () => {
      const app = createApp();
      const res = await request(app).post("/signup").send({ name: "Test" });
      expect(res.status).toBe(400);
    });

    it("returns 400 for short password", async () => {
      const app = createApp();
      const res = await request(app).post("/signup").send({ name: "Test", email: "t@t.com", password: "short", gdprConsent: true });
      expect(res.status).toBe(400);
      expect(res.body.error).toMatch(/8 char/i);
    });

    it("returns 400 when email already exists", async () => {
      (prisma.user.findUnique as any).mockResolvedValue({ id: "existing" });
      const app = createApp();
      const res = await request(app).post("/signup").send({ name: "Test", email: "existing@test.com", password: "Password1!", gdprConsent: true });
      expect(res.status).toBe(400);
      expect(res.body.error).toMatch(/exists/i);
    });

    it("creates user successfully", async () => {
      (prisma.user.findUnique as any).mockResolvedValue(null);
      (prisma.user.count as any).mockResolvedValue(0);
      (prisma.user.create as any).mockResolvedValue({ id: "new-u1", email: "new@test.com", name: "New User" });
      const app = createApp();
      const res = await request(app).post("/signup").send({ name: "New User", email: "new@test.com", password: "Password1!", gdprConsent: true });
      expect(res.status).toBe(201);
      expect(res.body.user.id).toBe("new-u1");
    });

    it("returns 403 when invite-only (platform rejects)", async () => {
      const { internalFetch } = await import("../lib/internal-fetch");
      (internalFetch as any).mockResolvedValueOnce({
        ok: false,
        status: 403,
        json: () => Promise.resolve({ error: "Invite-only registration" }),
      });
      (prisma.user.findUnique as any).mockResolvedValue(null);
      (prisma.user.count as any).mockResolvedValue(5);
      const emailVerifyToken = jwt.sign(
        { typ: "signup_email_verify", email: "t@t.com" },
        JWT_SECRET,
        { algorithm: "HS256", expiresIn: "15m" } as SignOptions
      );
      const app = createApp();
      const res = await request(app)
        .post("/signup")
        .send({ name: "Test", email: "t@t.com", password: "Password1!", gdprConsent: true, emailVerifyToken });
      expect(res.status).toBe(403);
      expect(res.body.error).toMatch(/invite/i);
    });

    it("returns 400 when non-bootstrap signup missing email verification token", async () => {
      (prisma.user.findUnique as any).mockResolvedValue(null);
      (prisma.user.count as any).mockResolvedValue(3);
      const app = createApp();
      const res = await request(app)
        .post("/signup")
        .send({ name: "Test", email: "new2@test.com", password: "Password1!", gdprConsent: true });
      expect(res.status).toBe(400);
      expect(String(res.body.error)).toMatch(/verification/i);
    });
  });

  describe("POST /signup/verify-otp", () => {
    it("returns 403 when Turnstile is required but token missing", async () => {
      vi.stubEnv("TURNSTILE_SECRET_KEY", "turnstile-secret-key");
      const app = createApp();
      const res = await request(app)
        .post("/signup/verify-otp")
        .send({ email: "user@example.com", otp: "123456" });
      expect(res.status).toBe(403);
      expect(String(res.body.error)).toMatch(/captcha/i);
    });
  });

  describe("POST /refresh", () => {
    it("returns 401 when no token", async () => {
      const app = createApp();
      const res = await request(app).post("/refresh").send({});
      expect(res.status).toBe(401);
    });

    it("returns 401 for invalid refresh token", async () => {
      const app = createApp();
      const res = await request(app).post("/refresh").send({ refreshToken: "invalid-token" });
      expect(res.status).toBe(401);
    });
  });

  describe("POST /forgot-password", () => {
    it("returns 400 when email missing", async () => {
      const app = createApp();
      const res = await request(app).post("/forgot-password").send({});
      expect(res.status).toBe(400);
    });

    it("returns generic message for unknown email", async () => {
      (prisma.user.findUnique as any).mockResolvedValue(null);
      const app = createApp();
      const res = await request(app).post("/forgot-password").send({ email: "unknown@test.com" });
      expect(res.status).toBe(200);
      expect(res.body.message).toMatch(/registered/i);
    });

    it("creates reset token for existing user", async () => {
      (prisma.user.findUnique as any).mockResolvedValue({ id: "u1", email: "user@test.com" });
      (prisma.passwordResetToken.create as any).mockResolvedValue({});
      const app = createApp();
      const res = await request(app).post("/forgot-password").send({ email: "user@test.com" });
      expect(res.status).toBe(200);
      expect(prisma.passwordResetToken.create).toHaveBeenCalled();
    });
  });

  describe("POST /reset-password", () => {
    it("returns 400 for missing token", async () => {
      const app = createApp();
      const res = await request(app).post("/reset-password").send({});
      expect(res.status).toBe(400);
    });

    it("returns 400 for expired token", async () => {
      (prisma.passwordResetToken.findUnique as any).mockResolvedValue({
        id: "t1", email: "u@t.com", token: "abc", expiresAt: new Date(Date.now() - 60000),
      });
      const app = createApp();
      const res = await request(app).post("/reset-password").send({ token: "abc", newPassword: "NewPass1!" });
      expect(res.status).toBe(400);
    });

    it("resets password successfully", async () => {
      (prisma.passwordResetToken.findUnique as any).mockResolvedValue({
        id: "t1", email: "u@t.com", token: "valid-token", expiresAt: new Date(Date.now() + 3600000),
      });
      (prisma.$transaction as any).mockResolvedValue([{}, {}]);
      const app = createApp();
      const res = await request(app).post("/reset-password").send({ token: "valid-token", newPassword: "NewPass1!" });
      expect(res.status).toBe(200);
      expect(res.body.message).toMatch(/updated/i);
    });
  });

  describe("GET /me", () => {
    it("returns 401 without auth", async () => {
      const app = createApp();
      const res = await request(app).get("/me");
      expect(res.status).toBe(401);
    });

    it("returns user profile with valid JWT", async () => {
      const token = jwt.sign({ sub: "u1", email: "t@t.com", name: "T", agencyId: null, agencyRole: "PLATFORM_ADMIN", isPlatformAdmin: true, permissions: [], stakeholderClients: [] }, JWT_SECRET);
      (prisma.user.findUnique as any).mockResolvedValue({
        id: "u1", email: "t@t.com", name: "T", profileImage: null, agencyId: null, agencyRole: "PLATFORM_ADMIN",
        password: "$2a$10$hashedpasswordplaceholder",
        emailVerified: true,
      });
      const app = createApp();
      const res = await request(app).get("/me").set("Authorization", `Bearer ${token}`);
      expect(res.status).toBe(200);
      expect(res.body.email).toBe("t@t.com");
      expect(res.body.isPlatformAdmin).toBe(true);
      expect(res.body.needsPasswordSetup).toBe(false);
    });
  });

  describe("PATCH /profile", () => {
    it("returns 400 when no updates provided", async () => {
      const token = jwt.sign({ sub: "u1", email: "t@t.com", name: "T", agencyId: null, agencyRole: "AGENCY_VIEWER", isPlatformAdmin: true, permissions: [], stakeholderClients: [] }, JWT_SECRET);
      const app = createApp();
      const res = await request(app).patch("/profile").set("Authorization", `Bearer ${token}`).send({});
      expect(res.status).toBe(400);
    });

    it("updates name successfully", async () => {
      const token = jwt.sign({ sub: "u1", email: "t@t.com", name: "T", agencyId: null, agencyRole: "AGENCY_VIEWER", isPlatformAdmin: true, permissions: [], stakeholderClients: [] }, JWT_SECRET);
      (prisma.user.update as any).mockResolvedValue({});
      const app = createApp();
      const res = await request(app).patch("/profile").set("Authorization", `Bearer ${token}`).send({ name: "New Name" });
      expect(res.status).toBe(200);
      expect(prisma.user.update).toHaveBeenCalledWith(expect.objectContaining({ data: { name: "New Name" } }));
    });
  });

  describe("GET /oauth/providers", () => {
    it("returns provider list", async () => {
      const app = createApp();
      const res = await request(app).get("/oauth/providers");
      expect(res.status).toBe(200);
      expect(res.body.providers).toHaveLength(3);
      expect(res.body.providers[0].id).toBe("google");
      expect(res.body.providers[1].id).toBe("facebook");
      expect(res.body.providers[2].id).toBe("github");
    });

    it("shows configured status based on env", async () => {
      vi.stubEnv("GOOGLE_CLIENT_ID", "gid");
      vi.stubEnv("GOOGLE_CLIENT_SECRET", "gsecret");
      const app = createApp();
      const res = await request(app).get("/oauth/providers");
      expect(res.body.providers[0].configured).toBe(true);
    });

    it("marks Facebook configured when META app credentials are set", async () => {
      vi.stubEnv("META_APP_ID", "fbid");
      vi.stubEnv("META_APP_SECRET", "fbsecret");
      const app = createApp();
      const res = await request(app).get("/oauth/providers");
      expect(res.body.providers[1].configured).toBe(true);
    });
  });

  describe("POST /oauth/google", () => {
    it("returns 400 when no code provided", async () => {
      const app = createApp();
      const res = await request(app).post("/oauth/google").send({});
      expect(res.status).toBe(400);
    });

    it("returns 503 when Google OAuth not configured", async () => {
      vi.stubEnv("GOOGLE_CLIENT_ID", "");
      vi.stubEnv("GOOGLE_CLIENT_SECRET", "");
      const app = createApp();
      const res = await request(app).post("/oauth/google").send({ code: "test-code" });
      expect(res.status).toBe(503);
    });
  });

  describe("POST /oauth/github", () => {
    it("returns 400 when no code provided", async () => {
      const app = createApp();
      const res = await request(app).post("/oauth/github").send({});
      expect(res.status).toBe(400);
    });

    it("returns 503 when GitHub OAuth not configured", async () => {
      vi.stubEnv("GITHUB_CLIENT_ID", "");
      vi.stubEnv("GITHUB_CLIENT_SECRET", "");
      const app = createApp();
      const res = await request(app).post("/oauth/github").send({ code: "test-code" });
      expect(res.status).toBe(503);
    });
  });

  describe("POST /oauth/facebook", () => {
    it("returns 400 when no code provided", async () => {
      const app = createApp();
      const res = await request(app).post("/oauth/facebook").send({});
      expect(res.status).toBe(400);
    });

    it("returns 503 when Facebook OAuth not configured", async () => {
      vi.stubEnv("FACEBOOK_APP_ID", "");
      vi.stubEnv("FACEBOOK_APP_SECRET", "");
      vi.stubEnv("META_APP_ID", "");
      vi.stubEnv("META_APP_SECRET", "");
      const app = createApp();
      const res = await request(app).post("/oauth/facebook").send({ code: "test-code" });
      expect(res.status).toBe(503);
    });
  });

  describe("POST /magic-link/send", () => {
    it("returns 400 when email missing", async () => {
      const app = createApp();
      const res = await request(app).post("/magic-link/send").send({});
      expect(res.status).toBe(400);
    });

    it("returns generic message for unknown email", async () => {
      (prisma.user.findUnique as any).mockResolvedValue(null);
      const app = createApp();
      const res = await request(app).post("/magic-link/send").send({ email: "unknown@test.com" });
      expect(res.status).toBe(200);
      expect(res.body.message).toMatch(/registered/i);
    });

    it("creates magic link for existing user", async () => {
      (prisma.user.findUnique as any).mockResolvedValue({ id: "u1", email: "user@test.com", agencyId: null });
      (prisma.magicLinkToken.create as any).mockResolvedValue({});
      const app = createApp();
      const res = await request(app).post("/magic-link/send").send({ email: "user@test.com" });
      expect(res.status).toBe(200);
      expect(prisma.magicLinkToken.create).toHaveBeenCalled();
    });
  });

  describe("POST /magic-link/verify", () => {
    it("returns 400 when no token", async () => {
      const app = createApp();
      const res = await request(app).post("/magic-link/verify").send({});
      expect(res.status).toBe(400);
    });

    it("returns 400 for expired token", async () => {
      (prisma.magicLinkToken.findUnique as any).mockResolvedValue({
        id: "ml1", email: "u@t.com", token: "expired", expiresAt: new Date(Date.now() - 60000), used: false,
      });
      const app = createApp();
      const res = await request(app).post("/magic-link/verify").send({ token: "expired" });
      expect(res.status).toBe(400);
    });

    it("returns 400 for already used token", async () => {
      (prisma.magicLinkToken.findUnique as any).mockResolvedValue({
        id: "ml1", email: "u@t.com", token: "used", expiresAt: new Date(Date.now() + 60000), used: true,
      });
      const app = createApp();
      const res = await request(app).post("/magic-link/verify").send({ token: "used" });
      expect(res.status).toBe(400);
    });

    it("returns JWT for valid magic link", async () => {
      (prisma.magicLinkToken.findUnique as any).mockResolvedValue({
        id: "ml1", email: "u@t.com", token: "valid", expiresAt: new Date(Date.now() + 600000), used: false,
      });
      (prisma.magicLinkToken.update as any).mockResolvedValue({});
      (prisma.user.findUnique as any).mockResolvedValue({
        id: "u1", email: "u@t.com", name: "User", agencyId: "a1", agencyRole: "AGENCY_ADMIN", customRoleId: null,
      });
      const app = createApp();
      const res = await request(app).post("/magic-link/verify").send({ token: "valid" });
      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty("token");
      expect(res.body.user.email).toBe("u@t.com");
    });
  });

  describe("GET /agency/users", () => {
    it("returns 401 without auth", async () => {
      const app = createApp();
      const res = await request(app).get("/agency/users");
      expect(res.status).toBe(401);
    });

    it("returns roster for viewers (read-only team hub)", async () => {
      const token = jwt.sign({ sub: "u1", email: "t@t.com", name: "T", agencyId: "a1", agencyRole: "AGENCY_VIEWER", isPlatformAdmin: false, permissions: [], stakeholderClients: [] }, JWT_SECRET);
      (prisma.user.findMany as any).mockResolvedValue([
        { id: "u1", email: "t@t.com", name: "T", agencyRole: "AGENCY_VIEWER", createdAt: new Date() },
      ]);
      const app = createApp();
      const res = await request(app).get("/agency/users").set("Authorization", `Bearer ${token}`);
      expect(res.status).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
    });

    it("returns users for admins", async () => {
      const token = jwt.sign({ sub: "u1", email: "t@t.com", name: "T", agencyId: "a1", agencyRole: "AGENCY_ADMIN", isPlatformAdmin: false, permissions: [], stakeholderClients: [] }, JWT_SECRET);
      (prisma.user.findMany as any).mockResolvedValue([
        { id: "u1", email: "t@t.com", name: "T", agencyRole: "AGENCY_ADMIN", createdAt: new Date() },
      ]);
      const app = createApp();
      const res = await request(app).get("/agency/users").set("Authorization", `Bearer ${token}`);
      expect(res.status).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
    });
  });
});
