import type {
  AdCampaignPayload,
  CampaignInsights,
  ConnectionForAdapter,
  OAuthTokens,
  PlatformAdapter,
  PlatformCampaign,
} from "./types";
import { notImplemented } from "./types";

export const GOOGLE_ADS_API_VERSION = process.env.GOOGLE_ADS_API_VERSION?.trim() || "v22";
const GOOGLE_ADS_HOST = "https://googleads.googleapis.com";

const micros = (amount: number): string => String(Math.round(amount * 1_000_000));

export const googleAdsCustomerId = (connection: ConnectionForAdapter): string => {
  const raw = connection.metadata?.customerId;
  if (typeof raw !== "string" || !raw.trim()) {
    throw new Error("Google Ads customer ID is not set on this connection");
  }
  return raw.replace(/-/g, "").trim();
};

export const googleAdsHeaders = (
  accessToken: string,
  options?: { includeLoginCustomer?: boolean },
): Record<string, string> => {
  const developerToken = process.env.GOOGLE_ADS_DEVELOPER_TOKEN?.trim();
  if (!developerToken) throw new Error("GOOGLE_ADS_DEVELOPER_TOKEN is not set");
  const headers: Record<string, string> = {
    Authorization: `Bearer ${accessToken}`,
    "developer-token": developerToken,
    "Content-Type": "application/json",
  };
  if (options?.includeLoginCustomer !== false) {
    const login = process.env.GOOGLE_ADS_LOGIN_CUSTOMER_ID?.replace(/-/g, "").trim();
    if (login) headers["login-customer-id"] = login;
  }
  return headers;
};

const dailyBudget = (budget: AdCampaignPayload["budget"]): number => {
  if (typeof budget.daily === "number" && budget.daily > 0) return budget.daily;
  if (typeof budget.lifetime === "number" && budget.lifetime > 0) return budget.lifetime / 30;
  throw new Error("A daily or lifetime budget is required");
};

type FetchLike = typeof fetch;

const mutate = async (
  fetchImpl: FetchLike,
  accessToken: string,
  customerId: string,
  resource: string,
  body: unknown,
): Promise<string> => {
  const res = await fetchImpl(
    `${GOOGLE_ADS_HOST}/${GOOGLE_ADS_API_VERSION}/customers/${customerId}/${resource}:mutate`,
    {
      method: "POST",
      headers: googleAdsHeaders(accessToken),
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(30_000),
    },
  );
  const json = (await res.json().catch(() => ({}))) as {
    results?: Array<{ resourceName?: string }>;
    error?: { message?: string };
  };
  if (!res.ok) {
    throw new Error(json.error?.message ?? `Google Ads ${resource} failed (${res.status})`);
  }
  const name = json.results?.[0]?.resourceName;
  if (!name) throw new Error(`Google Ads ${resource} returned no resource`);
  return name;
};

const campaignIdFromResource = (resourceName: string): string => {
  const id = resourceName.split("/").pop();
  if (!id) throw new Error("Google Ads campaign id missing");
  return id;
};

export const buildGoogleSearchCampaign = (name: string, budgetResource: string) => ({
  operations: [
    {
      create: {
        name,
        status: "PAUSED",
        advertisingChannelType: "SEARCH",
        campaignBudget: budgetResource,
        manualCpc: {},
        networkSettings: {
          targetGoogleSearch: true,
          targetSearchNetwork: true,
          targetContentNetwork: false,
        },
        containsEuPoliticalAdvertising: "DOES_NOT_CONTAIN_EU_POLITICAL_ADVERTISING",
      },
    },
  ],
});

const setStatus = async (
  fetchImpl: FetchLike,
  connection: ConnectionForAdapter,
  campaignId: string,
  status: "ENABLED" | "PAUSED",
): Promise<PlatformCampaign> => {
  const customerId = googleAdsCustomerId(connection);
  const resourceName = `customers/${customerId}/campaigns/${campaignId}`;
  await mutate(fetchImpl, connection.accessToken, customerId, "campaigns", {
    operations: [{ update: { resourceName, status }, updateMask: "status" }],
  });
  return { platformCampaignId: campaignId, status };
};

export const createGoogleAdsAdapter = (fetchImpl: FetchLike = fetch): PlatformAdapter => ({
  platform: "google_ads",
  adLevel: "campaign",

  isConfigured(): boolean {
    return Boolean(
      process.env.GOOGLE_CLIENT_ID?.trim() &&
        process.env.GOOGLE_CLIENT_SECRET?.trim() &&
        process.env.GOOGLE_ADS_DEVELOPER_TOKEN?.trim(),
    );
  },

  getAuthUrl(state: string, _scopes: string[], redirectUri: string): string {
    const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
    if (!clientId) throw new Error("GOOGLE_CLIENT_ID is not set");
    const params = new URLSearchParams({
      client_id: clientId,
      redirect_uri: redirectUri,
      response_type: "code",
      scope: "https://www.googleapis.com/auth/adwords openid email",
      access_type: "offline",
      prompt: "consent",
      state,
    });
    return `https://accounts.google.com/o/oauth2/v2/auth?${params}`;
  },

  async exchangeCode(code: string, redirectUri: string): Promise<OAuthTokens> {
    const res = await fetchImpl("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: process.env.GOOGLE_CLIENT_ID ?? "",
        client_secret: process.env.GOOGLE_CLIENT_SECRET ?? "",
        redirect_uri: redirectUri,
        grant_type: "authorization_code",
      }),
    });
    const json = (await res.json()) as { access_token?: string; refresh_token?: string; expires_in?: number };
    if (!res.ok || !json.access_token) throw new Error("Google token exchange failed");
    return {
      accessToken: json.access_token,
      refreshToken: json.refresh_token ?? null,
      expiresIn: json.expires_in,
      tokenExpiresAt: json.expires_in ? new Date(Date.now() + json.expires_in * 1000) : undefined,
    };
  },

  async refreshAccessToken(refreshToken: string): Promise<OAuthTokens> {
    const res = await fetchImpl("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: process.env.GOOGLE_CLIENT_ID ?? "",
        client_secret: process.env.GOOGLE_CLIENT_SECRET ?? "",
        refresh_token: refreshToken,
        grant_type: "refresh_token",
      }),
    });
    const json = (await res.json()) as { access_token?: string; expires_in?: number };
    if (!res.ok || !json.access_token) throw new Error("Google token refresh failed");
    return {
      accessToken: json.access_token,
      expiresIn: json.expires_in,
      tokenExpiresAt: json.expires_in ? new Date(Date.now() + json.expires_in * 1000) : undefined,
    };
  },

  async publishPost() {
    notImplemented("google_ads", "publishPost");
  },
  async deletePost() {
    notImplemented("google_ads", "deletePost");
  },
  async getPostInsights() {
    notImplemented("google_ads", "getPostInsights");
  },
  async getAccountInsights() {
    notImplemented("google_ads", "getAccountInsights");
  },

  async createCampaign(connection, campaign): Promise<PlatformCampaign> {
    const customerId = googleAdsCustomerId(connection);
    const amount = dailyBudget(campaign.budget);
    const budgetResource = await mutate(fetchImpl, connection.accessToken, customerId, "campaignBudgets", {
      operations: [
        {
          create: {
            name: `${campaign.name} budget`,
            amountMicros: micros(amount),
            deliveryMethod: "STANDARD",
            explicitlyShared: false,
          },
        },
      ],
    });
    const resource = await mutate(
      fetchImpl,
      connection.accessToken,
      customerId,
      "campaigns",
      buildGoogleSearchCampaign(campaign.name, budgetResource),
    );
    return {
      platformCampaignId: campaignIdFromResource(resource),
      status: "PAUSED",
      platformData: {
        resourceName: resource,
        budgetResource,
        channel: "SEARCH",
        adLevel: "campaign",
        note: "Ad groups and ads are managed in Google Ads.",
      },
    };
  },

  async updateCampaign(connection, campaignId, updates): Promise<PlatformCampaign> {
    const customerId = googleAdsCustomerId(connection);
    if (!/^\d+$/.test(campaignId)) throw new Error("Invalid Google Ads campaign id");
    if (updates.name) {
      await mutate(fetchImpl, connection.accessToken, customerId, "campaigns", {
        operations: [
          {
            update: { resourceName: `customers/${customerId}/campaigns/${campaignId}`, name: updates.name },
            updateMask: "name",
          },
        ],
      });
    }
    if (updates.budget && (updates.budget.daily !== undefined || updates.budget.lifetime !== undefined)) {
      const amount = dailyBudget({
        currency: updates.budget.currency ?? "USD",
        daily: updates.budget.daily,
        lifetime: updates.budget.lifetime,
      });
      const search = await fetchImpl(
        `${GOOGLE_ADS_HOST}/${GOOGLE_ADS_API_VERSION}/customers/${customerId}/googleAds:search`,
        {
          method: "POST",
          headers: googleAdsHeaders(connection.accessToken),
          body: JSON.stringify({
            query: `SELECT campaign.campaign_budget FROM campaign WHERE campaign.id = ${campaignId}`,
          }),
          signal: AbortSignal.timeout(30_000),
        },
      );
      const found = (await search.json().catch(() => ({}))) as {
        results?: Array<{ campaign?: { campaignBudget?: string } }>;
        error?: { message?: string };
      };
      if (!search.ok) throw new Error(found.error?.message ?? `Google Ads budget lookup failed (${search.status})`);
      const budgetResource = found.results?.[0]?.campaign?.campaignBudget;
      if (!budgetResource) throw new Error("Google Ads campaign budget was not found");
      await mutate(fetchImpl, connection.accessToken, customerId, "campaignBudgets", {
        operations: [
          {
            update: { resourceName: budgetResource, amountMicros: micros(amount) },
            updateMask: "amount_micros",
          },
        ],
      });
    }
    return { platformCampaignId: campaignId, status: "PAUSED" };
  },

  activateCampaign: (connection, campaignId) => setStatus(fetchImpl, connection, campaignId, "ENABLED"),
  pauseCampaign: (connection, campaignId) => setStatus(fetchImpl, connection, campaignId, "PAUSED"),

  async getCampaignInsights(connection, campaignId): Promise<CampaignInsights> {
    const customerId = googleAdsCustomerId(connection);
    const res = await fetchImpl(`${GOOGLE_ADS_HOST}/${GOOGLE_ADS_API_VERSION}/customers/${customerId}/googleAds:search`, {
      method: "POST",
      headers: googleAdsHeaders(connection.accessToken),
      body: JSON.stringify({
        query: `SELECT metrics.impressions, metrics.clicks, metrics.cost_micros, metrics.conversions FROM campaign WHERE campaign.id = ${campaignId} AND segments.date DURING LAST_30_DAYS`,
      }),
      signal: AbortSignal.timeout(30_000),
    });
    const json = (await res.json().catch(() => ({}))) as {
      results?: Array<{ metrics?: { impressions?: string; clicks?: string; costMicros?: string; conversions?: string } }>;
      error?: { message?: string };
    };
    if (!res.ok) throw new Error(json.error?.message ?? `Google Ads insights failed (${res.status})`);
    const totals = (json.results ?? []).reduce(
      (sum, row) => ({
        impressions: sum.impressions + Number(row.metrics?.impressions ?? 0),
        clicks: sum.clicks + Number(row.metrics?.clicks ?? 0),
        costMicros: sum.costMicros + Number(row.metrics?.costMicros ?? 0),
        conversions: sum.conversions + Number(row.metrics?.conversions ?? 0),
      }),
      { impressions: 0, clicks: 0, costMicros: 0, conversions: 0 },
    );
    return {
      platformCampaignId: campaignId,
      impressions: totals.impressions,
      reach: totals.impressions,
      clicks: totals.clicks,
      spend: totals.costMicros / 1_000_000,
      conversions: totals.conversions,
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

export const googleAdsAdapter = createGoogleAdsAdapter();

/** Customers the connected user can advertise on. */
export type GoogleAdsCustomer = { id: string; name: string; manager: boolean };

export const listGoogleAdsCustomers = async (accessToken: string, fetchImpl: FetchLike = fetch): Promise<string[]> => {
  const res = await fetchImpl(`${GOOGLE_ADS_HOST}/${GOOGLE_ADS_API_VERSION}/customers:listAccessibleCustomers`, {
    headers: googleAdsHeaders(accessToken, { includeLoginCustomer: false }),
    signal: AbortSignal.timeout(20_000),
  });
  const json = (await res.json().catch(() => ({}))) as { resourceNames?: string[]; error?: { message?: string } };
  if (!res.ok) throw new Error(json.error?.message ?? "Could not list Google Ads customers");
  return (json.resourceNames ?? []).map((name) => name.split("/").pop() ?? "").filter(Boolean);
};

/** Manager accounts cannot own campaigns. Probe without login-customer-id; this method rejects that header. */
export const describeGoogleAdsCustomer = async (
  accessToken: string,
  customerId: string,
  fetchImpl: FetchLike = fetch,
): Promise<GoogleAdsCustomer> => {
  const res = await fetchImpl(`${GOOGLE_ADS_HOST}/${GOOGLE_ADS_API_VERSION}/customers/${customerId}/googleAds:search`, {
    method: "POST",
    headers: googleAdsHeaders(accessToken, { includeLoginCustomer: false }),
    body: JSON.stringify({
      query: "SELECT customer.id, customer.descriptive_name, customer.manager FROM customer LIMIT 1",
    }),
    signal: AbortSignal.timeout(20_000),
  });
  const json = (await res.json().catch(() => ({}))) as {
    results?: Array<{ customer?: { descriptiveName?: string; manager?: boolean } }>;
    error?: { message?: string };
  };
  if (!res.ok) throw new Error(json.error?.message ?? "Could not read the Google Ads customer");
  const customer = json.results?.[0]?.customer;
  return {
    id: customerId,
    name: customer?.descriptiveName?.trim() || customerId,
    manager: customer?.manager === true,
  };
};
