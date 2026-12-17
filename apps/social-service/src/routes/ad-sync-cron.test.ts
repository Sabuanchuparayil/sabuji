import { beforeEach, describe, expect, it, vi } from "vitest";
import express from "express";
import request from "supertest";

const { mockPrisma, mockAddAdSyncJob, mockCreateCampaign, mockActivateCampaign } = vi.hoisted(() => ({
  mockPrisma: {
    adCampaign: { findMany: vi.fn(), findUnique: vi.fn(), update: vi.fn() },
    campaignLaunchAttempt: { findUnique: vi.fn(), create: vi.fn(), update: vi.fn() },
    trendReport: { findFirst: vi.fn() },
    publishJob: { findFirst: vi.fn(), update: vi.fn() },
  },
  mockAddAdSyncJob: vi.fn(),
  mockCreateCampaign: vi.fn(),
  mockActivateCampaign: vi.fn(),
}));

vi.mock("../lib/db", () => ({ prisma: mockPrisma }));
vi.mock("../lib/queue", () => ({
  addPublishJob: vi.fn(),
  addTrendJob: vi.fn(),
  addAdSyncJob: mockAddAdSyncJob,
  redisEnabled: false,
  redisReady: vi.fn(),
  publishQueue: null,
  insightsQueue: null,
  trendQueue: null,
  tokenRefreshQueue: null,
  adSyncQueue: null,
}));
vi.mock("../lib/mention-poller", () => ({ runMentionPoll: vi.fn() }));
vi.mock("../lib/encryption", () => ({
  decrypt: (value: string) => value,
  encrypt: (value: string) => value,
}));
vi.mock("../platforms", () => ({
  getAdapter: () => ({
    createCampaign: mockCreateCampaign,
    activateCampaign: mockActivateCampaign,
  }),
  supportsAdLaunch: () => true,
  adLevelFor: (platform: string) => (platform === "meta" ? "full" : "campaign"),
  ADS_PLATFORM_UNSUPPORTED: { error: "unsupported", code: "ADS_PLATFORM_UNSUPPORTED" },
}));

import { internalRoutes } from "./internal";

const app = express();
app.use(express.json());
app.use("/internal", internalRoutes);

describe("POST /internal/cron/enqueue-ad-sync", () => {
  beforeEach(() => {
    mockPrisma.adCampaign.findMany.mockReset();
    mockAddAdSyncJob.mockReset();
    mockAddAdSyncJob.mockResolvedValue(undefined);
  });

  it("enqueues a sync job for each live campaign", async () => {
    mockPrisma.adCampaign.findMany.mockResolvedValueOnce([{ id: "camp-1" }, { id: "camp-2" }]);
    const res = await request(app).post("/internal/cron/enqueue-ad-sync");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ ok: true, queued: 2 });
    expect(mockAddAdSyncJob).toHaveBeenCalledWith("camp-1");
    expect(mockAddAdSyncJob).toHaveBeenCalledWith("camp-2");
    expect(mockPrisma.adCampaign.findMany).toHaveBeenCalledWith({
      where: { status: { in: ["active", "paused"] }, platformCampaignId: { not: null } },
      select: { id: true },
      take: 500,
    });
  });
});

describe("POST /internal/ads/campaigns/:id/launch", () => {
  beforeEach(() => {
    mockCreateCampaign.mockReset();
    mockActivateCampaign.mockReset();
    mockPrisma.adCampaign.findUnique.mockReset();
    mockPrisma.adCampaign.update.mockReset();
    mockPrisma.campaignLaunchAttempt.findUnique.mockReset();
    mockPrisma.campaignLaunchAttempt.findUnique.mockResolvedValue(null);
    mockPrisma.campaignLaunchAttempt.create.mockReset();
    mockPrisma.campaignLaunchAttempt.update.mockReset();
    mockAddAdSyncJob.mockReset();
    mockAddAdSyncJob.mockResolvedValue(undefined);
  });

  it("launches Google Ads at campaign level and does not build an ad set pyramid", async () => {
    mockPrisma.adCampaign.findUnique.mockResolvedValueOnce({
      id: "camp-g",
      name: "Search",
      platform: "google_ads",
      status: "pending_review",
      objective: "SEARCH",
      budget: { daily: 20, currency: "USD" },
      targeting: {},
      platformCampaignId: null,
      connectionId: "conn-1",
      connection: {
        id: "conn-1",
        clientId: "c1",
        agencyId: "agency-1",
        platform: "google_ads",
        accountName: "Ads",
        accountHandle: "123",
        platformUserId: "123",
        accessToken: "token",
        refreshToken: null,
        tokenExpiresAt: null,
        metadata: { customerId: "1234567890" },
      },
    });
    mockPrisma.campaignLaunchAttempt.create.mockResolvedValueOnce({ id: "attempt-1" });
    mockCreateCampaign.mockResolvedValueOnce({
      platformCampaignId: "77",
      status: "PAUSED",
      platformData: { adLevel: "campaign" },
    });
    mockActivateCampaign.mockResolvedValueOnce({ platformCampaignId: "77", status: "ENABLED" });
    mockPrisma.adCampaign.update.mockResolvedValueOnce({ id: "camp-g" });
    mockPrisma.campaignLaunchAttempt.update.mockResolvedValueOnce({ id: "attempt-1" });

    const res = await request(app)
      .post("/internal/ads/campaigns/camp-g/launch")
      .set("x-idempotency-key", "campaign-launch:approval-1");

    expect(res.status).toBe(200);
    expect(res.body.adLevel).toBe("campaign");
    expect(res.body.platformCampaignId).toBe("77");
    expect(res.body.adSetsCreated).toBe(0);
    expect(mockCreateCampaign).toHaveBeenCalledTimes(1);
    expect(mockActivateCampaign).toHaveBeenCalledWith(expect.objectContaining({ accessToken: "token" }), "77");
    expect(mockAddAdSyncJob).toHaveBeenCalledWith("camp-g");
  });

  it("rejects a Google launch when no customer is selected", async () => {
    mockPrisma.adCampaign.findUnique.mockResolvedValueOnce({
      id: "camp-g",
      platform: "google_ads",
      status: "pending_review",
      platformCampaignId: null,
      connection: { metadata: {} },
    });
    const res = await request(app)
      .post("/internal/ads/campaigns/camp-g/launch")
      .set("x-idempotency-key", "campaign-launch:approval-2");
    expect(res.status).toBe(400);
    expect(res.body.code).toBe("MISSING_AD_ACCOUNT");
    expect(mockCreateCampaign).not.toHaveBeenCalled();
  });
});
