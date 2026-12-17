import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import express from "express";
import request from "supertest";

// ---------------------------------------------------------------------------
// Hoisted mock objects – available before vi.mock factories run
// ---------------------------------------------------------------------------

const { mockPrisma, mockInternalFetch, mockAddPublishJob } = vi.hoisted(
  () => ({
    mockPrisma: {
      adCampaign: {
        create: vi.fn(),
        findFirst: vi.fn(),
        findUnique: vi.fn(),
        findMany: vi.fn(),
        update: vi.fn(),
        count: vi.fn(),
      },
      platformConnection: {
        findFirst: vi.fn(),
      },
      publishJob: {
        findFirst: vi.fn(),
        create: vi.fn(),
      },
    },
    mockInternalFetch: vi.fn(),
    mockAddPublishJob: vi.fn(),
  }),
);

// ---------------------------------------------------------------------------
// Module mocks
// ---------------------------------------------------------------------------

vi.mock("../generated/social-client/client", () => ({
  Prisma: {},
  PrismaClient: vi.fn(),
}));

vi.mock("../middleware/tenant", () => ({
  requireAuth: (_req: any, _res: any, next: any) => next(),
  requireAgencyOrPortal: (_req: any, _res: any, next: any) => next(),
  requireWriteAccess: (_req: any, _res: any, next: any) => next(),
  requirePermission: () => (_req: any, _res: any, next: any) => next(),
}));

vi.mock("../lib/db", () => ({ prisma: mockPrisma }));

vi.mock("../lib/verify-client-access", () => ({
  verifyClientAccess: vi.fn().mockResolvedValue(true),
}));

vi.mock("../lib/internal-fetch", () => ({
  internalFetch: mockInternalFetch,
}));

vi.mock("../lib/env", () => ({
  getServiceUrl: (_key: string, fallback: string) =>
    fallback ?? "http://localhost:4003",
  getRequiredEnv: () => "mock",
}));

vi.mock("../lib/queue", () => ({
  addPublishJob: mockAddPublishJob,
}));

// ---------------------------------------------------------------------------
// Imports (after mocks)
// ---------------------------------------------------------------------------

import { adsRoutes } from "./ads";
import { verifyClientAccess } from "../lib/verify-client-access";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function buildApp() {
  const app = express();
  app.use(express.json());
  app.use((req: any, _res: any, next: any) => {
    req.user = {
      sub: "user-1",
      id: "user-1",
      agencyId: "agency-1",
      isPlatformAdmin: false,
    };
    next();
  });
  app.use("/ads", adsRoutes);
  return app;
}

const app = buildApp();

// ===========================================================================
// Ads Routes
// ===========================================================================

describe("Ads Routes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(verifyClientAccess).mockResolvedValue(true);
  });

  // -----------------------------------------------------------------------
  // POST /ads/campaigns
  // -----------------------------------------------------------------------
  describe("POST /ads/campaigns", () => {
    it("returns 400 when required fields are missing", async () => {
      const res = await request(app)
        .post("/ads/campaigns")
        .send({ clientId: "c1" });

      expect(res.status).toBe(400);
      expect(res.body.code).toBe("INVALID_BODY");
    });

    it("returns 400 when name and objective are missing", async () => {
      const res = await request(app)
        .post("/ads/campaigns")
        .send({ clientId: "c1", connectionId: "conn-1" });

      expect(res.status).toBe(400);
    });

    it("returns 403 when client access is denied", async () => {
      vi.mocked(verifyClientAccess).mockResolvedValueOnce(false);

      const res = await request(app).post("/ads/campaigns").send({
        clientId: "c1",
        connectionId: "conn-1",
        name: "Test",
        objective: "engagement",
      });

      expect(res.status).toBe(403);
      expect(res.body.error).toBe("Forbidden");
    });

    it("returns 404 when connection not found", async () => {
      mockPrisma.platformConnection.findFirst.mockResolvedValueOnce(null);

      const res = await request(app).post("/ads/campaigns").send({
        clientId: "c1",
        connectionId: "conn-1",
        name: "Test",
        objective: "engagement",
      });

      expect(res.status).toBe(404);
      expect(res.body.error).toBe("Connection not found");
    });

    it.each(["tiktok", "linkedin", "youtube", "twitter"])(
      "rejects campaigns on %s connections (no ad launch adapter)",
      async (platform) => {
        mockPrisma.platformConnection.findFirst.mockResolvedValueOnce({ id: "conn-1", platform });

        const res = await request(app).post("/ads/campaigns").send({
          clientId: "c1",
          connectionId: "conn-1",
          name: "Test",
          objective: "engagement",
        });

        expect(res.status).toBe(400);
        expect(res.body.code).toBe("ADS_PLATFORM_UNSUPPORTED");
        expect(mockPrisma.adCampaign.create).not.toHaveBeenCalled();
      },
    );

    it("accepts Google and TikTok connections at campaign level", async () => {
      mockPrisma.platformConnection.findFirst.mockResolvedValueOnce({ id: "conn-g", platform: "google_ads" });
      mockPrisma.adCampaign.create.mockResolvedValueOnce({ id: "camp-g" });
      const google = await request(app).post("/ads/campaigns").send({
        clientId: "c1",
        connectionId: "conn-g",
        name: "Search",
        objective: "conversions",
        budget: { daily: 20, currency: "USD" },
      });
      expect(google.status).toBe(201);
      expect(google.body.adLevel).toBe("campaign");
      expect(mockPrisma.adCampaign.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ platform: "google_ads", objective: "SEARCH" }),
      });

      mockPrisma.platformConnection.findFirst.mockResolvedValueOnce({ id: "conn-t", platform: "tiktok_ads" });
      mockPrisma.adCampaign.create.mockResolvedValueOnce({ id: "camp-t" });
      const tiktok = await request(app).post("/ads/campaigns").send({
        clientId: "c1",
        connectionId: "conn-t",
        name: "Reach",
        objective: "leads",
        budget: { daily: 20, currency: "USD" },
      });
      expect(tiktok.status).toBe(201);
      expect(tiktok.body.adLevel).toBe("campaign");
      expect(mockPrisma.adCampaign.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ platform: "tiktok_ads", objective: "LEAD_GENERATION" }),
      });
    });

    it("creates campaign successfully and returns 201", async () => {
      const campaign = { id: "camp-1", name: "Test", status: "draft" };
      mockPrisma.platformConnection.findFirst.mockResolvedValueOnce({
        id: "conn-1",
        platform: "meta",
      });
      mockPrisma.adCampaign.create.mockResolvedValueOnce(campaign);

      const res = await request(app).post("/ads/campaigns").send({
        clientId: "c1",
        connectionId: "conn-1",
        name: "Test",
        objective: "engagement",
        budget: { daily: 50, currency: "USD" },
        targeting: { age: "18-35" },
      });

      expect(res.status).toBe(201);
      expect(res.body).toEqual({ ...campaign, adLevel: "full" });
      expect(mockPrisma.adCampaign.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          clientId: "c1",
          connectionId: "conn-1",
          platform: "meta",
          name: "Test",
          objective: "OUTCOME_ENGAGEMENT",
          status: "draft",
          budget: { daily: 50, currency: "USD" },
          targeting: { age: "18-35" },
        }),
      });
    });

    it("uses default budget when not provided", async () => {
      mockPrisma.platformConnection.findFirst.mockResolvedValueOnce({
        id: "conn-1",
        platform: "meta",
      });
      mockPrisma.adCampaign.create.mockResolvedValueOnce({ id: "camp-2" });

      await request(app).post("/ads/campaigns").send({
        clientId: "c1",
        connectionId: "conn-1",
        name: "Budget-less",
        objective: "traffic",
      });

      expect(mockPrisma.adCampaign.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          budget: { currency: "USD" },
          targeting: {},
        }),
      });
    });
  });

  // -----------------------------------------------------------------------
  // GET /ads/campaigns
  // -----------------------------------------------------------------------
  describe("GET /ads/campaigns", () => {
    it("returns 400 when clientId is missing", async () => {
      const res = await request(app).get("/ads/campaigns");
      expect(res.status).toBe(400);
      expect(res.body.error).toContain("clientId");
    });

    it("returns 403 when client access denied", async () => {
      vi.mocked(verifyClientAccess).mockResolvedValueOnce(false);

      const res = await request(app).get("/ads/campaigns?clientId=c1");
      expect(res.status).toBe(403);
    });

    it("returns paginated results with default page=1 and limit=50", async () => {
      const items = [{ id: "camp-1" }, { id: "camp-2" }];
      mockPrisma.adCampaign.findMany.mockResolvedValueOnce(items);
      mockPrisma.adCampaign.count.mockResolvedValueOnce(2);

      const res = await request(app).get("/ads/campaigns?clientId=c1");

      expect(res.status).toBe(200);
      expect(res.body).toEqual({ items, total: 2, page: 1, limit: 50 });
      expect(mockPrisma.adCampaign.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ take: 50, skip: 0 }),
      );
    });

    it("respects custom page and limit query params", async () => {
      mockPrisma.adCampaign.findMany.mockResolvedValueOnce([]);
      mockPrisma.adCampaign.count.mockResolvedValueOnce(0);

      const res = await request(app).get(
        "/ads/campaigns?clientId=c1&page=3&limit=10",
      );

      expect(res.status).toBe(200);
      expect(res.body.page).toBe(3);
      expect(res.body.limit).toBe(10);
      expect(mockPrisma.adCampaign.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ take: 10, skip: 20 }),
      );
    });
  });

  // -----------------------------------------------------------------------
  // PATCH /ads/campaigns/:id
  // -----------------------------------------------------------------------
  describe("PATCH /ads/campaigns/:id", () => {
    it("returns 404 when campaign not found", async () => {
      mockPrisma.adCampaign.findUnique.mockResolvedValueOnce(null);

      const res = await request(app)
        .patch("/ads/campaigns/camp-1")
        .send({ name: "Updated" });

      expect(res.status).toBe(404);
      expect(res.body.error).toBe("Campaign not found");
    });

    it("returns 403 when client access denied", async () => {
      mockPrisma.adCampaign.findUnique.mockResolvedValueOnce({
        id: "camp-1",
        clientId: "c1",
      });
      vi.mocked(verifyClientAccess).mockResolvedValueOnce(false);

      const res = await request(app)
        .patch("/ads/campaigns/camp-1")
        .send({ name: "Updated" });

      expect(res.status).toBe(403);
    });

    it("updates campaign with allowed fields", async () => {
      mockPrisma.adCampaign.findUnique.mockResolvedValueOnce({
        id: "camp-1",
        clientId: "c1",
      });
      mockPrisma.adCampaign.update.mockResolvedValueOnce({
        id: "camp-1",
        name: "Updated",
        objective: "conversions",
      });

      const res = await request(app)
        .patch("/ads/campaigns/camp-1")
        .send({ name: "Updated", objective: "conversions" });

      expect(res.status).toBe(200);
      expect(mockPrisma.adCampaign.update).toHaveBeenCalledWith({
        where: { id: "camp-1" },
        data: { name: "Updated", objective: "conversions" },
      });
    });

    it("rejects invalid status values", async () => {
      mockPrisma.adCampaign.findUnique.mockResolvedValueOnce({
        id: "camp-1",
        clientId: "c1",
      });

      const res = await request(app)
        .patch("/ads/campaigns/camp-1")
        .send({ status: "not_a_real_status" });

      expect(res.status).toBe(400);
      expect(res.body.code).toBe("INVALID_BODY");
      expect(mockPrisma.adCampaign.update).not.toHaveBeenCalled();
    });
  });

  // -----------------------------------------------------------------------
  // POST /ads/campaigns/:id/launch
  // -----------------------------------------------------------------------
  describe("POST /ads/campaigns/:id/launch", () => {
    it("returns 404 when campaign not found", async () => {
      mockPrisma.adCampaign.findUnique.mockResolvedValueOnce(null);

      const res = await request(app).post("/ads/campaigns/camp-1/launch");
      expect(res.status).toBe(404);
    });

    it("returns 400 when campaign status is not draft or paused", async () => {
      mockPrisma.adCampaign.findUnique.mockResolvedValueOnce({
        id: "camp-1",
        clientId: "c1",
        status: "active",
        connection: {},
      });

      const res = await request(app).post("/ads/campaigns/camp-1/launch");

      expect(res.status).toBe(400);
      expect(res.body.error).toContain("draft or paused");
    });

    it("rejects launch requests for platforms without ad support before creating an approval", async () => {
      mockPrisma.adCampaign.findUnique.mockResolvedValueOnce({
        id: "camp-1",
        clientId: "c1",
        status: "draft",
        platform: "tiktok",
        connection: {},
      });

      const res = await request(app).post("/ads/campaigns/camp-1/launch");

      expect(res.status).toBe(400);
      expect(res.body.code).toBe("ADS_PLATFORM_UNSUPPORTED");
      expect(mockInternalFetch).not.toHaveBeenCalled();
      expect(mockPrisma.adCampaign.update).not.toHaveBeenCalled();
    });

    it("creates approval request and sets pending_review", async () => {
      mockPrisma.adCampaign.findUnique.mockResolvedValueOnce({
        id: "camp-1",
        clientId: "c1",
        status: "draft",
        platform: "facebook",
        connection: {},
      });
      mockInternalFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ id: "approval-1" }),
      });
      mockPrisma.adCampaign.update.mockResolvedValueOnce({});

      const res = await request(app).post("/ads/campaigns/camp-1/launch");

      expect(res.status).toBe(200);
      expect(res.body).toEqual({
        ok: true,
        status: "pending_review",
        approvalRequestId: "approval-1",
      });
      expect(mockInternalFetch).toHaveBeenCalledWith(
        expect.stringContaining("/internal/approvals/create"),
        expect.objectContaining({ method: "POST" }),
      );
      expect(mockPrisma.adCampaign.update).toHaveBeenCalledWith({
        where: { id: "camp-1" },
        data: { status: "pending_review" },
      });
    });

    it("forwards error from approval service", async () => {
      mockPrisma.adCampaign.findUnique.mockResolvedValueOnce({
        id: "camp-1",
        clientId: "c1",
        status: "paused",
        platform: "instagram",
        connection: {},
      });
      mockInternalFetch.mockResolvedValueOnce({
        ok: false,
        status: 502,
        json: () => Promise.resolve({ error: "Upstream failure" }),
      });

      const res = await request(app).post("/ads/campaigns/camp-1/launch");

      expect(res.status).toBe(502);
      expect(res.body.error).toBe("Upstream failure");
    });
  });

  // -----------------------------------------------------------------------
  // POST /ads/campaigns/:id/pause
  // -----------------------------------------------------------------------
  describe("POST /ads/campaigns/:id/pause", () => {
    it("returns 404 when campaign not found", async () => {
      mockPrisma.adCampaign.findUnique.mockResolvedValueOnce(null);

      const res = await request(app).post("/ads/campaigns/camp-1/pause");
      expect(res.status).toBe(404);
    });

    it("returns 403 when client access denied", async () => {
      mockPrisma.adCampaign.findUnique.mockResolvedValueOnce({
        id: "camp-1",
        clientId: "c1",
      });
      vi.mocked(verifyClientAccess).mockResolvedValueOnce(false);

      const res = await request(app).post("/ads/campaigns/camp-1/pause");
      expect(res.status).toBe(403);
    });

    it("pauses campaign and returns ok", async () => {
      mockPrisma.adCampaign.findUnique.mockResolvedValueOnce({
        id: "camp-1",
        clientId: "c1",
      });
      mockPrisma.adCampaign.update.mockResolvedValueOnce({});

      const res = await request(app).post("/ads/campaigns/camp-1/pause");

      expect(res.status).toBe(200);
      expect(res.body).toEqual({ ok: true });
      expect(mockPrisma.adCampaign.update).toHaveBeenCalledWith({
        where: { id: "camp-1" },
        data: { status: "paused" },
      });
    });
  });

  // -----------------------------------------------------------------------
  // GET /ads/campaigns/:id/insights
  // -----------------------------------------------------------------------
  describe("GET /ads/campaigns/:id/insights", () => {
    it("returns 404 when campaign not found", async () => {
      mockPrisma.adCampaign.findUnique.mockResolvedValueOnce(null);

      const res = await request(app).get("/ads/campaigns/camp-1/insights");
      expect(res.status).toBe(404);
    });

    it("returns 403 when client access denied", async () => {
      mockPrisma.adCampaign.findUnique.mockResolvedValueOnce({
        id: "camp-1",
        clientId: "c1",
        platformCampaignId: null,
      });
      vi.mocked(verifyClientAccess).mockResolvedValueOnce(false);

      const res = await request(app).get("/ads/campaigns/camp-1/insights");
      expect(res.status).toBe(403);
    });

    it("returns zeroed metrics when no platformCampaignId", async () => {
      mockPrisma.adCampaign.findUnique.mockResolvedValueOnce({
        id: "camp-1",
        clientId: "c1",
        platformCampaignId: null,
      });

      const res = await request(app).get("/ads/campaigns/camp-1/insights");

      expect(res.status).toBe(200);
      expect(res.body).toEqual({
        impressions: 0,
        reach: 0,
        spend: 0,
        clicks: 0,
        conversions: 0,
        lastSyncedAt: null,
        source: "cache",
        message: "Campaign not linked to platform yet",
      });
    });

    it("returns cached metrics with adapter message when linked but no live adapter", async () => {
      mockPrisma.adCampaign.findUnique.mockResolvedValueOnce({
        id: "camp-1",
        clientId: "c1",
        platform: "unknown_platform",
        platformCampaignId: "ext-camp-123",
        platformData: null,
        connection: null,
      });

      const res = await request(app).get("/ads/campaigns/camp-1/insights");

      expect(res.status).toBe(200);
      expect(res.body).toMatchObject({
        impressions: 0,
        reach: 0,
        spend: 0,
        clicks: 0,
        conversions: 0,
        lastSyncedAt: null,
        source: "cache",
      });
      expect(res.body.message).toContain("No insights adapter");
    });
  });
});

// ===========================================================================
// Content Scheduler
// ===========================================================================

describe("Content Scheduler", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("fetches due content and queues publish jobs", async () => {
    const dueItem = {
      id: "content-1",
      clientId: "c1",
      platform: "meta",
      scheduledFor: new Date("2026-03-16T10:00:00Z"),
    };

    mockInternalFetch
      .mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve([dueItem]),
      })
      .mockResolvedValueOnce({ ok: true });

    mockPrisma.platformConnection.findFirst.mockResolvedValueOnce({
      id: "conn-1",
    });
    mockPrisma.publishJob.findFirst.mockResolvedValueOnce(null);
    mockPrisma.publishJob.create.mockResolvedValueOnce({ id: "job-1" });
    mockAddPublishJob.mockResolvedValueOnce(undefined);

    const { startContentScheduler } = await import(
      "../lib/content-scheduler"
    );
    startContentScheduler();

    await vi.advanceTimersByTimeAsync(5_000);

    expect(mockInternalFetch).toHaveBeenCalledWith(
      expect.stringContaining("/internal/content/due"),
    );
  });

  it("handles fetch failure gracefully and queues nothing", async () => {
    mockInternalFetch.mockRejectedValueOnce(new Error("Network error"));

    const { startContentScheduler } = await import(
      "../lib/content-scheduler"
    );
    startContentScheduler();

    await vi.advanceTimersByTimeAsync(5_000);

    expect(mockAddPublishJob).not.toHaveBeenCalled();
  });

  it("returns empty when clients-service responds with non-ok", async () => {
    mockInternalFetch.mockResolvedValueOnce({
      ok: false,
      status: 500,
    });

    const { startContentScheduler } = await import(
      "../lib/content-scheduler"
    );
    startContentScheduler();

    await vi.advanceTimersByTimeAsync(5_000);

    expect(mockAddPublishJob).not.toHaveBeenCalled();
  });
});
