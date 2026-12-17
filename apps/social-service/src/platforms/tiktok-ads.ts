import type {
  AdCampaignPayload,
  CampaignInsights,
  ConnectionForAdapter,
  OAuthTokens,
  PlatformAdapter,
  PlatformCampaign,
} from "./types";
import { notImplemented } from "./types";

const TIKTOK_ADS_API = "https://business-api.tiktok.com/open_api/v1.3";

export const tiktokAdvertiserId = (connection: ConnectionForAdapter): string => {
  const raw = connection.metadata?.advertiserId;
  if (typeof raw !== "string" || !raw.trim()) {
    throw new Error("TikTok advertiser ID is not set on this connection");
  }
  return raw.trim();
};

const appCredentials = () => {
  const appId = process.env.TIKTOK_ADS_APP_ID?.trim();
  const secret = process.env.TIKTOK_ADS_SECRET?.trim();
  if (!appId || !secret) throw new Error("TIKTOK_ADS_APP_ID and TIKTOK_ADS_SECRET must be set");
  return { appId, secret };
};

type FetchLike = typeof fetch;

const tiktokPost = async <T>(fetchImpl: FetchLike, path: string, accessToken: string, body: unknown): Promise<T> => {
  const res = await fetchImpl(`${TIKTOK_ADS_API}${path}`, {
    method: "POST",
    headers: { "Access-Token": accessToken, "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(30_000),
  });
  const json = (await res.json().catch(() => ({}))) as { code?: number; message?: string; data?: T };
  if (!res.ok || (typeof json.code === "number" && json.code !== 0)) {
    throw new Error(json.message ?? `TikTok Ads request failed (${res.status})`);
  }
  return (json.data ?? {}) as T;
};

const dailyBudget = (budget: AdCampaignPayload["budget"]): number => {
  if (typeof budget.daily === "number" && budget.daily > 0) return budget.daily;
  if (typeof budget.lifetime === "number" && budget.lifetime > 0) return Math.max(budget.lifetime / 30, 1);
  throw new Error("A daily or lifetime budget is required");
};

const setStatus = async (
  fetchImpl: FetchLike,
  connection: ConnectionForAdapter,
  campaignId: string,
  operationStatus: "ENABLE" | "DISABLE",
): Promise<PlatformCampaign> => {
  await tiktokPost(fetchImpl, "/campaign/status/update/", connection.accessToken, {
    advertiser_id: tiktokAdvertiserId(connection),
    campaign_ids: [campaignId],
    operation_status: operationStatus,
  });
  return { platformCampaignId: campaignId, status: operationStatus === "ENABLE" ? "ACTIVE" : "PAUSED" };
};

export const createTikTokAdsAdapter = (fetchImpl: FetchLike = fetch): PlatformAdapter => ({
  platform: "tiktok_ads",
  adLevel: "campaign",

  isConfigured(): boolean {
    return Boolean(process.env.TIKTOK_ADS_APP_ID?.trim() && process.env.TIKTOK_ADS_SECRET?.trim());
  },

  getAuthUrl(state: string, _scopes: string[], redirectUri: string): string {
    const { appId } = appCredentials();
    const params = new URLSearchParams({ app_id: appId, state, redirect_uri: redirectUri });
    return `https://business-api.tiktok.com/portal/auth?${params}`;
  },

  async exchangeCode(code: string, _redirectUri: string): Promise<OAuthTokens> {
    const { appId, secret } = appCredentials();
    const res = await fetchImpl(`${TIKTOK_ADS_API}/oauth2/access_token/`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ app_id: appId, secret, auth_code: code }),
      signal: AbortSignal.timeout(30_000),
    });
    const json = (await res.json().catch(() => ({}))) as {
      code?: number;
      message?: string;
      data?: { access_token?: string; advertiser_ids?: string[] };
    };
    const data = json.data ?? {};
    if (!res.ok || (typeof json.code === "number" && json.code !== 0) || !data.access_token) {
      throw new Error(json.message ?? "TikTok Ads token exchange failed");
    }
    const advertiserIds = (data.advertiser_ids ?? []).map((id) => id.trim()).filter(Boolean).sort();
    return {
      accessToken: data.access_token,
      platformUserId: advertiserIds[0],
      advertiserIds,
    };
  },

  refreshAccessToken(): Promise<OAuthTokens> {
    return Promise.reject(new Error("TikTok Ads access tokens are long-lived; reconnect the advertiser"));
  },

  async publishPost() {
    notImplemented("tiktok_ads", "publishPost");
  },
  async deletePost() {
    notImplemented("tiktok_ads", "deletePost");
  },
  async getPostInsights() {
    notImplemented("tiktok_ads", "getPostInsights");
  },
  async getAccountInsights() {
    notImplemented("tiktok_ads", "getAccountInsights");
  },

  async createCampaign(connection, campaign): Promise<PlatformCampaign> {
    const data = await tiktokPost<{ campaign_id?: string }>(fetchImpl, "/campaign/create/", connection.accessToken, {
      advertiser_id: tiktokAdvertiserId(connection),
      campaign_name: campaign.name,
      objective_type: campaign.objective,
      budget_mode: "BUDGET_MODE_DAY",
      budget: dailyBudget(campaign.budget),
      operation_status: "DISABLE",
    });
    if (!data.campaign_id) throw new Error("TikTok Ads did not return a campaign id");
    return {
      platformCampaignId: data.campaign_id,
      status: "PAUSED",
      platformData: { adLevel: "campaign", note: "Ad groups and ads are managed in TikTok Ads Manager." },
    };
  },

  async updateCampaign(connection, campaignId, updates): Promise<PlatformCampaign> {
    const body: Record<string, unknown> = {
      advertiser_id: tiktokAdvertiserId(connection),
      campaign_id: campaignId,
    };
    if (updates.name) body.campaign_name = updates.name;
    if (updates.budget) body.budget = dailyBudget({ ...updates.budget, currency: updates.budget.currency ?? "USD" });
    await tiktokPost(fetchImpl, "/campaign/update/", connection.accessToken, body);
    return { platformCampaignId: campaignId, status: "PAUSED" };
  },

  activateCampaign: (connection, campaignId) => setStatus(fetchImpl, connection, campaignId, "ENABLE"),
  pauseCampaign: (connection, campaignId) => setStatus(fetchImpl, connection, campaignId, "DISABLE"),

  async getCampaignInsights(connection, campaignId): Promise<CampaignInsights> {
    const end = new Date();
    const start = new Date(end.getTime() - 29 * 24 * 60 * 60 * 1000);
    const day = (value: Date) => value.toISOString().slice(0, 10);
    const params = new URLSearchParams({
      advertiser_id: tiktokAdvertiserId(connection),
      report_type: "BASIC",
      data_level: "AUCTION_CAMPAIGN",
      dimensions: JSON.stringify(["campaign_id"]),
      metrics: JSON.stringify(["impressions", "reach", "clicks", "spend", "conversion"]),
      start_date: day(start),
      end_date: day(end),
      filtering: JSON.stringify([
        { field_name: "campaign_ids", filter_type: "IN", filter_value: JSON.stringify([campaignId]) },
      ]),
    });
    const res = await fetchImpl(`${TIKTOK_ADS_API}/report/integrated/get/?${params.toString()}`, {
      headers: { "Access-Token": connection.accessToken },
      signal: AbortSignal.timeout(30_000),
    });
    const json = (await res.json().catch(() => ({}))) as {
      code?: number;
      message?: string;
      data?: { list?: Array<{ metrics?: Record<string, string> }> };
    };
    if (!res.ok || (typeof json.code === "number" && json.code !== 0)) {
      throw new Error(json.message ?? `TikTok Ads insights failed (${res.status})`);
    }
    const data = json.data ?? {};
    const metrics = data.list?.[0]?.metrics ?? {};
    return {
      platformCampaignId: campaignId,
      impressions: Number(metrics.impressions ?? 0),
      reach: Number(metrics.reach ?? 0),
      clicks: Number(metrics.clicks ?? 0),
      spend: Number(metrics.spend ?? 0),
      conversions: Number(metrics.conversion ?? 0),
      fetchedAt: new Date(),
    };
  },

  async syncAdCampaignSnapshot(connection, platformCampaignId) {
    const insights = await this.getCampaignInsights!(connection, platformCampaignId);
    return {
      insightsImpressions: insights.impressions,
      insightsReach: insights.reach,
      insightsSpend: insights.spend,
      insightsClicks: insights.clicks,
      insightsConversions: insights.conversions ?? 0,
      lastSyncedAt: insights.fetchedAt.toISOString(),
    };
  },
});

export const tiktokAdsAdapter = createTikTokAdsAdapter();
