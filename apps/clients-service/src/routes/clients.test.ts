import { describe, it, expect, vi, beforeEach } from "vitest";
import crypto from "crypto";

vi.mock("../lib/db", () => ({
  prisma: {
    client: { findUnique: vi.fn() },
    webhookEndpoint: { findMany: vi.fn(), update: vi.fn() },
  },
}));

vi.mock("../lib/url-validator", async (importOriginal) => {
  const mod = await importOriginal<typeof import("../lib/url-validator")>();
  return {
    ...mod,
    validateExternalUrlWithDns: async (raw: string) => {
      const r = mod.validateExternalUrl(raw);
      return { valid: r.valid, url: r.url, error: r.error };
    },
  };
});

import { validateExternalUrl } from "../lib/url-validator";
import { dispatchWebhook } from "../lib/webhook-dispatcher";
import { generateReportHtml, type ReportData } from "../lib/report-generator";
import { getCreditWeight, CREDIT_WEIGHTS } from "../lib/credit-weights";
import {
  isAgencyUser,
  canEditAsAgency,
  canManageStakeholders,
  canApproveContent,
  canEditRequirements,
  type JwtUser,
} from "../lib/access";
import { prisma } from "../lib/db";

const mockPrisma = prisma as unknown as {
  client: { findUnique: ReturnType<typeof vi.fn> };
  webhookEndpoint: { findMany: ReturnType<typeof vi.fn>; update: ReturnType<typeof vi.fn> };
};

function mockReq(overrides: any = {}): any {
  return {
    user: {
      sub: "u1",
      agencyId: "a1",
      agencyRole: "AGENCY_ADMIN",
      isPlatformAdmin: false,
      permissions: ["clients.create", "clients.edit", "clients.delete", "content.create", "content.edit"],
      stakeholderClients: [],
    },
    params: {},
    query: {},
    body: {},
    headers: {},
    ...overrides,
  };
}

function mockRes(): any {
  const res: any = {
    status: vi.fn().mockReturnThis(),
    json: vi.fn().mockReturnThis(),
  };
  return res;
}

function makeReportData(overrides: Partial<ReportData> = {}): ReportData {
  return {
    clientName: "Test Client",
    period: { start: "2026-01-01", end: "2026-01-31" },
    metrics: {
      impressions: 100000,
      clicks: 5000,
      engagements: 3000,
      conversions: 200,
      spend: 1500,
      revenue: 5000,
      ctr: 5.0,
      cpc: 0.3,
      roi: 233.33,
    },
    platformBreakdown: [
      { platform: "Instagram", impressions: 60000, engagements: 2000, spend: 800 },
      { platform: "Facebook", impressions: 40000, engagements: 1000, spend: 700 },
    ],
    contentStats: {
      total: 30,
      published: 25,
      scheduled: 5,
      topPerforming: [
        { title: "Summer Sale", platform: "Instagram", engagements: 1200 },
      ],
    },
    milestoneProgress: [
      { title: "Launch campaign", status: "completed", targetDate: "2026-01-15" },
    ],
    competitorAlerts: 2,
    ...overrides,
  };
}

// ---------------------------------------------------------------------------
// 1. URL Validator
// ---------------------------------------------------------------------------
describe("validateExternalUrl", () => {
  it("accepts a valid HTTP URL", () => {
    const result = validateExternalUrl("http://example.com/path");
    expect(result.valid).toBe(true);
    expect(result.url).toBeDefined();
    expect(result.url!.hostname).toBe("example.com");
  });

  it("accepts a valid HTTPS URL", () => {
    const result = validateExternalUrl("https://api.example.com/webhook");
    expect(result.valid).toBe(true);
    expect(result.url!.protocol).toBe("https:");
  });

  it("returns a URL object for valid URLs", () => {
    const result = validateExternalUrl("https://example.com/foo?bar=1");
    expect(result.valid).toBe(true);
    expect(result.url!.pathname).toBe("/foo");
    expect(result.url!.searchParams.get("bar")).toBe("1");
  });

  it("blocks 127.0.0.1", () => {
    const result = validateExternalUrl("http://127.0.0.1:8080/hook");
    expect(result.valid).toBe(false);
    expect(result.error).toMatch(/internal/i);
  });

  it("blocks 10.x private IPs", () => {
    const result = validateExternalUrl("http://10.0.0.5/internal");
    expect(result.valid).toBe(false);
    expect(result.error).toMatch(/private/i);
  });

  it("blocks 192.168.x private IPs", () => {
    const result = validateExternalUrl("http://192.168.1.1/admin");
    expect(result.valid).toBe(false);
    expect(result.error).toMatch(/private/i);
  });

  it("blocks 172.16.x private IPs", () => {
    const result = validateExternalUrl("http://172.16.0.1/admin");
    expect(result.valid).toBe(false);
    expect(result.error).toMatch(/private/i);
  });

  it("blocks cloud metadata IP 169.254.169.254", () => {
    const result = validateExternalUrl("http://169.254.169.254/latest/meta-data/");
    expect(result.valid).toBe(false);
    expect(result.error).toMatch(/private/i);
  });

  it("blocks localhost", () => {
    const result = validateExternalUrl("http://localhost:3000");
    expect(result.valid).toBe(false);
    expect(result.error).toMatch(/internal/i);
  });

  it("blocks 0.0.0.0", () => {
    const result = validateExternalUrl("http://0.0.0.0:5000");
    expect(result.valid).toBe(false);
    expect(result.error).toMatch(/internal/i);
  });

  it("blocks metadata.google.internal", () => {
    const result = validateExternalUrl("http://metadata.google.internal/computeMetadata/v1/");
    expect(result.valid).toBe(false);
    expect(result.error).toMatch(/internal/i);
  });

  it("blocks ftp:// protocol", () => {
    const result = validateExternalUrl("ftp://files.example.com/data.csv");
    expect(result.valid).toBe(false);
    expect(result.error).toMatch(/http/i);
  });

  it("blocks file:// protocol", () => {
    const result = validateExternalUrl("file:///etc/passwd");
    expect(result.valid).toBe(false);
    expect(result.error).toMatch(/http/i);
  });

  it("returns error for invalid URL format", () => {
    const result = validateExternalUrl("not-a-url");
    expect(result.valid).toBe(false);
    expect(result.error).toMatch(/invalid/i);
  });

  it("returns error for empty string", () => {
    const result = validateExternalUrl("");
    expect(result.valid).toBe(false);
    expect(result.error).toMatch(/invalid/i);
  });
});

// ---------------------------------------------------------------------------
// 2. Webhook Dispatcher
// ---------------------------------------------------------------------------
describe("dispatchWebhook", () => {
  const fetchSpy = vi.spyOn(globalThis, "fetch");

  beforeEach(() => {
    vi.clearAllMocks();
    fetchSpy.mockReset();
  });

  it("returns early when no endpoints match", async () => {
    mockPrisma.client.findUnique.mockResolvedValue({ agencyId: "a1" });
    mockPrisma.webhookEndpoint.findMany.mockResolvedValue([]);

    await dispatchWebhook("client-1", "content.published", { id: "c1" });

    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("sends POST with correct headers and body", async () => {
    const endpoint = {
      id: "ep1",
      url: "https://hooks.example.com/wh",
      secret: "test-secret",
      failCount: 0,
      isActive: true,
      events: ["content.published"],
    };

    mockPrisma.client.findUnique.mockResolvedValue({ agencyId: "a1" });
    mockPrisma.webhookEndpoint.findMany.mockResolvedValue([endpoint]);
    mockPrisma.webhookEndpoint.update.mockResolvedValue({ ...endpoint, failCount: 0 });
    fetchSpy.mockResolvedValue(new Response("ok", { status: 200 }));

    await dispatchWebhook("client-1", "content.published", { id: "c1" });

    expect(fetchSpy).toHaveBeenCalledTimes(1);
    const [url, opts] = fetchSpy.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://hooks.example.com/wh");
    expect(opts.method).toBe("POST");
    expect(opts.headers).toHaveProperty("Content-Type", "application/json");
    expect(opts.headers).toHaveProperty("X-Sabuji-Event", "content.published");
  });

  it("generates valid HMAC-SHA256 signature", async () => {
    const secret = "my-webhook-secret";
    const endpoint = {
      id: "ep1",
      url: "https://hooks.example.com/wh",
      secret,
      failCount: 0,
      isActive: true,
      events: ["content.published"],
    };

    mockPrisma.client.findUnique.mockResolvedValue({ agencyId: "a1" });
    mockPrisma.webhookEndpoint.findMany.mockResolvedValue([endpoint]);
    mockPrisma.webhookEndpoint.update.mockResolvedValue({ ...endpoint, failCount: 0 });
    fetchSpy.mockResolvedValue(new Response("ok", { status: 200 }));

    await dispatchWebhook("client-1", "content.published", { id: "c1" });

    const [, opts] = fetchSpy.mock.calls[0] as [string, RequestInit];
    const body = opts.body as string;
    const expectedSig = crypto.createHmac("sha256", secret).update(body).digest("hex");
    expect((opts.headers as Record<string, string>)["X-Sabuji-Signature"]).toBe(expectedSig);
  });

  it("does not throw when fetch rejects", async () => {
    const endpoint = {
      id: "ep1",
      url: "https://hooks.example.com/wh",
      secret: "s",
      failCount: 0,
      isActive: true,
      events: ["content.published"],
    };

    mockPrisma.client.findUnique.mockResolvedValue({ agencyId: "a1" });
    mockPrisma.webhookEndpoint.findMany.mockResolvedValue([endpoint]);
    mockPrisma.webhookEndpoint.update.mockResolvedValue({ ...endpoint, failCount: 1 });
    fetchSpy.mockRejectedValue(new Error("network down"));

    await expect(
      dispatchWebhook("client-1", "content.published", { id: "c1" }),
    ).resolves.toBeUndefined();
  });

  it("skips endpoints with invalid URLs", async () => {
    const endpoint = {
      id: "ep1",
      url: "http://127.0.0.1:9999/evil",
      secret: "s",
      failCount: 0,
      isActive: true,
      events: ["content.published"],
    };

    mockPrisma.client.findUnique.mockResolvedValue({ agencyId: "a1" });
    mockPrisma.webhookEndpoint.findMany.mockResolvedValue([endpoint]);

    await dispatchWebhook("client-1", "content.published", { id: "c1" });

    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("resets fail count on successful delivery", async () => {
    const endpoint = {
      id: "ep1",
      url: "https://hooks.example.com/wh",
      secret: "s",
      failCount: 3,
      isActive: true,
      events: ["content.published"],
    };

    mockPrisma.client.findUnique.mockResolvedValue({ agencyId: "a1" });
    mockPrisma.webhookEndpoint.findMany.mockResolvedValue([endpoint]);
    mockPrisma.webhookEndpoint.update.mockResolvedValue({ ...endpoint, failCount: 0 });
    fetchSpy.mockResolvedValue(new Response("ok", { status: 200 }));

    await dispatchWebhook("client-1", "content.published", { id: "c1" });

    expect(mockPrisma.webhookEndpoint.update).toHaveBeenCalledWith({
      where: { id: "ep1" },
      data: { failCount: 0, lastSentAt: expect.any(Date) },
    });
  });
});

// ---------------------------------------------------------------------------
// 3. Report Generator (indirectly tests escapeHtml / formatNumber / etc.)
// ---------------------------------------------------------------------------
describe("generateReportHtml", () => {
  it("escapes HTML special characters in clientName", () => {
    const data = makeReportData({ clientName: '<script>alert("xss")</script>' });
    const html = generateReportHtml(data);
    expect(html).not.toContain("<script>");
    expect(html).toContain("&lt;script&gt;");
  });

  it("escapes single quotes in agency name", () => {
    const data = makeReportData({ agencyName: "O'Malley's Agency" });
    const html = generateReportHtml(data);
    expect(html).toContain("O&#39;Malley&#39;s Agency");
  });

  it("passes normal text through unmodified", () => {
    const data = makeReportData({ clientName: "Acme Corp" });
    const html = generateReportHtml(data);
    expect(html).toContain("Acme Corp Performance Report");
  });

  it("returns valid HTML document structure", () => {
    const html = generateReportHtml(makeReportData());
    expect(html).toContain("<!DOCTYPE html>");
    expect(html).toContain("<html lang=\"en\">");
    expect(html).toContain("</html>");
  });

  it("includes platform breakdown table rows", () => {
    const html = generateReportHtml(makeReportData());
    expect(html).toContain("Instagram");
    expect(html).toContain("Facebook");
  });

  it("formats large numbers with K/M suffix in metric cards", () => {
    const data = makeReportData({
      metrics: {
        impressions: 2_500_000,
        clicks: 50_000,
        engagements: 800,
        conversions: 200,
        spend: 1500,
        revenue: null,
        ctr: 2.0,
        cpc: 0.03,
        roi: null,
      },
    });
    const html = generateReportHtml(data);
    expect(html).toContain("2.5M");
    expect(html).toContain("50.0K");
  });

  it("shows N/A when ROI is null", () => {
    const data = makeReportData({
      metrics: { ...makeReportData().metrics, roi: null },
    });
    const html = generateReportHtml(data);
    expect(html).toMatch(/ROI[\s\S]*?N\/A/);
  });

  it("renders competitor alerts section when alerts > 0", () => {
    const data = makeReportData({ competitorAlerts: 5 });
    const html = generateReportHtml(data);
    expect(html).toContain("5");
    expect(html).toContain("competitor alert");
  });

  it("escapes HTML in AI narrative", () => {
    const data = makeReportData({ aiNarrative: 'Performance was <strong>"excellent"</strong>' });
    const html = generateReportHtml(data);
    expect(html).toContain("&lt;strong&gt;");
    expect(html).toContain("&quot;excellent&quot;");
  });
});

// ---------------------------------------------------------------------------
// 4. Credit Weights
// ---------------------------------------------------------------------------
describe("getCreditWeight", () => {
  it("returns correct weight for 'strategy'", () => {
    expect(getCreditWeight("strategy")).toBe(3);
  });

  it("returns correct weight for 'content'", () => {
    expect(getCreditWeight("content")).toBe(1);
  });

  it("returns correct weight for 'creatives_generate'", () => {
    expect(getCreditWeight("creatives_generate")).toBe(2);
  });

  it("returns default weight of 1 for unknown actions", () => {
    expect(getCreditWeight("unknown_action")).toBe(1);
  });

  it("CREDIT_WEIGHTS map contains expected keys", () => {
    const expectedKeys = [
      "content",
      "strategy",
      "creatives_generate",
      "roi_generate",
      "voice_check",
      "trend_analysis",
      "intelligence",
      "swipe",
      "video_generate",
    ];
    for (const key of expectedKeys) {
      expect(CREDIT_WEIGHTS).toHaveProperty(key);
      expect(typeof CREDIT_WEIGHTS[key]).toBe("number");
    }
  });
});

// ---------------------------------------------------------------------------
// 5. Access Control (supplements access.test.ts)
// ---------------------------------------------------------------------------
describe("access control – additional coverage", () => {
  it("canEditAsAgency returns true for AGENCY_ADMIN", () => {
    expect(canEditAsAgency({ agencyId: "a1", agencyRole: "AGENCY_ADMIN" } as JwtUser)).toBe(true);
  });

  it("canEditAsAgency returns false for AGENCY_VIEWER", () => {
    expect(canEditAsAgency({ agencyId: "a1", agencyRole: "AGENCY_VIEWER" } as JwtUser)).toBe(false);
  });

  it("canEditAsAgency returns true for platform admin regardless of agencyRole", () => {
    expect(canEditAsAgency({ isPlatformAdmin: true, agencyRole: "AGENCY_VIEWER" } as JwtUser)).toBe(true);
  });

  it("isAgencyUser returns false for stakeholder-only user", () => {
    expect(
      isAgencyUser({
        isPlatformAdmin: false,
        agencyId: null,
        stakeholderClients: [{ clientId: "c1", role: "CLIENT_ADMIN" }],
      } as JwtUser),
    ).toBe(false);
  });

  it("canManageStakeholders rejects CLIENT_EDITOR", () => {
    expect(canManageStakeholders("CLIENT_EDITOR")).toBe(false);
  });

  it("canApproveContent rejects CLIENT_VIEWER", () => {
    expect(canApproveContent("CLIENT_VIEWER")).toBe(false);
  });

  it("canEditRequirements allows CLIENT_ADMIN", () => {
    expect(canEditRequirements("CLIENT_ADMIN")).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// 6. Mock request/response helpers – sanity checks
// ---------------------------------------------------------------------------
describe("mock helpers", () => {
  it("mockReq returns default user with expected shape", () => {
    const req = mockReq();
    expect(req.user.sub).toBe("u1");
    expect(req.user.agencyId).toBe("a1");
    expect(req.user.permissions).toContain("clients.create");
  });

  it("mockReq allows overriding user fields", () => {
    const req = mockReq({ user: { sub: "u2", agencyId: "a2" } });
    expect(req.user.sub).toBe("u2");
    expect(req.user.agencyId).toBe("a2");
  });

  it("mockRes returns chainable status and json", () => {
    const res = mockRes();
    const chained = res.status(200).json({ ok: true });
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({ ok: true });
    expect(chained).toBe(res);
  });
});
