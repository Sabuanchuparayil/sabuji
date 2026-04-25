import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import express from "express";
import request from "supertest";

vi.mock("../lib/db", () => ({
  prisma: {
    clientSiteAnalysis: { upsert: vi.fn() },
    client: { findUnique: vi.fn() },
  },
}));

vi.mock("../lib/access", () => ({
  isAgencyUser: vi.fn(() => true),
  canAccessClient: vi.fn(() => Promise.resolve(true)),
  canEditAsAgency: vi.fn(() => true),
}));

vi.mock("../lib/plan-limits-check", () => ({
  checkAddonEnabled: vi.fn(),
  checkCreditsAndDeduct: vi.fn(),
  recordUsage: vi.fn(),
  incrementClientSpent: vi.fn(),
  refundCredits: vi.fn(() => Promise.resolve()),
}));

vi.mock("../middleware/ai-rate-limit", () => ({
  aiRateLimit: () => (_req: unknown, _res: unknown, next: () => void) => next(),
}));

vi.mock("../lib/platform-settings", () => ({
  resolveSetting: vi.fn(async (key: string) => process.env[key]?.trim() ?? null),
}));

vi.mock("../lib/ai", () => ({
  runWithAiFallback: vi.fn(async (_agencyId: string, _action: string, run: (ctx: unknown) => Promise<unknown>) => {
    const text = JSON.stringify({
      gaps: [],
      quickWins: [],
      longTermTargets: [],
      overallRanking: 1,
      totalCompared: 1,
      comparison: [],
      clientAdvantages: [],
      clientDisadvantages: [],
      actionPlan: [],
      roadmap: { summary: "x", phases: [], keyMetrics: [], quickWins: [], toolsNeeded: [] },
    });
    return run({
      client: {
        messages: {
          create: vi.fn().mockResolvedValue({
            content: [{ type: "text", text }],
          }),
        },
      },
      model: "test-model",
    });
  }),
  AiConfigError: class AiConfigError extends Error {},
}));

import { prisma } from "../lib/db";
import { checkAddonEnabled, checkCreditsAndDeduct } from "../lib/plan-limits-check";
import { seoToolsRoutes } from "./seo-tools";

const mockPrisma = prisma as unknown as {
  clientSiteAnalysis: { upsert: ReturnType<typeof vi.fn> };
  client: { findUnique: ReturnType<typeof vi.fn> };
};

function buildApp() {
  const app = express();
  app.use(express.json());
  app.use("/:clientId/seo", (req, _res, next) => {
    (req as express.Request & { user?: object }).user = {
      sub: "u1",
      agencyId: "agency-1",
      agencyRole: "AGENCY_ADMIN",
      isPlatformAdmin: false,
      permissions: ["clients.edit", "content.edit"],
      stakeholderClients: [],
    };
    next();
  }, seoToolsRoutes);
  return app;
}

const mockPsiLighthouse = {
  lighthouseResult: {
    categories: {
      performance: { score: 0.9 },
      accessibility: { score: 0.95 },
      "best-practices": { score: 0.88 },
      seo: { score: 0.92 },
    },
    audits: {},
  },
};

describe("seo-tools routes", () => {
  const fetchSpy = vi.spyOn(globalThis, "fetch");
  const mockAddon = vi.mocked(checkAddonEnabled);
  const mockCredits = vi.mocked(checkCreditsAndDeduct);

  beforeEach(() => {
    vi.clearAllMocks();
    fetchSpy.mockReset();
    mockPrisma.clientSiteAnalysis.upsert.mockResolvedValue({} as never);
    mockAddon.mockResolvedValue(true);
    mockCredits.mockResolvedValue({ allowed: true });
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  describe("POST /site-speed", () => {
    it("returns 400 when url is missing", async () => {
      const res = await request(buildApp()).post("/client-1/seo/site-speed").send({});
      expect(res.status).toBe(400);
      expect(res.body.error).toMatch(/url/i);
    });

    it("returns 200 and scores when PageSpeed API succeeds", async () => {
      fetchSpy.mockResolvedValue(
        new Response(JSON.stringify(mockPsiLighthouse), { status: 200, headers: { "Content-Type": "application/json" } })
      );

      const res = await request(buildApp())
        .post("/client-1/seo/site-speed")
        .send({ url: "https://example.com", strategy: "mobile" });

      expect(res.status).toBe(200);
      expect(res.body.scores).toMatchObject({
        performance: 90,
        seo: 92,
      });
      expect(res.body.url).toBe("https://example.com");
      expect(mockPrisma.clientSiteAnalysis.upsert).toHaveBeenCalled();
    });

    it("returns 502 when PageSpeed API returns error status", async () => {
      fetchSpy.mockResolvedValue(new Response("bad", { status: 500 }));

      const res = await request(buildApp())
        .post("/client-1/seo/site-speed")
        .send({ url: "https://example.com" });

      expect(res.status).toBe(502);
    });
  });

  describe("POST /backlinks", () => {
    it("returns 403 when SEO add-on is not enabled", async () => {
      mockAddon.mockResolvedValue(false);

      const res = await request(buildApp()).post("/client-1/seo/backlinks").send({ target: "example.com" });

      expect(res.status).toBe(403);
      expect(res.body.code).toBe("ADDON_REQUIRED");
    });

    it("returns 402 when credits cannot be deducted", async () => {
      vi.stubEnv("DATAFORSEO_LOGIN", "user");
      vi.stubEnv("DATAFORSEO_PASSWORD", "pass");
      mockCredits.mockResolvedValue({ allowed: false, reason: "Insufficient credits" });

      const res = await request(buildApp()).post("/client-1/seo/backlinks").send({ target: "example.com" });

      expect(res.status).toBe(402);
      expect(res.body.code).toBe("INSUFFICIENT_CREDITS");
    });

    it("returns 503 when DataForSEO is not configured", async () => {
      vi.stubEnv("DATAFORSEO_LOGIN", "");
      vi.stubEnv("DATAFORSEO_PASSWORD", "");

      const res = await request(buildApp()).post("/client-1/seo/backlinks").send({ target: "example.com" });

      expect(res.status).toBe(503);
      expect(res.body.code).toBe("SEO_NOT_CONFIGURED");
    });

    it("returns summary when DataForSEO succeeds", async () => {
      vi.stubEnv("DATAFORSEO_LOGIN", "user");
      vi.stubEnv("DATAFORSEO_PASSWORD", "pass");

      fetchSpy.mockResolvedValue(
        new Response(
          JSON.stringify({
            tasks: [
              {
                status_code: 20000,
                result: [
                  {
                    total_count: 2,
                    items: [
                      {
                        url_from: "https://a.com",
                        domain_from: "a.com",
                        url_to: "https://example.com",
                        anchor: "x",
                        rank: 1,
                        domain_from_rank: 2,
                        is_nofollow: false,
                        first_seen: "2026-01-01",
                      },
                    ],
                  },
                ],
              },
            ],
          }),
          { status: 200 }
        )
      );

      const res = await request(buildApp()).post("/client-1/seo/backlinks").send({ target: "example.com", limit: 10 });

      expect(res.status).toBe(200);
      expect(res.body.totalBacklinks).toBe(2);
      expect(res.body.items).toHaveLength(1);
      expect(mockCredits).toHaveBeenCalledWith("agency-1", 5);
    });
  });

  describe("POST /keywords", () => {
    it("returns 402 when credits fail", async () => {
      vi.stubEnv("DATAFORSEO_LOGIN", "user");
      vi.stubEnv("DATAFORSEO_PASSWORD", "pass");
      mockCredits.mockResolvedValue({ allowed: false, reason: "No credits" });

      const res = await request(buildApp()).post("/client-1/seo/keywords").send({ keywords: ["a"] });

      expect(res.status).toBe(402);
    });
  });
});
