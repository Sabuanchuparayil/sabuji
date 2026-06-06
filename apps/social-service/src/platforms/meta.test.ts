import { describe, it, expect, vi, beforeEach } from "vitest";
import { metaAdapter } from "./meta";
import type { ConnectionForAdapter } from "./types";

function okJson(data: unknown) {
  return {
    ok: true,
    status: 200,
    json: () => Promise.resolve(data),
    text: () => Promise.resolve(JSON.stringify(data)),
  };
}

function errResponse(status: number, body = "Error") {
  return {
    ok: false,
    status,
    json: () => Promise.resolve({ error: body }),
    text: () => Promise.resolve(body),
  };
}

function makeConnection(overrides: Partial<ConnectionForAdapter> = {}): ConnectionForAdapter {
  return {
    id: "conn-1",
    clientId: "client-1",
    agencyId: "agency-1",
    platform: "meta",
    accountName: "Meta Account",
    accountHandle: "@meta-account",
    platformUserId: "page-123",
    accessToken: "meta-token-abc",
    refreshToken: null,
    metadata: { pageId: "page-123", instagramBusinessAccountId: "ig-123", adAccountId: "1234567890" },
    ...overrides,
  };
}

describe("Meta Adapter", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("has correct platform name", () => {
    expect(metaAdapter.platform).toBe("meta");
  });

  it("returns Facebook OAuth URL with correct params", () => {
    const url = metaAdapter.getAuthUrl("state-123", [], "http://localhost/callback");
    expect(url).toContain("https://www.facebook.com/");
    expect(url).toContain("dialog/oauth");
    expect(url).toContain("client_id=test-app-id");
    expect(url).toContain("state=state-123");
  });

  it("exchanges code for access token", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(okJson({ access_token: "new-token", expires_in: 5184000 }) as any);
    const tokens = await metaAdapter.exchangeCode("auth-code", "http://localhost/callback");
    expect(tokens.accessToken).toBe("new-token");
    expect(tokens.expiresIn).toBe(5184000);
  });

  it("throws on failed code exchange", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(errResponse(400, "Bad Request") as any);
    await expect(metaAdapter.exchangeCode("bad", "http://x")).rejects.toThrow("Meta token exchange failed");
  });

  it("refreshes using fb_exchange_token", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(okJson({ access_token: "refreshed", expires_in: 5184000 }) as any);
    const tokens = await metaAdapter.refreshAccessToken("old-token");
    expect(tokens.accessToken).toBe("refreshed");
    expect(tokens.refreshToken).toBe("refreshed");
  });

  it("throws on failed refresh", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(errResponse(401, "Unauthorized") as any);
    await expect(metaAdapter.refreshAccessToken("bad")).rejects.toThrow("Meta token refresh failed");
  });

  it("publishes Facebook feed post", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(okJson({ id: "page-123_post-456" }) as any);
    const conn = makeConnection();
    const result = await metaAdapter.publishPost(conn, {
      contentItemId: "content-1",
      platform: "facebook",
      caption: "Hello Facebook!",
    });
    expect(result.platformPostId).toBe("page-123_post-456");
    expect(result.platformPostUrl).toContain("facebook.com");
  });

  it("publishes Instagram media post", async () => {
    const spy = vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(okJson({ id: "container-1" }) as any)
      .mockResolvedValueOnce(okJson({ id: "ig-post-1" }) as any)
      .mockResolvedValueOnce(okJson({ permalink: "https://www.instagram.com/p/abc/" }) as any);
    const conn = makeConnection({ platform: "instagram" });
    const result = await metaAdapter.publishPost(conn, {
      contentItemId: "content-2",
      platform: "instagram",
      caption: "IG!",
      imageUrl: "https://img.com/1.jpg",
    });
    expect(result.platformPostId).toBe("ig-post-1");
    expect(result.platformPostUrl).toContain("instagram.com");
    expect(spy).toHaveBeenCalledTimes(3);
  });

  it("throws when Instagram has no image/video", async () => {
    const conn = makeConnection({ platform: "instagram" });
    await expect(metaAdapter.publishPost(conn, {
      contentItemId: "content-3",
      platform: "instagram",
      caption: "No media",
    })).rejects.toThrow("requires image or video");
  });

  it("throws on Facebook API error", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(errResponse(403, "Denied") as any);
    const conn = makeConnection();
    await expect(metaAdapter.publishPost(conn, {
      contentItemId: "content-4",
      platform: "facebook",
      caption: "Test",
    })).rejects.toThrow("Meta feed post failed");
  });

  it("deletes post via Graph API", async () => {
    const spy = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce({ ok: true, status: 200 } as any);
    const conn = makeConnection();
    await metaAdapter.deletePost(conn, "post-123");
    expect(spy).toHaveBeenCalledWith(expect.stringContaining("post-123"), expect.objectContaining({ method: "DELETE" }));
  });

  it("ignores 404 on delete", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce({ ok: false, status: 404 } as any);
    const conn = makeConnection();
    await expect(metaAdapter.deletePost(conn, "gone")).resolves.toBeUndefined();
  });

  it("throws on non-404 delete error", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(errResponse(500, "Server error") as any);
    const conn = makeConnection();
    await expect(metaAdapter.deletePost(conn, "x")).rejects.toThrow("Meta delete post failed");
  });

  it("fetches post metrics", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(okJson({
      data: [
        { name: "impressions", values: [{ value: "1000" }] },
        { name: "reach", values: [{ value: "800" }] },
        { name: "engagement", values: [{ value: "150" }] },
        { name: "saved", values: [{ value: "25" }] },
      ],
    }) as any);
    const conn = makeConnection();
    const insights = await metaAdapter.getPostInsights(conn, "post-123");
    expect(insights.impressions).toBe(1000);
    expect(insights.reach).toBe(800);
    expect(insights.engagement).toBe(150);
    expect(insights.saves).toBe(25);
  });

  it("throws on post insights API error", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(errResponse(403, "No access") as any);
    const conn = makeConnection();
    await expect(metaAdapter.getPostInsights(conn, "x")).rejects.toThrow("Meta post insights failed");
  });

  it("fetches page account insights", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(okJson({
      data: [
        { name: "page_impressions", values: [{ value: "5000" }] },
        { name: "page_engaged_users", values: [{ value: "300" }] },
      ],
    }) as any);
    const conn = makeConnection();
    const dr = { since: new Date("2024-01-01"), until: new Date("2024-01-31") };
    const insights = await metaAdapter.getAccountInsights(conn, dr);
    expect(insights.impressions).toBe(5000);
  });

  it("fetches Instagram account insights with engagement", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(okJson({
      data: [
        { name: "impressions", values: [{ value: "3000" }] },
        { name: "reach", values: [{ value: "2500" }] },
        { name: "engagement", values: [{ value: "200" }] },
      ],
    }) as any);
    const conn = makeConnection({ platform: "instagram" });
    const dr = { since: new Date("2024-01-01"), until: new Date("2024-01-31") };
    const insights = await metaAdapter.getAccountInsights(conn, dr);
    expect(insights.impressions).toBe(3000);
    expect(insights.reach).toBe(2500);
    expect(insights.engagement).toBe(200);
  });

  it("fetches trend data from page insights", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(okJson({
      data: [
        { name: "page_impressions", values: [{ value: 100, end_time: "2024-01-01T00:00:00" }] },
        { name: "page_fans", values: [{ value: 5000, end_time: "2024-01-01T00:00:00" }] },
      ],
    }) as any);
    const conn = makeConnection();
    const result = await metaAdapter.getTrends!(conn, { region: "UAE" });
    expect(result.raw).toBeDefined();
    expect((result.raw as any).trends.page_impressions).toHaveLength(1);
  });

  it("throws on getTrends API error", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(errResponse(401, "Unauthorized") as any);
    const conn = makeConnection();
    await expect(metaAdapter.getTrends!(conn, { region: "UAE" })).rejects.toThrow("Meta trends fetch failed");
  });

  it("creates campaign via Marketing API", async () => {
    const spy = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(okJson({ id: "campaign-123" }) as any);
    const conn = makeConnection();
    const result = await metaAdapter.createCampaign!(conn, {
      name: "Test Campaign",
      objective: "engagement",
      budget: { daily: 50, currency: "USD" },
      targeting: { countries: ["US"] },
    });
    expect(result.platformCampaignId).toBe("campaign-123");
    expect(result.status).toBe("PAUSED");
    const body = JSON.parse(spy.mock.calls[0][1]!.body as string);
    expect(body.name).toBe("Test Campaign");
    expect(body.daily_budget).toBe(5000);
  });

  it("throws createCampaign when adAccountId missing", async () => {
    const conn = makeConnection({ metadata: {} });
    await expect(metaAdapter.createCampaign!(conn, {
      name: "T",
      objective: "x",
      budget: { daily: 10, currency: "USD" },
      targeting: { countries: ["US"] },
    })).rejects.toThrow("adAccountId required");
  });

  it("throws on createCampaign API error", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(errResponse(400, "Invalid params") as any);
    const conn = makeConnection();
    await expect(metaAdapter.createCampaign!(conn, {
      name: "T",
      objective: "x",
      budget: { daily: 10, currency: "USD" },
      targeting: { countries: ["US"] },
    })).rejects.toThrow("Meta campaign creation failed");
  });

  it("updates campaign fields", async () => {
    const spy = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(okJson({ success: true }) as any);
    const conn = makeConnection();
    const result = await metaAdapter.updateCampaign!(conn, "camp-1", { name: "Updated" });
    expect(result.platformCampaignId).toBe("camp-1");
    const body = JSON.parse(spy.mock.calls[0][1]!.body as string);
    expect(body.name).toBe("Updated");
  });

  it("throws on updateCampaign API error", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(errResponse(403, "Forbidden") as any);
    const conn = makeConnection();
    await expect(metaAdapter.updateCampaign!(conn, "camp-1", { name: "X" })).rejects.toThrow("Meta campaign update failed");
  });

  it("fetches campaign metrics", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(okJson({
      data: [{ impressions: "10000", reach: "8000", spend: "100.50", clicks: "500", conversions: "25" }],
    }) as any);
    const conn = makeConnection();
    const insights = await metaAdapter.getCampaignInsights!(conn, "camp-1");
    expect(insights.impressions).toBe(10000);
    expect(insights.reach).toBe(8000);
    expect(insights.spend).toBe(100.5);
    expect(insights.clicks).toBe(500);
    expect(insights.conversions).toBe(25);
  });

  it("returns zeroed metrics on getCampaignInsights API error", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(errResponse(500) as any);
    const conn = makeConnection();
    const insights = await metaAdapter.getCampaignInsights!(conn, "camp-1");
    expect(insights.impressions).toBe(0);
    expect(insights.spend).toBe(0);
  });
});
