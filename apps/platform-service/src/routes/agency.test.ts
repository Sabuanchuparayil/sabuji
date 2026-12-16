import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("../lib/db", () => ({
  prisma: {
    agency: { findUnique: vi.fn() },
    planLimit: { findUnique: vi.fn(), findFirst: vi.fn() },
    agencyFeature: { findUnique: vi.fn(), findMany: vi.fn() },
    agencyApiConfig: {
      findMany: vi.fn(),
      findFirst: vi.fn(),
      upsert: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
    agencyInvite: {
      findMany: vi.fn(),
      findUnique: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      count: vi.fn(),
    },
  },
}));

vi.mock("../lib/internal-fetch", () => ({
  internalFetch: vi.fn(),
}));

vi.mock("../lib/encryption", () => ({
  encrypt: vi.fn((v: string) => `enc_${v}`),
  decrypt: vi.fn((v: string) => v.replace(/^enc_/, "")),
}));

vi.mock("../lib/env", () => ({
  getServiceUrl: vi.fn((_k: string, fallback: string) => fallback),
}));


vi.mock("../lib/plan-limits", () => ({
  getPlanLimitsForAgency: vi.fn().mockResolvedValue({ maxClients: 10, maxContentPerMonth: 50 }),
}));

vi.mock("crypto", () => ({
  default: { randomBytes: vi.fn(() => ({ toString: () => "abc123token" })) },
  randomBytes: vi.fn(() => ({ toString: () => "abc123token" })),
}));

import { prisma } from "../lib/db";
import { internalFetch } from "../lib/internal-fetch";

function mockReq(overrides: Record<string, any> = {}) {
  return {
    user: {
      sub: "u1",
      agencyId: "a1",
      agencyRole: "AGENCY_ADMIN",
      isPlatformAdmin: false,
      permissions: [],
    },
    params: {},
    query: {},
    body: {},
    headers: {},
    ...overrides,
  } as any;
}

function mockRes() {
  const res: any = {
    status: vi.fn().mockReturnThis(),
    json: vi.fn().mockReturnThis(),
    set: vi.fn().mockReturnThis(),
    send: vi.fn().mockReturnThis(),
  };
  return res;
}

function findRouteLayer(stack: any[], method: string, pathPattern: string): any {
  for (const layer of stack) {
    if (layer.route?.path === pathPattern && layer.route.methods[method.toLowerCase()]) {
      return layer;
    }
    if (layer.name === "router" && layer.handle?.stack) {
      const nested = findRouteLayer(layer.handle.stack, method, pathPattern);
      if (nested) return nested;
    }
  }
  return null;
}

async function getRouteHandler(method: string, pathPattern: string) {
  const { agencyRoutes } = await import("./agency");
  const layer = findRouteLayer((agencyRoutes as any).stack, method, pathPattern);
  if (!layer) throw new Error(`No route found: ${method} ${pathPattern}`);
  const handlers = layer.route.stack
    .filter((s: any) => s.name !== "requireAuth")
    .map((s: any) => s.handle);
  return handlers[handlers.length - 1];
}

// ---------- Tests ----------

describe("agency routes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    (prisma.agency.findUnique as any).mockResolvedValue({ id: "a1", plan: "starter" });
    (prisma.planLimit.findFirst as any).mockResolvedValue({
      ownApiKeys: false,
      trendIntelligence: false,
      adManagement: false,
      webhooks: false,
      socialListening: false,
    });
  });

  // --- GET /usage ---

  describe("GET /usage", () => {
    it("returns empty usage when agencyId is null", async () => {
      const handler = await getRouteHandler("GET", "/usage");
      const req = mockReq({ user: { ...mockReq().user, agencyId: null } });
      const res = mockRes();
      await handler(req, res);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({ agency: null, byClient: [], totals: {} }),
      );
    });

    it("returns 404 when agency is not found", async () => {
      (prisma.agency.findUnique as any).mockResolvedValue(null);
      const handler = await getRouteHandler("GET", "/usage");
      const res = mockRes();
      await handler(mockReq(), res);
      expect(res.status).toHaveBeenCalledWith(404);
    });

    it("returns agency usage data with plan limits", async () => {
      (prisma.agency.findUnique as any).mockResolvedValue({
        id: "a1",
        name: "Test Agency",
        plan: "agency_scale",
        credits: 100,
        creditExempt: false,
        whiteLabelConfig: null,
        partnerType: null,
        partnerStatus: null,
      });
      (internalFetch as any).mockResolvedValue({
        ok: true,
        json: async () => ({
          byClient: [{ clientId: "c1", usage: 5 }],
          totals: { clients: 5 },
        }),
      });
      const handler = await getRouteHandler("GET", "/usage");
      const res = mockRes();
      await handler(mockReq(), res);
      const payload = res.json.mock.calls[0][0];
      expect(payload.agency.id).toBe("a1");
      expect(payload.agency.planLimits).toEqual({ maxClients: 10, maxContentPerMonth: 50 });
      expect(payload.byClient).toHaveLength(1);
      expect(payload.totals.clients).toBe(5);
      expect(payload.usageTypes.length).toBeGreaterThan(0);
    });

    it("handles internal fetch failure gracefully", async () => {
      (prisma.agency.findUnique as any).mockResolvedValue({
        id: "a1",
        name: "Test",
        plan: "starter",
        credits: 0,
        creditExempt: false,
        whiteLabelConfig: null,
        partnerType: null,
        partnerStatus: null,
      });
      (internalFetch as any).mockRejectedValue(new Error("network fail"));
      const handler = await getRouteHandler("GET", "/usage");
      const res = mockRes();
      await handler(mockReq(), res);
      const payload = res.json.mock.calls[0][0];
      expect(payload.byClient).toEqual([]);
      expect(payload.totals).toEqual({});
    });
  });

  // --- GET /me ---

  describe("GET /me", () => {
    it("returns null agency when agencyId is missing", async () => {
      const handler = await getRouteHandler("GET", "/me");
      const req = mockReq({ user: { ...mockReq().user, agencyId: null } });
      const res = mockRes();
      await handler(req, res);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({ agency: null, agencyRole: "AGENCY_ADMIN" }),
      );
    });

    it("returns agency info when found", async () => {
      (prisma.agency.findUnique as any).mockResolvedValue({
        id: "a1",
        name: "My Agency",
        slug: "my-agency",
        plan: "agency_scale",
        credits: 200,
        creditExempt: false,
        whiteLabelConfig: null,
        partnerType: null,
        partnerStatus: null,
      });
      const handler = await getRouteHandler("GET", "/me");
      const res = mockRes();
      await handler(mockReq(), res);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({ agency: expect.objectContaining({ id: "a1", name: "My Agency" }) }),
      );
    });
  });

  // --- GET /features ---

  describe("GET /features", () => {
    it("returns all false when agencyId is null", async () => {
      const handler = await getRouteHandler("GET", "/features");
      const req = mockReq({ user: { ...mockReq().user, agencyId: null } });
      const res = mockRes();
      await handler(req, res);
      expect(res.json).toHaveBeenCalledWith({
        own_api: false,
        trend_intelligence: false,
        ad_management: false,
        webhooks: false,
        social_listening: false,
      });
    });

    it("returns enabled features from DB", async () => {
      (prisma.agencyFeature.findMany as any).mockResolvedValue([
        { feature: "own_api", enabled: true },
        { feature: "ad_management", enabled: false },
      ]);
      const handler = await getRouteHandler("GET", "/features");
      const res = mockRes();
      await handler(mockReq(), res);
      expect(res.json).toHaveBeenCalledWith({
        own_api: true,
        trend_intelligence: false,
        ad_management: false,
        webhooks: false,
        social_listening: false,
      });
    });
  });

  // --- GET /api-settings ---

  describe("GET /api-settings", () => {
    it("returns 400 when agencyId is missing", async () => {
      const handler = await getRouteHandler("GET", "/api-settings");
      const req = mockReq({ user: { ...mockReq().user, agencyId: null } });
      const res = mockRes();
      await handler(req, res);
      expect(res.status).toHaveBeenCalledWith(400);
    });

    it("returns 403 when own_api feature is disabled", async () => {
      (prisma.agencyFeature.findUnique as any).mockResolvedValue(null);
      const handler = await getRouteHandler("GET", "/api-settings");
      const res = mockRes();
      await handler(mockReq(), res);
      expect(res.status).toHaveBeenCalledWith(403);
    });

    it("returns masked API configs when feature is enabled", async () => {
      (prisma.agencyFeature.findUnique as any).mockResolvedValue({ enabled: true });
      (prisma.agencyApiConfig.findMany as any).mockResolvedValue([
        {
          id: "cfg1",
          provider: "openai",
          displayName: "OpenAI Prod",
          model: "gpt-4",
          isActive: true,
          maxTokens: 4000,
          apiKey: "enc_sk-1234567890abcdef",
        },
      ]);
      const handler = await getRouteHandler("GET", "/api-settings");
      const res = mockRes();
      await handler(mockReq(), res);
      const data = res.json.mock.calls[0][0];
      expect(data).toHaveLength(1);
      expect(data[0].provider).toBe("openai");
      expect(data[0].apiKey).toContain("...");
      expect(data[0].apiKey).not.toBe("sk-1234567890abcdef");
    });
  });

  // --- POST /api-settings ---

  describe("POST /api-settings", () => {
    it("returns 403 for viewer role", async () => {
      const handler = await getRouteHandler("POST", "/api-settings");
      const req = mockReq({
        user: { ...mockReq().user, agencyRole: "AGENCY_VIEWER", isPlatformAdmin: false },
      });
      const res = mockRes();
      await handler(req, res);
      expect(res.status).toHaveBeenCalledWith(403);
    });

    it("returns 400 when required fields are missing", async () => {
      (prisma.agencyFeature.findUnique as any).mockResolvedValue({ enabled: true });
      const handler = await getRouteHandler("POST", "/api-settings");
      const req = mockReq({ body: { provider: "openai" } });
      const res = mockRes();
      await handler(req, res);
      expect(res.status).toHaveBeenCalledWith(400);
    });

    it("creates API config successfully", async () => {
      (prisma.agencyFeature.findUnique as any).mockResolvedValue({ enabled: true });
      (prisma.agencyApiConfig.upsert as any).mockResolvedValue({
        id: "cfg-new",
        provider: "openai",
        displayName: "My Key",
        model: "gpt-4",
        isActive: true,
        maxTokens: 4000,
      });
      const handler = await getRouteHandler("POST", "/api-settings");
      const req = mockReq({
        body: { provider: "openai", displayName: "My Key", apiKey: "sk-test", model: "gpt-4" },
      });
      const res = mockRes();
      await handler(req, res);
      expect(res.status).toHaveBeenCalledWith(201);
      expect(res.json.mock.calls[0][0].provider).toBe("openai");
    });
  });

  // --- PATCH /api-settings/:id ---

  describe("PATCH /api-settings/:id", () => {
    it("returns 404 when config not found", async () => {
      (prisma.agencyFeature.findUnique as any).mockResolvedValue({ enabled: true });
      (prisma.agencyApiConfig.findFirst as any).mockResolvedValue(null);
      const handler = await getRouteHandler("PATCH", "/api-settings/:id");
      const req = mockReq({ params: { id: "cfg999" } });
      const res = mockRes();
      await handler(req, res);
      expect(res.status).toHaveBeenCalledWith(404);
    });

    it("updates config successfully", async () => {
      (prisma.agencyFeature.findUnique as any).mockResolvedValue({ enabled: true });
      (prisma.agencyApiConfig.findFirst as any).mockResolvedValue({ id: "cfg1", agencyId: "a1" });
      (prisma.agencyApiConfig.update as any).mockResolvedValue({
        id: "cfg1",
        provider: "openai",
        displayName: "Updated",
        model: "gpt-4",
        isActive: true,
        maxTokens: 8000,
      });
      const handler = await getRouteHandler("PATCH", "/api-settings/:id");
      const req = mockReq({
        params: { id: "cfg1" },
        body: { displayName: "Updated", maxTokens: 8000 },
      });
      const res = mockRes();
      await handler(req, res);
      expect(res.json.mock.calls[0][0].displayName).toBe("Updated");
    });
  });

  // --- DELETE /api-settings/:id ---

  describe("DELETE /api-settings/:id", () => {
    it("returns 403 for viewer role", async () => {
      const handler = await getRouteHandler("DELETE", "/api-settings/:id");
      const req = mockReq({
        user: { ...mockReq().user, agencyRole: "AGENCY_VIEWER", isPlatformAdmin: false },
        params: { id: "cfg1" },
      });
      const res = mockRes();
      await handler(req, res);
      expect(res.status).toHaveBeenCalledWith(403);
    });

    it("returns 404 when config not found for delete", async () => {
      (prisma.agencyFeature.findUnique as any).mockResolvedValue({ enabled: true });
      (prisma.agencyApiConfig.findFirst as any).mockResolvedValue(null);
      const handler = await getRouteHandler("DELETE", "/api-settings/:id");
      const req = mockReq({ params: { id: "cfg999" } });
      const res = mockRes();
      await handler(req, res);
      expect(res.status).toHaveBeenCalledWith(404);
    });

    it("deletes config and returns ok", async () => {
      (prisma.agencyFeature.findUnique as any).mockResolvedValue({ enabled: true });
      (prisma.agencyApiConfig.findFirst as any).mockResolvedValue({ id: "cfg1", agencyId: "a1" });
      (prisma.agencyApiConfig.delete as any).mockResolvedValue({});
      const handler = await getRouteHandler("DELETE", "/api-settings/:id");
      const req = mockReq({ params: { id: "cfg1" } });
      const res = mockRes();
      await handler(req, res);
      expect(res.json).toHaveBeenCalledWith({ ok: true });
    });
  });

  // --- GET /invites ---

  describe("GET /invites", () => {
    it("returns 403 when role and team permissions are missing", async () => {
      const handler = await getRouteHandler("GET", "/invites");
      const req = mockReq({
        user: { ...mockReq().user, agencyRole: "UNKNOWN_ROLE", permissions: [] },
      });
      const res = mockRes();
      await handler(req, res);
      expect(res.status).toHaveBeenCalledWith(403);
    });

    it("returns pending invites for admin", async () => {
      (prisma.agencyInvite.findMany as any).mockResolvedValue([
        { id: "inv1", email: "alice@test.com", agencyRole: "AGENCY_EDITOR" },
      ]);
      const handler = await getRouteHandler("GET", "/invites");
      const res = mockRes();
      await handler(mockReq(), res);
      expect(res.json.mock.calls[0][0]).toHaveLength(1);
    });

    it("returns empty list when no agencyId available", async () => {
      const handler = await getRouteHandler("GET", "/invites");
      const req = mockReq({
        user: { ...mockReq().user, agencyId: null, isPlatformAdmin: false },
        query: {},
      });
      const res = mockRes();
      await handler(req, res);
      expect(res.json).toHaveBeenCalledWith([]);
    });
  });

  // --- POST /invites ---

  describe("POST /invites", () => {
    it("returns 403 for non-admin users", async () => {
      const handler = await getRouteHandler("POST", "/invites");
      const req = mockReq({
        user: { ...mockReq().user, agencyRole: "AGENCY_EDITOR" },
        body: { email: "user@test.com" },
      });
      const res = mockRes();
      await handler(req, res);
      expect(res.status).toHaveBeenCalledWith(403);
    });

    it("returns 400 when email is missing", async () => {
      const handler = await getRouteHandler("POST", "/invites");
      const req = mockReq({ body: {} });
      const res = mockRes();
      await handler(req, res);
      expect(res.status).toHaveBeenCalledWith(400);
    });

    it("creates invite and returns invite link", async () => {
      (prisma.agencyInvite.count as any).mockResolvedValue(5);
      (prisma.agency.findUnique as any).mockResolvedValue({ name: "Test Agency" });
      (prisma.agencyInvite.create as any).mockResolvedValue({
        id: "inv-new",
        email: "bob@test.com",
        agencyRole: "AGENCY_EDITOR",
        expiresAt: new Date("2026-03-23"),
      });
      const handler = await getRouteHandler("POST", "/invites");
      const req = mockReq({
        body: { email: "bob@test.com", agencyRole: "AGENCY_EDITOR" },
      });
      const res = mockRes();
      await handler(req, res);
      expect(res.status).toHaveBeenCalledWith(201);
      const data = res.json.mock.calls[0][0];
      expect(data.invite.email).toBe("bob@test.com");
      expect(data.inviteLink).toContain("accept-agency-invite");
    });

    it("rejects stakeholder / client_* roles — use brand Stakeholders flow", async () => {
      const handler = await getRouteHandler("POST", "/invites");
      const req = mockReq({
        body: { email: "client@test.com", agencyRole: "CLIENT_EDITOR" },
      });
      const res = mockRes();
      await handler(req, res);
      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json.mock.calls[0][0].error).toMatch(/Stakeholder|brand/i);
    });

    it("rejects when pending invite limit is exceeded", async () => {
      (prisma.agencyInvite.count as any).mockResolvedValue(50);
      const handler = await getRouteHandler("POST", "/invites");
      const req = mockReq({
        body: { email: "overflow@test.com", agencyRole: "AGENCY_VIEWER" },
      });
      const res = mockRes();
      await handler(req, res);
      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json.mock.calls[0][0].error).toContain("Maximum");
    });

    it("defaults unrecognised agencyRole to AGENCY_VIEWER", async () => {
      (prisma.agencyInvite.count as any).mockResolvedValue(0);
      (prisma.agency.findUnique as any).mockResolvedValue({ name: "A" });
      (prisma.agencyInvite.create as any).mockImplementation(({ data }: any) => ({
        id: "inv-x",
        email: data.email,
        agencyRole: data.agencyRole,
        expiresAt: data.expiresAt,
      }));
      const handler = await getRouteHandler("POST", "/invites");
      const req = mockReq({
        body: { email: "guest@test.com", agencyRole: "UNKNOWN_ROLE" },
      });
      const res = mockRes();
      await handler(req, res);
      expect(res.status).toHaveBeenCalledWith(201);
      const created = (prisma.agencyInvite.create as any).mock.calls[0][0].data;
      expect(created.agencyRole).toBe("AGENCY_VIEWER");
    });
  });

  // --- GET /invites/:token ---

  describe("GET /invites/:token", () => {
    it("returns 404 when invite token not found", async () => {
      (prisma.agencyInvite.findUnique as any).mockResolvedValue(null);
      const handler = await getRouteHandler("GET", "/invites/:token");
      const req = mockReq({ params: { token: "nope" } });
      const res = mockRes();
      await handler(req, res);
      expect(res.status).toHaveBeenCalledWith(404);
    });

    it("returns 400 when invite is already used", async () => {
      (prisma.agencyInvite.findUnique as any).mockResolvedValue({
        usedAt: new Date(),
        expiresAt: new Date(Date.now() + 86400000),
        agency: { name: "A", slug: "a" },
      });
      const handler = await getRouteHandler("GET", "/invites/:token");
      const req = mockReq({ params: { token: "used-token" } });
      const res = mockRes();
      await handler(req, res);
      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json.mock.calls[0][0].error).toContain("already used");
    });

    it("returns 400 when invite is expired", async () => {
      (prisma.agencyInvite.findUnique as any).mockResolvedValue({
        usedAt: null,
        expiresAt: new Date(Date.now() - 86400000),
        agency: { name: "A", slug: "a" },
      });
      const handler = await getRouteHandler("GET", "/invites/:token");
      const req = mockReq({ params: { token: "expired-token" } });
      const res = mockRes();
      await handler(req, res);
      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json.mock.calls[0][0].error).toContain("expired");
    });
  });

  // --- POST /invites/:token/accept ---

  describe("POST /invites/:token/accept", () => {
    it("returns 400 when name or password missing", async () => {
      const handler = await getRouteHandler("POST", "/invites/:token/accept");
      const req = mockReq({ params: { token: "tok" }, body: { name: "Alice" } });
      const res = mockRes();
      await handler(req, res);
      expect(res.status).toHaveBeenCalledWith(400);
    });

    it("returns 404 when invite not found", async () => {
      (prisma.agencyInvite.findUnique as any).mockResolvedValue(null);
      const handler = await getRouteHandler("POST", "/invites/:token/accept");
      const req = mockReq({
        params: { token: "missing" },
        body: { name: "Alice", password: "pw123" },
      });
      const res = mockRes();
      await handler(req, res);
      expect(res.status).toHaveBeenCalledWith(404);
    });

    it("successfully accepts invite and marks it used", async () => {
      (prisma.agencyInvite.findUnique as any).mockResolvedValue({
        id: "inv1",
        email: "alice@test.com",
        agencyId: "a1",
        agencyRole: "AGENCY_EDITOR",
        customRoleId: null,
        usedAt: null,
        expiresAt: new Date(Date.now() + 86400000),
        agency: { id: "a1", name: "Test" },
      });
      (internalFetch as any).mockResolvedValue({
        ok: true,
        json: async () => ({ id: "user-new" }),
      });
      (prisma.agencyInvite.update as any).mockResolvedValue({});
      const handler = await getRouteHandler("POST", "/invites/:token/accept");
      const req = mockReq({
        params: { token: "valid-tok" },
        body: { name: "Alice", password: "pw123" },
      });
      const res = mockRes();
      await handler(req, res);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({ success: true }),
      );
      expect(prisma.agencyInvite.update).toHaveBeenCalled();
    });
  });
});
