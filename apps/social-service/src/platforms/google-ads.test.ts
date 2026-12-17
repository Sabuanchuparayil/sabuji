import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import type { ConnectionForAdapter } from "./types";
import { buildGoogleSearchCampaign, createGoogleAdsAdapter, googleAdsHeaders, listGoogleAdsCustomers } from "./google-ads";

const connection = {
  id: "c1",
  clientId: "client",
  agencyId: "agency",
  platform: "google_ads",
  accountName: "Ads",
  accountHandle: "123",
  platformUserId: "123",
  accessToken: "ya29.test",
  metadata: { customerId: "123-456-7890" },
} satisfies ConnectionForAdapter;

describe("google ads adapter", () => {
  beforeEach(() => {
    process.env.GOOGLE_ADS_DEVELOPER_TOKEN = "dev-token";
    process.env.GOOGLE_ADS_LOGIN_CUSTOMER_ID = "999";
    process.env.GOOGLE_CLIENT_ID = "gid";
    process.env.GOOGLE_CLIENT_SECRET = "gsecret";
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("lists customers without the login-customer-id header", async () => {
    const fetchImpl = vi.fn(async (_url: string, init?: RequestInit) => {
      expect((init?.headers as Record<string, string>)["login-customer-id"]).toBeUndefined();
      expect((init?.headers as Record<string, string>)["developer-token"]).toBe("dev-token");
      return Response.json({ resourceNames: ["customers/1234567890"] });
    });
    const ids = await listGoogleAdsCustomers("ya29.test", fetchImpl as unknown as typeof fetch);
    expect(ids).toEqual(["1234567890"]);
  });

  it("sends the developer token and login customer id", () => {
    expect(googleAdsHeaders("token")).toMatchObject({
      Authorization: "Bearer token",
      "developer-token": "dev-token",
      "login-customer-id": "999",
    });
  });

  it("creates a paused Search campaign and a budget in micros", async () => {
    const fetchImpl = vi.fn(async (url: string, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body));
      if (String(url).includes("campaignBudgets")) {
        expect(body.operations[0].create.amountMicros).toBe("20000000");
        return Response.json({ results: [{ resourceName: "customers/1234567890/campaignBudgets/9" }] });
      }
      expect(body.operations[0].create.status).toBe("PAUSED");
      expect(body.operations[0].create.advertisingChannelType).toBe("SEARCH");
      expect(body.operations[0].create.campaignBudget).toBe("customers/1234567890/campaignBudgets/9");
      return Response.json({ results: [{ resourceName: "customers/1234567890/campaigns/77" }] });
    });
    const adapter = createGoogleAdsAdapter(fetchImpl as unknown as typeof fetch);
    const created = await adapter.createCampaign!(connection, {
      name: "Spring",
      objective: "SEARCH",
      budget: { daily: 20, currency: "USD" },
      targeting: {},
    });
    expect(created.platformCampaignId).toBe("77");
    expect(created.status).toBe("PAUSED");
    expect(String(fetchImpl.mock.calls[0][0])).toContain("/customers/1234567890/campaignBudgets:mutate");
  });

  it("updates the linked daily budget in micros", async () => {
    const fetchImpl = vi.fn(async (url: string, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body));
      if (String(url).includes("googleAds:search")) {
        expect(body.query).toContain("campaign.id = 77");
        return Response.json({
          results: [{ campaign: { campaignBudget: "customers/1234567890/campaignBudgets/9" } }],
        });
      }
      expect(body.operations[0].update.amountMicros).toBe("35000000");
      expect(body.operations[0].update.resourceName).toBe("customers/1234567890/campaignBudgets/9");
      return Response.json({ results: [{ resourceName: "customers/1234567890/campaignBudgets/9" }] });
    });
    const adapter = createGoogleAdsAdapter(fetchImpl as unknown as typeof fetch);
    await adapter.updateCampaign!(connection, "77", { budget: { daily: 35, currency: "USD" } });
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });

  it("normalises cost micros into spend", async () => {
    const fetchImpl = vi.fn(async () =>
      Response.json({
        results: [{ metrics: { impressions: "10", clicks: "2", costMicros: "1500000", conversions: "1" } }],
      }),
    );
    const adapter = createGoogleAdsAdapter(fetchImpl as unknown as typeof fetch);
    const insights = await adapter.getCampaignInsights!(connection, "77");
    expect(insights.spend).toBe(1.5);
    expect(insights.clicks).toBe(2);
  });
});

describe("buildGoogleSearchCampaign", () => {
  it("does not enable the content network", () => {
    const body = buildGoogleSearchCampaign("Name", "customers/1/campaignBudgets/2");
    expect(body.operations[0].create.networkSettings.targetContentNetwork).toBe(false);
  });
});
