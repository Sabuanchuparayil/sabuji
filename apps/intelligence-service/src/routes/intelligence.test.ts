import { describe, it, expect, vi, beforeEach } from "vitest";
import { intelligenceRoutes, intelligenceInternalRoutes } from "./intelligence";

function mockReq(overrides: Record<string, any> = {}) {
  return {
    params: {},
    query: {},
    body: {},
    headers: {},
    ...overrides,
  } as any;
}

function mockRes() {
  const res: any = {
    statusCode: 200,
    status(code: number) {
      this.statusCode = code;
      return this;
    },
    json(data: any) {
      this._body = data;
      return this;
    },
    _body: null as any,
  };
  return res;
}

function getRouteHandler(method: string, pathPattern: string) {
  const layer = (intelligenceRoutes as any).stack.find(
    (l: any) =>
      l.route &&
      l.route.path === pathPattern &&
      l.route.methods[method.toLowerCase()],
  );
  if (!layer) throw new Error(`No route found: ${method} ${pathPattern}`);
  const handlers = layer.route.stack.map((s: any) => s.handle);
  return handlers[handlers.length - 1];
}

describe("intelligence routes", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  // --- GET /market/:market ---

  describe("GET /market/:market", () => {
    it("returns market data for UAE", () => {
      const handler = getRouteHandler("GET", "/market/:market");
      const req = mockReq({ params: { market: "UAE" } });
      const res = mockRes();
      handler(req, res);
      expect(res.statusCode).toBe(200);
      expect(res._body.code).toBe("UAE");
      expect(res._body.name).toBe("United Arab Emirates");
      expect(res._body.currency).toBe("AED");
    });

    it("returns market data for KSA", () => {
      const handler = getRouteHandler("GET", "/market/:market");
      const req = mockReq({ params: { market: "KSA" } });
      const res = mockRes();
      handler(req, res);
      expect(res.statusCode).toBe(200);
      expect(res._body.code).toBe("KSA");
      expect(res._body.name).toBe("Saudi Arabia");
    });

    it("returns market data for INDIA with correct primary language", () => {
      const handler = getRouteHandler("GET", "/market/:market");
      const req = mockReq({ params: { market: "INDIA" } });
      const res = mockRes();
      handler(req, res);
      expect(res.statusCode).toBe(200);
      expect(res._body.code).toBe("INDIA");
      expect(res._body.primaryLanguage).toBe("hi");
      expect(res._body.platforms).toBeDefined();
    });

    it("returns 404 for unknown market code", () => {
      const handler = getRouteHandler("GET", "/market/:market");
      const req = mockReq({ params: { market: "MARS" } });
      const res = mockRes();
      handler(req, res);
      expect(res.statusCode).toBe(404);
      expect(res._body.error).toContain("Unknown market");
    });

    it("includes platform penetration data for UAE", () => {
      const handler = getRouteHandler("GET", "/market/:market");
      const req = mockReq({ params: { market: "UAE" } });
      const res = mockRes();
      handler(req, res);
      expect(res._body.platforms).toBeDefined();
      expect(res._body.platforms.whatsapp).toBeDefined();
      expect(res._body.platforms.whatsapp.penetration).toBeGreaterThan(0);
    });

    it("returns regulatory info for each market", () => {
      const handler = getRouteHandler("GET", "/market/:market");
      for (const code of ["UAE", "KSA", "INDIA", "PAKISTAN", "BANGLADESH", "UK", "US"]) {
        const req = mockReq({ params: { market: code } });
        const res = mockRes();
        handler(req, res);
        expect(res._body.regulatory).toBeDefined();
        expect(res._body.regulatory.paidPartnershipDisclosureRequired).toBe(true);
      }
    });
  });

  // --- GET /calendar ---

  describe("GET /calendar", () => {
    it("returns calendar entries without filters", () => {
      const handler = getRouteHandler("GET", "/calendar");
      const req = mockReq();
      const res = mockRes();
      handler(req, res);
      expect(res.statusCode).toBe(200);
      expect(Array.isArray(res._body.entries)).toBe(true);
      expect(res._body.count).toBe(res._body.entries.length);
    });

    it("filters entries by market", () => {
      const handler = getRouteHandler("GET", "/calendar");
      const req = mockReq({ query: { market: "INDIA" } });
      const res = mockRes();
      handler(req, res);
      expect(res._body.entries.length).toBeGreaterThan(0);
      for (const e of res._body.entries) {
        expect(e.markets).toContain("INDIA");
      }
    });

    it("filters entries by year", () => {
      const handler = getRouteHandler("GET", "/calendar");
      const req = mockReq({ query: { year: "2026" } });
      const res = mockRes();
      handler(req, res);
      for (const e of res._body.entries) {
        expect(e.id.endsWith("-2026")).toBe(true);
      }
    });

    it("returns count field matching entries array length", () => {
      const handler = getRouteHandler("GET", "/calendar");
      const req = mockReq({ query: { market: "UAE" } });
      const res = mockRes();
      handler(req, res);
      expect(res._body.count).toBe(res._body.entries.length);
    });
  });

  // --- GET /benchmarks ---

  describe("GET /benchmarks", () => {
    it("returns benchmark data with defaults (UAE / general)", () => {
      const handler = getRouteHandler("GET", "/benchmarks");
      const req = mockReq();
      const res = mockRes();
      handler(req, res);
      expect(res.statusCode).toBe(200);
      expect(res._body.avgEngagementRate).toBeGreaterThan(0);
      expect(res._body.recommendedPostingFrequency).toBeDefined();
      expect(res._body.source).toBe("seed");
    });

    it("returns industry-specific benchmarks", () => {
      const handler = getRouteHandler("GET", "/benchmarks");
      const req = mockReq({ query: { market: "UAE", industry: "restaurant" } });
      const res = mockRes();
      handler(req, res);
      expect(res._body.industry).toBe("restaurant");
      expect(res._body.medianPresenceScore).toBeGreaterThan(0);
    });

    it("falls back gracefully for unknown industry", () => {
      const handler = getRouteHandler("GET", "/benchmarks");
      const req = mockReq({ query: { market: "UAE", industry: "aliens" } });
      const res = mockRes();
      handler(req, res);
      expect(res._body.industry).toBe("aliens");
      expect(res._body.avgEngagementRate).toBeGreaterThan(0);
    });
  });

  // --- GET /compliance/:market ---

  describe("GET /compliance/:market", () => {
    it("returns regulatory data for known market", () => {
      const handler = getRouteHandler("GET", "/compliance/:market");
      const req = mockReq({ params: { market: "UAE" } });
      const res = mockRes();
      handler(req, res);
      expect(res.statusCode).toBe(200);
      expect(res._body.market).toBe("UAE");
      expect(res._body.paidPartnershipDisclosureRequired).toBe(true);
    });

    it("returns fallback for unknown market", () => {
      const handler = getRouteHandler("GET", "/compliance/:market");
      const req = mockReq({ params: { market: "MARS" } });
      const res = mockRes();
      handler(req, res);
      expect(res._body.market).toBe("MARS");
      expect(res._body.paidPartnershipDisclosureRequired).toBe(true);
      expect(res._body.notes).toBeDefined();
    });
  });

  // --- GET /languages ---

  describe("GET /languages", () => {
    it("returns all languages with count", () => {
      const handler = getRouteHandler("GET", "/languages");
      const res = mockRes();
      handler(mockReq(), res);
      expect(res.statusCode).toBe(200);
      expect(res._body.languages).toBeDefined();
      expect(res._body.count).toBeGreaterThanOrEqual(8);
    });

    it("each language has required fields", () => {
      const handler = getRouteHandler("GET", "/languages");
      const res = mockRes();
      handler(mockReq(), res);
      for (const lang of res._body.languages) {
        expect(lang.code).toBeDefined();
        expect(lang.name).toBeDefined();
        expect(lang.direction).toMatch(/^(ltr|rtl)$/);
      }
    });
  });

  // --- GET /languages/market/:market ---

  describe("GET /languages/market/:market", () => {
    it("returns languages for UAE including en and ar", () => {
      const handler = getRouteHandler("GET", "/languages/market/:market");
      const req = mockReq({ params: { market: "UAE" } });
      const res = mockRes();
      handler(req, res);
      expect(res.statusCode).toBe(200);
      expect(res._body.market).toBe("UAE");
      const codes = res._body.languages.map((l: any) => l.code);
      expect(codes).toContain("en");
      expect(codes).toContain("ar");
    });

    it("returns multilingual support for INDIA", () => {
      const handler = getRouteHandler("GET", "/languages/market/:market");
      const req = mockReq({ params: { market: "INDIA" } });
      const res = mockRes();
      handler(req, res);
      expect(res._body.count).toBeGreaterThanOrEqual(4);
      const codes = res._body.languages.map((l: any) => l.code);
      expect(codes).toContain("hi");
      expect(codes).toContain("en");
    });
  });

  // --- GET /languages/:code ---

  describe("GET /languages/:code", () => {
    it("returns config for English", () => {
      const handler = getRouteHandler("GET", "/languages/:code");
      const req = mockReq({ params: { code: "en" } });
      const res = mockRes();
      handler(req, res);
      expect(res.statusCode).toBe(200);
      expect(res._body.code).toBe("en");
      expect(res._body.name).toBe("English");
      expect(res._body.direction).toBe("ltr");
    });

    it("returns config for Arabic (RTL)", () => {
      const handler = getRouteHandler("GET", "/languages/:code");
      const req = mockReq({ params: { code: "ar" } });
      const res = mockRes();
      handler(req, res);
      expect(res._body.code).toBe("ar");
      expect(res._body.direction).toBe("rtl");
    });

    it("returns 404 for unknown language code", () => {
      const handler = getRouteHandler("GET", "/languages/:code");
      const req = mockReq({ params: { code: "zz" } });
      const res = mockRes();
      handler(req, res);
      expect(res.statusCode).toBe(404);
      expect(res._body.error).toContain("Unknown language");
    });
  });

  // --- GET /live-trends/:market (market trend bundle; path kept for backward compatibility) ---

  describe("GET /live-trends/:market", () => {
    it("returns trends for a known market", () => {
      const handler = getRouteHandler("GET", "/live-trends/:market");
      const req = mockReq({ params: { market: "UAE" } });
      const res = mockRes();
      handler(req, res);
      expect(res.statusCode).toBe(200);
      expect(res._body.market).toBe("UAE");
      expect(res._body.trends).toBeDefined();
      expect(res._body.stale).toBe(false);
    });

    it("returns 404 for unknown market", () => {
      const handler = getRouteHandler("GET", "/live-trends/:market");
      const req = mockReq({ params: { market: "MOON" } });
      const res = mockRes();
      handler(req, res);
      expect(res.statusCode).toBe(404);
      expect(res._body.error).toContain("Unknown market");
    });
  });

  // --- GET /industry-report/:market/:industry ---

  describe("GET /industry-report/:market/:industry", () => {
    it("returns comprehensive report for UAE restaurant", () => {
      const handler = getRouteHandler("GET", "/industry-report/:market/:industry");
      const req = mockReq({ params: { market: "UAE", industry: "restaurant" } });
      const res = mockRes();
      handler(req, res);
      expect(res.statusCode).toBe(200);
      expect(res._body.market).toBe("UAE");
      expect(res._body.industry).toBe("restaurant");
      expect(res._body.marketOverview).toBeDefined();
      expect(res._body.marketOverview.name).toBe("United Arab Emirates");
      expect(res._body.platformPenetration).toBeDefined();
      expect(res._body.benchmark).toBeDefined();
      expect(res._body.upcomingEvents).toBeDefined();
      expect(res._body.regulatory).toBeDefined();
    });

    it("returns 404 for unknown market", () => {
      const handler = getRouteHandler("GET", "/industry-report/:market/:industry");
      const req = mockReq({ params: { market: "ATLANTIS", industry: "retail" } });
      const res = mockRes();
      handler(req, res);
      expect(res.statusCode).toBe(404);
      expect(res._body.error).toContain("Unknown market");
    });
  });

  // --- POST /analyze ---

  describe("POST /analyze", () => {
    it("returns 503 when AI is not configured", async () => {
      delete process.env.CLAUDE_API_KEY;
      delete process.env.OPENAI_API_KEY;
      delete process.env.GOOGLE_AI_KEY;
      delete process.env.GEMINI_API_KEY;
      delete process.env.PLATFORM_SERVICE_URL;
      const handler = getRouteHandler("POST", "/analyze");
      const req = mockReq({ body: { market: "UAE", industry: "retail" } });
      const res = mockRes();
      await handler(req, res);
      expect(res.statusCode).toBe(503);
      expect(res._body.code).toBe("AI_NOT_CONFIGURED");
    });

    it("returns 400 when market or industry is missing", async () => {
      vi.stubEnv("CLAUDE_API_KEY", "sk-test");
      const handler = getRouteHandler("POST", "/analyze");
      const req = mockReq({ body: {} });
      const res = mockRes();
      await handler(req, res);
      expect(res.statusCode).toBe(400);
      expect(res._body.error).toContain("required");
    });
  });

  // --- Internal cron routes ---

  describe("POST /cron/intelligence-refresh (internal)", () => {
    function getInternalHandler(method: string, pathPattern: string) {
      const layer = (intelligenceInternalRoutes as any).stack.find(
        (l: any) =>
          l.route &&
          l.route.path === pathPattern &&
          l.route.methods[method.toLowerCase()],
      );
      if (!layer) throw new Error(`No internal route found: ${method} ${pathPattern}`);
      const handlers = layer.route.stack.map((s: any) => s.handle);
      return handlers[handlers.length - 1];
    }

    it("returns ok with pre-warmed data counts", () => {
      const handler = getInternalHandler("POST", "/cron/intelligence-refresh");
      const req = mockReq();
      const res = mockRes();
      handler(req, res);
      expect(res.statusCode).toBe(200);
      expect(res._body.ok).toBe(true);
      expect(res._body.trendsCached).toBeGreaterThanOrEqual(5);
      expect(res._body.calendarEntries).toBeGreaterThanOrEqual(40);
      expect(res._body.upcomingByMarket).toBeDefined();
      expect(res._body.dimensionRefsComputed).toBeDefined();
    });
  });
});
