import type {
  PlatformAdapter,
  OAuthTokens,
  ConnectionForAdapter,
  PublishPayload,
  PublishResult,
  PostInsights,
  AccountInsights,
  DateRange,
} from "./types";

const GBP_API_BASE = "https://mybusiness.googleapis.com/v4";
const OAUTH_BASE = "https://accounts.google.com/o/oauth2";

/**
 * Google Business Profile adapter.
 * Connection.platformUserId = GBP location/account ID
 * Connection.metadata = { accountId, locationId }
 */
export const gbpAdapter: PlatformAdapter = {
  platform: "google_business",

  isConfigured(): boolean {
    const clientId = process.env.GOOGLE_CLIENT_ID ?? "";
    const clientSecret = process.env.GOOGLE_CLIENT_SECRET ?? "";
    return !!(clientId && clientSecret);
  },

  getAuthUrl(state: string, scopes: string[], redirectUri: string): string {
    const clientId = process.env.GOOGLE_CLIENT_ID ?? "";
    const scope = scopes.length > 0
      ? scopes.join(" ")
      : "https://www.googleapis.com/auth/business.manage";
    return `${OAUTH_BASE}/auth?client_id=${clientId}&redirect_uri=${encodeURIComponent(redirectUri)}&response_type=code&scope=${encodeURIComponent(scope)}&state=${encodeURIComponent(state)}&access_type=offline&prompt=consent`;
  },

  async exchangeCode(code: string, redirectUri: string): Promise<OAuthTokens> {
    const clientId = process.env.GOOGLE_CLIENT_ID ?? "";
    const clientSecret = process.env.GOOGLE_CLIENT_SECRET ?? "";
    const res = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: "authorization_code",
      }),
    });
    if (!res.ok) throw new Error(`GBP token exchange failed: ${res.status}`);
    const data = (await res.json()) as { access_token: string; refresh_token?: string; expires_in?: number };
    return {
      accessToken: data.access_token,
      refreshToken: data.refresh_token ?? null,
      expiresIn: data.expires_in ?? 3600,
      tokenExpiresAt: new Date(Date.now() + (data.expires_in ?? 3600) * 1000),
    };
  },

  async refreshAccessToken(refreshToken: string): Promise<OAuthTokens> {
    const clientId = process.env.GOOGLE_CLIENT_ID ?? "";
    const clientSecret = process.env.GOOGLE_CLIENT_SECRET ?? "";
    const res = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        refresh_token: refreshToken,
        client_id: clientId,
        client_secret: clientSecret,
        grant_type: "refresh_token",
      }),
    });
    if (!res.ok) throw new Error(`GBP token refresh failed: ${res.status}`);
    const data = (await res.json()) as { access_token: string; expires_in?: number };
    return {
      accessToken: data.access_token,
      refreshToken,
      expiresIn: data.expires_in ?? 3600,
      tokenExpiresAt: new Date(Date.now() + (data.expires_in ?? 3600) * 1000),
    };
  },

  async revokeAccess(accessToken: string): Promise<void> {
    const res = await fetch("https://oauth2.googleapis.com/revoke", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ token: accessToken }),
    });
    if (!res.ok) {
      const t = await res.text().catch(() => "");
      console.warn("GBP/Google revokeAccess:", res.status, t.slice(0, 200));
    }
  },

  async publishPost(connection: ConnectionForAdapter, content: PublishPayload): Promise<PublishResult> {
    const meta = (connection.metadata ?? {}) as Record<string, unknown>;
    const accountId = meta.accountId as string;
    const locationId = meta.locationId as string;
    if (!accountId || !locationId) throw new Error("GBP: accountId and locationId required in connection metadata");

    const postPayload: Record<string, unknown> = {
      languageCode: "en",
      summary: content.caption,
      topicType: "STANDARD",
    };

    if (content.imageUrl) {
      postPayload.media = { sourceUrl: content.imageUrl, mediaFormat: "PHOTO" };
    }

    const url = `${GBP_API_BASE}/accounts/${accountId}/locations/${locationId}/localPosts`;
    const res = await fetch(url, {
      method: "POST",
      headers: { Authorization: `Bearer ${connection.accessToken}`, "Content-Type": "application/json" },
      body: JSON.stringify(postPayload),
    });

    if (!res.ok) {
      const err = await res.text();
      throw new Error(`GBP publish failed: ${res.status} ${err}`);
    }

    const data = (await res.json()) as { name?: string };
    const postId = data.name?.split("/").pop() ?? "unknown";

    return { platformPostId: postId, platformPostUrl: undefined };
  },

  async deletePost(connection: ConnectionForAdapter, platformPostId: string): Promise<void> {
    const meta = (connection.metadata ?? {}) as Record<string, unknown>;
    const accountId = meta.accountId as string;
    const locationId = meta.locationId as string;
    const url = `${GBP_API_BASE}/accounts/${accountId}/locations/${locationId}/localPosts/${platformPostId}`;
    const res = await fetch(url, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${connection.accessToken}` },
    });
    if (!res.ok) throw new Error(`GBP delete failed: ${res.status}`);
  },

  async getPostInsights(connection: ConnectionForAdapter, platformPostId: string): Promise<PostInsights> {
    const meta = (connection.metadata ?? {}) as Record<string, unknown>;
    const accountId = meta.accountId as string;
    const locationId = meta.locationId as string;
    const url = `${GBP_API_BASE}/accounts/${accountId}/locations/${locationId}/localPosts/${platformPostId}`;
    try {
      const res = await fetch(url, {
        headers: { Authorization: `Bearer ${connection.accessToken}` },
      });
      if (!res.ok) throw new Error(`Insights fetch failed`);
      const data = (await res.json()) as { searchesCount?: number; viewsCount?: number };
      return {
        platformPostId,
        impressions: (data as any).searchesCount ?? 0,
        reach: (data as any).viewsCount ?? 0,
        engagement: 0,
        fetchedAt: new Date(),
      };
    } catch {
      return { platformPostId, fetchedAt: new Date() };
    }
  },

  async getAccountInsights(connection: ConnectionForAdapter, dateRange: DateRange): Promise<AccountInsights> {
    const meta = (connection.metadata ?? {}) as Record<string, unknown>;
    const accountId = meta.accountId as string;
    const locationId = meta.locationId as string;
    const url = `${GBP_API_BASE}/accounts/${accountId}/locations/${locationId}:reportInsights`;

    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { Authorization: `Bearer ${connection.accessToken}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          basicRequest: {
            metricRequests: [
              { metric: "ALL" },
            ],
            timeRange: {
              startTime: dateRange.since.toISOString(),
              endTime: dateRange.until.toISOString(),
            },
          },
        }),
      });
      if (!res.ok) throw new Error(`Account insights failed: ${res.status}`);
      const data = (await res.json()) as any;
      const metrics = data.locationMetrics?.[0]?.metricValues ?? [];
      const findMetric = (name: string) => metrics.find((m: any) => m.metric === name)?.totalValue?.value ?? 0;

      return {
        platformUserId: locationId,
        impressions: findMetric("QUERIES_DIRECT") + findMetric("QUERIES_INDIRECT"),
        reach: findMetric("VIEWS_MAPS") + findMetric("VIEWS_SEARCH"),
        engagement: findMetric("ACTIONS_WEBSITE") + findMetric("ACTIONS_PHONE") + findMetric("ACTIONS_DRIVING_DIRECTIONS"),
        profileVisits: findMetric("VIEWS_MAPS") + findMetric("VIEWS_SEARCH"),
        websiteClicks: findMetric("ACTIONS_WEBSITE"),
        dateRange,
        fetchedAt: new Date(),
      };
    } catch {
      return { platformUserId: connection.platformUserId, dateRange, fetchedAt: new Date() };
    }
  },
};
