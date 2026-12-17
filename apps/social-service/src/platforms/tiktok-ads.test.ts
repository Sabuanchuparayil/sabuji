import { describe, expect, it, vi, beforeEach } from "vitest";
import type { ConnectionForAdapter } from "./types";
import { createTikTokAdsAdapter } from "./tiktok-ads";

const connection = {
  id: "c1",
  clientId: "client",
  agencyId: "agency",
  platform: "tiktok_ads",
  accountName: "TikTok",
  accountHandle: "adv",
  platformUserId: "adv",
  accessToken: "tt-token",
  metadata: { advertiserId: "adv-1" },
} satisfies ConnectionForAdapter;

describe("tiktok ads adapter", () => {
  beforeEach(() => {
    process.env.TIKTOK_ADS_APP_ID = "app";
    process.env.TIKTOK_ADS_SECRET = "secret";
  });

  it("exchanges an auth code without an access-token header", async () => {
    const fetchImpl = vi.fn(async (_url: string, init?: RequestInit) => {
      expect(init?.headers).toEqual({ "Content-Type": "application/json" });
      const body = JSON.parse(String(init?.body));
      expect(body.auth_code).toBe("auth-code");
      return Response.json({ code: 0, data: { access_token: "long-lived", advertiser_ids: ["adv-9", "adv-2"] } });
    });
    const adapter = createTikTokAdsAdapter(fetchImpl as unknown as typeof fetch);
    const tokens = await adapter.exchangeCode("auth-code", "https://example.com/callback");
    expect(tokens.accessToken).toBe("long-lived");
    expect(tokens.advertiserIds).toEqual(["adv-2", "adv-9"]);
    expect(tokens.platformUserId).toBe("adv-2");
  });

  it("creates a disabled daily-budget campaign", async () => {
    const fetchImpl = vi.fn(async (_url: string, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body));
      expect(body.advertiser_id).toBe("adv-1");
      expect(body.operation_status).toBe("DISABLE");
      expect(body.budget_mode).toBe("BUDGET_MODE_DAY");
      expect(body.budget).toBe(15);
      expect((init?.headers as Record<string, string>)["Access-Token"]).toBe("tt-token");
      return Response.json({ code: 0, data: { campaign_id: "cmp-9" } });
    });
    const adapter = createTikTokAdsAdapter(fetchImpl as unknown as typeof fetch);
    const created = await adapter.createCampaign!(connection, {
      name: "Launch",
      objective: "TRAFFIC",
      budget: { daily: 15, currency: "USD" },
      targeting: {},
    });
    expect(created.platformCampaignId).toBe("cmp-9");
    expect(created.platformData?.adLevel).toBe("campaign");
  });

  it("pauses by setting DISABLE", async () => {
    const fetchImpl = vi.fn(async (_url: string, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body));
      expect(body.operation_status).toBe("DISABLE");
      expect(body.campaign_ids).toEqual(["cmp-9"]);
      return Response.json({ code: 0, data: {} });
    });
    const adapter = createTikTokAdsAdapter(fetchImpl as unknown as typeof fetch);
    const paused = await adapter.pauseCampaign!(connection, "cmp-9");
    expect(paused.status).toBe("PAUSED");
  });
});
