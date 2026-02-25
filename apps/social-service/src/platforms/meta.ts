import type {
  PlatformAdapter,
  OAuthTokens,
  ConnectionForAdapter,
  PublishPayload,
  PublishResult,
  PostInsights,
  AccountInsights,
  DateRange,
  TrendParams,
  TrendData,
  AdCampaignPayload,
  PlatformCampaign,
  CampaignInsights,
} from "./types";
import { notImplemented } from "./types";

const META_APP_ID = process.env.META_APP_ID ?? "";
const META_APP_SECRET = process.env.META_APP_SECRET ?? "";
const META_GRAPH = "https://graph.facebook.com";
const META_GRAPH_VER = "v21.0";

function getMetaConfig() {
  if (!META_APP_ID || !META_APP_SECRET) {
    throw new Error("META_APP_ID and META_APP_SECRET must be set for Meta adapter");
  }
  return { appId: META_APP_ID, appSecret: META_APP_SECRET };
}

export const metaAdapter: PlatformAdapter = {
  platform: "meta",

  getAuthUrl(state: string, scopes: string[], redirectUri: string): string {
    getMetaConfig();
    const scope = scopes.length > 0 ? scopes.join(",") : "pages_show_list,pages_read_engagement,instagram_basic,instagram_content_publish";
    return `${META_GRAPH}/${META_GRAPH_VER}/dialog/oauth?client_id=${META_APP_ID}&redirect_uri=${encodeURIComponent(redirectUri)}&state=${encodeURIComponent(state)}&scope=${encodeURIComponent(scope)}`;
  },

  async exchangeCode(code: string, redirectUri: string, _state?: string): Promise<OAuthTokens> {
    const { appId, appSecret } = getMetaConfig();
    const url = `${META_GRAPH}/${META_GRAPH_VER}/oauth/access_token?client_id=${appId}&client_secret=${appSecret}&redirect_uri=${encodeURIComponent(redirectUri)}&code=${encodeURIComponent(code)}`;
    const res = await fetch(url, { method: "GET" });
    if (!res.ok) {
      const err = await res.text();
      throw new Error(`Meta token exchange failed: ${res.status} ${err}`);
    }
    const data = (await res.json()) as { access_token: string; expires_in?: number };
    const expiresIn = data.expires_in ?? 0;
    const tokenExpiresAt = expiresIn > 0 ? new Date(Date.now() + expiresIn * 1000) : undefined;
    return {
      accessToken: data.access_token,
      refreshToken: null,
      expiresIn,
      tokenExpiresAt,
    };
  },

  async refreshAccessToken(refreshToken: string): Promise<OAuthTokens> {
    const { appId, appSecret } = getMetaConfig();
    const url = `${META_GRAPH}/${META_GRAPH_VER}/oauth/access_token?grant_type=fb_exchange_token&client_id=${appId}&client_secret=${appSecret}&fb_exchange_token=${encodeURIComponent(refreshToken)}`;
    const res = await fetch(url, { method: "GET" });
    if (!res.ok) {
      const err = await res.text();
      throw new Error(`Meta token refresh failed: ${res.status} ${err}`);
    }
    const data = (await res.json()) as { access_token: string; expires_in?: number };
    const expiresIn = data.expires_in ?? 0;
    const tokenExpiresAt = expiresIn > 0 ? new Date(Date.now() + expiresIn * 1000) : undefined;
    return {
      accessToken: data.access_token,
      refreshToken: data.access_token,
      expiresIn,
      tokenExpiresAt,
    };
  },

  async publishPost(connection: ConnectionForAdapter, content: PublishPayload): Promise<PublishResult> {
    const pageId = connection.metadata?.pageId as string | undefined;
    const isInstagram = connection.platform === "instagram";
    const targetId = pageId ?? "me";

    if (isInstagram) {
      const igUserId = connection.metadata?.instagramBusinessAccountId as string | undefined;
      if (!igUserId) throw new Error("Instagram Business Account ID not found in connection metadata");
      const mediaUrl = content.imageUrl ?? content.videoUrl;
      if (!mediaUrl) throw new Error("Instagram requires image or video URL");
      const isVideo = !!content.videoUrl;
      const containerRes = await fetch(`${META_GRAPH}/${META_GRAPH_VER}/${igUserId}/media`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          access_token: connection.accessToken,
          image_url: isVideo ? undefined : mediaUrl,
          video_url: isVideo ? mediaUrl : undefined,
          caption: content.caption,
        }),
      });
      if (!containerRes.ok) {
        const err = await containerRes.text();
        throw new Error(`Instagram media container failed: ${containerRes.status} ${err}`);
      }
      const container = (await containerRes.json()) as { id: string };
      const publishRes = await fetch(`${META_GRAPH}/${META_GRAPH_VER}/${igUserId}/media_publish`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          access_token: connection.accessToken,
          creation_id: container.id,
        }),
      });
      if (!publishRes.ok) {
        const err = await publishRes.text();
        throw new Error(`Instagram publish failed: ${publishRes.status} ${err}`);
      }
      const publish = (await publishRes.json()) as { id: string };
      return { platformPostId: publish.id, platformPostUrl: `https://www.instagram.com/p/${publish.id}` };
    }

    const body: Record<string, string> = {
      access_token: connection.accessToken,
      message: content.caption,
    };
    if (content.imageUrl) body.link = content.imageUrl;
    const res = await fetch(`${META_GRAPH}/${META_GRAPH_VER}/${targetId}/feed`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      const err = await res.text();
      throw new Error(`Meta feed post failed: ${res.status} ${err}`);
    }
    const data = (await res.json()) as { id: string };
    const postId = data.id?.split("_")[1] ?? data.id;
    return {
      platformPostId: data.id,
      platformPostUrl: pageId ? `https://www.facebook.com/${pageId}/posts/${postId}` : undefined,
    };
  },

  async deletePost(connection: ConnectionForAdapter, platformPostId: string): Promise<void> {
    const res = await fetch(`${META_GRAPH}/${META_GRAPH_VER}/${platformPostId}?access_token=${encodeURIComponent(connection.accessToken)}`, {
      method: "DELETE",
    });
    if (!res.ok && res.status !== 404) {
      const err = await res.text();
      throw new Error(`Meta delete post failed: ${res.status} ${err}`);
    }
  },

  async getPostInsights(connection: ConnectionForAdapter, platformPostId: string): Promise<PostInsights> {
    const metrics = "impressions,reach,engagement,saved";
    const res = await fetch(`${META_GRAPH}/${META_GRAPH_VER}/${platformPostId}/insights?metric=${metrics}&access_token=${encodeURIComponent(connection.accessToken)}`);
    if (!res.ok) {
      const err = await res.text();
      throw new Error(`Meta post insights failed: ${res.status} ${err}`);
    }
    const data = (await res.json()) as { data?: Array<{ name: string; values?: Array<{ value: string }> }> };
    const values: Record<string, number> = {};
    for (const m of data.data ?? []) {
      const v = m.values?.[0]?.value;
      values[m.name] = typeof v === "string" ? parseInt(v, 10) : 0;
    }
    return {
      platformPostId,
      impressions: values.impressions,
      reach: values.reach,
      engagement: values.engagement,
      saves: values.saved,
      fetchedAt: new Date(),
    };
  },

  // TODO: Expand Meta Insights integration - add more metrics (stories, reels, demographics), caching, and dashboard UI
  async getAccountInsights(connection: ConnectionForAdapter, dateRange: DateRange): Promise<AccountInsights> {
    const isInstagram = connection.platform === "instagram";
    const id = connection.metadata?.instagramBusinessAccountId ?? connection.metadata?.pageId ?? "me";
    const metrics = isInstagram
      ? "impressions,reach,engagement"
      : "page_impressions,page_engaged_users";
    const res = await fetch(
      `${META_GRAPH}/${META_GRAPH_VER}/${id}/insights?metric=${metrics}&period=day&since=${Math.floor(dateRange.since.getTime() / 1000)}&until=${Math.floor(dateRange.until.getTime() / 1000)}&access_token=${encodeURIComponent(connection.accessToken)}`
    );
    if (!res.ok) {
      const err = await res.text();
      throw new Error(`Meta account insights failed: ${res.status} ${err}`);
    }
    const data = (await res.json()) as { data?: Array<{ name: string; values?: Array<{ value: string }> }> };
    let impressions = 0;
    let reach = 0;
    let engagement = 0;
    for (const m of data.data ?? []) {
      const v = m.values?.[0]?.value;
      const n = typeof v === "string" ? parseInt(v, 10) : 0;
      if (m.name === "impressions" || m.name === "page_impressions") impressions = n;
      if (m.name === "reach") reach = n;
      if (m.name === "engagement" || m.name === "page_engaged_users") engagement = n;
    }
    if (isInstagram && reach === 0) reach = impressions;
    return {
      platformUserId: connection.platformUserId,
      impressions,
      reach: reach || impressions,
      engagement: isInstagram ? engagement : undefined,
      dateRange,
      fetchedAt: new Date(),
    };
  },

  getTrends(_connection: ConnectionForAdapter, _params: TrendParams): Promise<TrendData> {
    notImplemented("meta", "getTrends");
  },
  createCampaign(_connection: ConnectionForAdapter, _campaign: AdCampaignPayload): Promise<PlatformCampaign> {
    notImplemented("meta", "createCampaign");
  },
  updateCampaign(_connection: ConnectionForAdapter, _campaignId: string, _updates: Partial<AdCampaignPayload>): Promise<PlatformCampaign> {
    notImplemented("meta", "updateCampaign");
  },
  getCampaignInsights(_connection: ConnectionForAdapter, _campaignId: string): Promise<CampaignInsights> {
    notImplemented("meta", "getCampaignInsights");
  },
};
