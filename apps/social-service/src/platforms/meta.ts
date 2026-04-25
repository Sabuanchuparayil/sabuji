import type {
  PlatformAdapter,
  OAuthTokens,
  ConnectionForAdapter,
  PublishPayload,
  PublishResult,
  PostInsights,
  AccountInsights,
  AudienceDemographics,
  DateRange,
  TrendParams,
  TrendData,
  AdCampaignPayload,
  PlatformCampaign,
  CampaignInsights,
} from "./types";

const META_GRAPH = "https://graph.facebook.com";
const META_GRAPH_VER = "v21.0";

/** Dedupe identical account insight fetches within the insights worker (same connection + range). */
const ACCOUNT_INSIGHTS_TTL_MS = 5 * 60 * 1000;
const accountInsightsCache = new Map<string, { expiresAt: number; payload: AccountInsights }>();

function accountInsightsCacheKey(connection: ConnectionForAdapter, dateRange: DateRange): string {
  return `${connection.platform}:${connection.id}:${Math.floor(dateRange.since.getTime() / 1000)}:${Math.floor(dateRange.until.getTime() / 1000)}`;
}

function getMetaConfig() {
  const appId = process.env.META_APP_ID?.trim() ?? "";
  const appSecret = process.env.META_APP_SECRET?.trim() ?? "";
  if (!appId || !appSecret) {
    throw new Error("META_APP_ID and META_APP_SECRET must be set for Meta adapter");
  }
  return { appId, appSecret };
}

export const metaAdapter: PlatformAdapter = {
  platform: "meta",

  isConfigured(): boolean {
    const appId = process.env.META_APP_ID?.trim() ?? "";
    const appSecret = process.env.META_APP_SECRET?.trim() ?? "";
    return !!(appId && appSecret);
  },

  getAuthUrl(state: string, scopes: string[], redirectUri: string): string {
    const { appId } = getMetaConfig();
    const scope = scopes.length > 0 ? scopes.join(",") : "pages_show_list,pages_read_engagement,instagram_basic,instagram_content_publish";
    return `${META_GRAPH}/${META_GRAPH_VER}/dialog/oauth?client_id=${appId}&redirect_uri=${encodeURIComponent(redirectUri)}&state=${encodeURIComponent(state)}&scope=${encodeURIComponent(scope)}`;
  },

  async exchangeCode(code: string, redirectUri: string, _state?: string): Promise<OAuthTokens> {
    const { appId, appSecret } = getMetaConfig();
    const url = `${META_GRAPH}/${META_GRAPH_VER}/oauth/access_token?client_id=${appId}&client_secret=${appSecret}&redirect_uri=${encodeURIComponent(redirectUri)}&code=${encodeURIComponent(code)}`;
    const res = await fetch(url, { method: "GET", signal: AbortSignal.timeout(30_000) });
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
    const res = await fetch(url, { method: "GET", signal: AbortSignal.timeout(30_000) });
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

  async revokeAccess(accessToken: string): Promise<void> {
    const url = `${META_GRAPH}/${META_GRAPH_VER}/me/permissions?access_token=${encodeURIComponent(accessToken)}`;
    const res = await fetch(url, { method: "DELETE", signal: AbortSignal.timeout(15_000) });
    if (!res.ok) {
      const t = await res.text().catch(() => "");
      console.warn("Meta revokeAccess:", res.status, t.slice(0, 200));
    }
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
        signal: AbortSignal.timeout(30_000),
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
        signal: AbortSignal.timeout(30_000),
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
      signal: AbortSignal.timeout(30_000),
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
      signal: AbortSignal.timeout(30_000),
    });
    if (!res.ok && res.status !== 404) {
      const err = await res.text();
      throw new Error(`Meta delete post failed: ${res.status} ${err}`);
    }
  },

  async getBatchPostInsights(connection: ConnectionForAdapter, platformPostIds: string[]): Promise<PostInsights[]> {
    const out: PostInsights[] = [];
    for (const id of platformPostIds.slice(0, 15)) {
      try {
        out.push(await metaAdapter.getPostInsights(connection, id));
      } catch {
        /* single post may not expose insights (permissions / age) */
      }
    }
    return out;
  },

  async getPostInsights(connection: ConnectionForAdapter, platformPostId: string): Promise<PostInsights> {
    const isInstagram = connection.platform === "instagram";
    const metrics = isInstagram
      ? "impressions,reach,engagement,saved,video_views"
      : "impressions,reach,engagement,saved";
    const res = await fetch(`${META_GRAPH}/${META_GRAPH_VER}/${platformPostId}/insights?metric=${metrics}&access_token=${encodeURIComponent(connection.accessToken)}`, { signal: AbortSignal.timeout(30_000) });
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
      videoViews: isInstagram ? values.video_views : undefined,
      fetchedAt: new Date(),
    };
  },

  async getAccountInsights(connection: ConnectionForAdapter, dateRange: DateRange): Promise<AccountInsights> {
    const cacheKey = accountInsightsCacheKey(connection, dateRange);
    const nowMs = Date.now();
    const cached = accountInsightsCache.get(cacheKey);
    if (cached && cached.expiresAt > nowMs) return cached.payload;

    const isInstagram = connection.platform === "instagram";
    const id = connection.metadata?.instagramBusinessAccountId ?? connection.metadata?.pageId ?? "me";
    const metrics = isInstagram
      ? "impressions,reach,engagement"
      : "page_impressions,page_engaged_users";
    const res = await fetch(
      `${META_GRAPH}/${META_GRAPH_VER}/${id}/insights?metric=${metrics}&period=day&since=${Math.floor(dateRange.since.getTime() / 1000)}&until=${Math.floor(dateRange.until.getTime() / 1000)}&access_token=${encodeURIComponent(connection.accessToken)}`,
      { signal: AbortSignal.timeout(30_000) }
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
    const payload: AccountInsights = {
      platformUserId: connection.platformUserId,
      impressions,
      reach: reach || impressions,
      engagement: isInstagram ? engagement : undefined,
      dateRange,
      fetchedAt: new Date(),
    };
    accountInsightsCache.set(cacheKey, { expiresAt: nowMs + ACCOUNT_INSIGHTS_TTL_MS, payload });
    return payload;
  },

  async getAudienceDemographics(connection: ConnectionForAdapter): Promise<AudienceDemographics> {
    const isInstagram = connection.platform === "instagram";
    const id = (connection.metadata?.instagramBusinessAccountId as string | undefined) ?? (connection.metadata?.pageId as string | undefined) ?? "me";
    const metrics = isInstagram ? "audience_gender_age,audience_city" : "page_fans_gender_age,page_fans_city";
    const res = await fetch(
      `${META_GRAPH}/${META_GRAPH_VER}/${id}/insights?metric=${encodeURIComponent(metrics)}&period=lifetime&access_token=${encodeURIComponent(connection.accessToken)}`,
      { signal: AbortSignal.timeout(25_000) }
    );
    if (!res.ok) {
      return { fetchedAt: new Date() };
    }
    const data = (await res.json()) as {
      data?: Array<{ name: string; values?: Array<{ value: Record<string, number> | string }> }>;
    };
    const ageGenderPercent: Record<string, number> = {};
    const topCities: Array<{ name: string; percent: number }> = [];
    for (const row of data.data ?? []) {
      const v = row.values?.[0]?.value;
      if (row.name === "audience_gender_age" || row.name === "page_fans_gender_age") {
        if (v && typeof v === "object" && !Array.isArray(v)) {
          for (const [k, n] of Object.entries(v as Record<string, unknown>)) {
            const num = typeof n === "number" ? n : parseFloat(String(n));
            if (!Number.isNaN(num)) ageGenderPercent[k] = num;
          }
        }
      }
      if (row.name === "audience_city" || row.name === "page_fans_city") {
        if (v && typeof v === "object" && !Array.isArray(v)) {
          for (const [city, n] of Object.entries(v as Record<string, unknown>)) {
            const num = typeof n === "number" ? n : parseFloat(String(n));
            if (!Number.isNaN(num)) topCities.push({ name: city, percent: num });
          }
        }
      }
    }
    topCities.sort((a, b) => b.percent - a.percent);
    return { ageGenderPercent: Object.keys(ageGenderPercent).length ? ageGenderPercent : undefined, topCities: topCities.slice(0, 10), fetchedAt: new Date() };
  },

  async getTrends(connection: ConnectionForAdapter, _params: TrendParams): Promise<TrendData> {
    const id = connection.metadata?.pageId ?? connection.metadata?.instagramBusinessAccountId ?? "me";
    const isInstagram = connection.platform === "instagram";
    const metrics = isInstagram
      ? "impressions,reach,follower_count"
      : "page_impressions,page_post_engagements,page_fans";
    const now = Math.floor(Date.now() / 1000);
    const since = now - 7 * 24 * 60 * 60;
    const res = await fetch(
      `${META_GRAPH}/${META_GRAPH_VER}/${id}/insights?metric=${metrics}&period=day&since=${since}&until=${now}&access_token=${encodeURIComponent(connection.accessToken)}`,
      { signal: AbortSignal.timeout(30_000) }
    );
    if (!res.ok) {
      const err = await res.text();
      throw new Error(`Meta trends fetch failed: ${res.status} ${err}`);
    }
    const data = (await res.json()) as { data?: Array<{ name: string; values?: Array<{ value: number; end_time: string }> }> };
    const trends: Record<string, Array<{ date: string; value: number }>> = {};
    for (const metric of data.data ?? []) {
      trends[metric.name] = (metric.values ?? []).map((v) => ({ date: v.end_time, value: v.value ?? 0 }));
    }
    return {
      raw: { platform: connection.platform, trends, fetchedAt: new Date().toISOString() },
    };
  },

  async createCampaign(connection: ConnectionForAdapter, campaign: AdCampaignPayload): Promise<PlatformCampaign> {
    const adAccountId = connection.metadata?.adAccountId as string | undefined;
    if (!adAccountId) throw new Error("Meta: adAccountId required in connection metadata for ads");

    const res = await fetch(`${META_GRAPH}/${META_GRAPH_VER}/act_${adAccountId}/campaigns`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        access_token: connection.accessToken,
        name: campaign.name,
        objective: campaign.objective?.toUpperCase() ?? "OUTCOME_ENGAGEMENT",
        status: "PAUSED",
        special_ad_categories: [],
        ...(campaign.budget?.daily ? { daily_budget: Math.round(campaign.budget.daily * 100) } : {}),
        ...(campaign.budget?.lifetime ? { lifetime_budget: Math.round(campaign.budget.lifetime * 100) } : {}),
      }),
      signal: AbortSignal.timeout(30_000),
    });
    if (!res.ok) {
      const err = await res.text();
      throw new Error(`Meta campaign creation failed: ${res.status} ${err}`);
    }
    const data = (await res.json()) as { id: string };
    return {
      platformCampaignId: data.id,
      status: "PAUSED",
      platformData: { name: campaign.name },
    };
  },

  async updateCampaign(connection: ConnectionForAdapter, campaignId: string, updates: Partial<AdCampaignPayload>): Promise<PlatformCampaign> {
    const body: Record<string, unknown> = { access_token: connection.accessToken };
    if (updates.name) body.name = updates.name;
    if (updates.objective) body.objective = updates.objective.toUpperCase();
    if (updates.budget?.daily) body.daily_budget = Math.round(updates.budget.daily * 100);
    if (updates.budget?.lifetime) body.lifetime_budget = Math.round(updates.budget.lifetime * 100);

    const res = await fetch(`${META_GRAPH}/${META_GRAPH_VER}/${campaignId}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(30_000),
    });
    if (!res.ok) {
      const err = await res.text();
      throw new Error(`Meta campaign update failed: ${res.status} ${err}`);
    }
    return {
      platformCampaignId: campaignId,
      status: "ACTIVE",
      platformData: { name: updates.name },
    };
  },

  async getCampaignInsights(connection: ConnectionForAdapter, campaignId: string): Promise<CampaignInsights> {
    const res = await fetch(
      `${META_GRAPH}/${META_GRAPH_VER}/${campaignId}/insights?fields=impressions,reach,spend,clicks,conversions&access_token=${encodeURIComponent(connection.accessToken)}`,
      { signal: AbortSignal.timeout(30_000) }
    );
    if (!res.ok) {
      return { platformCampaignId: campaignId, impressions: 0, reach: 0, spend: 0, clicks: 0, fetchedAt: new Date() };
    }
    const data = (await res.json()) as { data?: Array<Record<string, string>> };
    const row = data.data?.[0] ?? {};
    return {
      platformCampaignId: campaignId,
      impressions: parseInt(row.impressions ?? "0", 10),
      reach: parseInt(row.reach ?? "0", 10),
      spend: parseFloat(row.spend ?? "0"),
      clicks: parseInt(row.clicks ?? "0", 10),
      conversions: parseInt(row.conversions ?? "0", 10),
      fetchedAt: new Date(),
    };
  },

  async syncAdCampaignSnapshot(connection: ConnectionForAdapter, platformCampaignId: string): Promise<Record<string, unknown> | null> {
    try {
      const res = await fetch(
        `${META_GRAPH}/${META_GRAPH_VER}/${platformCampaignId}?fields=id,name,status,effective_status,updated_time&access_token=${encodeURIComponent(connection.accessToken)}`,
        { signal: AbortSignal.timeout(30_000) }
      );
      if (!res.ok) return null;
      const data = (await res.json()) as {
        name?: string;
        status?: string;
        effective_status?: string;
        updated_time?: string;
      };
      const patch: Record<string, unknown> = {
        lastSyncedAt: new Date().toISOString(),
        metaName: data.name,
        metaConfiguredStatus: data.status,
        metaEffectiveStatus: data.effective_status,
        metaUpdatedTime: data.updated_time,
      };
      try {
        const ci = await metaAdapter.getCampaignInsights!(connection, platformCampaignId);
        patch.insightsImpressions = ci.impressions;
        patch.insightsReach = ci.reach;
        patch.insightsSpend = ci.spend;
        patch.insightsClicks = ci.clicks;
        patch.insightsConversions = ci.conversions ?? 0;
        patch.insightsFetchedAt = ci.fetchedAt instanceof Date ? ci.fetchedAt.toISOString() : String(ci.fetchedAt);
      } catch {
        patch.insightsNote = "Insights fetch failed";
      }
      return patch;
    } catch {
      return null;
    }
  },

  async replyToComment(connection: ConnectionForAdapter, commentId: string, text: string): Promise<{ id: string }> {
    const isInstagram = connection.platform === "instagram";
    const path = isInstagram ? `${commentId}/replies` : `${commentId}/comments`;
    const url = `${META_GRAPH}/${META_GRAPH_VER}/${path}?access_token=${encodeURIComponent(connection.accessToken)}`;
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message: text }),
      signal: AbortSignal.timeout(30_000),
    });
    if (!res.ok) {
      const err = await res.text();
      throw new Error(`Meta replyToComment failed: ${res.status} ${err}`);
    }
    const data = (await res.json()) as { id?: string };
    return { id: data.id ?? commentId };
  },

  async sendDirectMessage(connection: ConnectionForAdapter, recipientId: string, text: string): Promise<{ id: string }> {
    const url = `${META_GRAPH}/${META_GRAPH_VER}/me/messages?access_token=${encodeURIComponent(connection.accessToken)}`;
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        recipient: { id: recipientId },
        messaging_type: "RESPONSE",
        message: { text },
      }),
      signal: AbortSignal.timeout(30_000),
    });
    if (!res.ok) {
      const err = await res.text();
      throw new Error(`Meta sendDirectMessage failed: ${res.status} ${err}`);
    }
    const data = (await res.json()) as { message_id?: string };
    return { id: data.message_id ?? "sent" };
  },
};
