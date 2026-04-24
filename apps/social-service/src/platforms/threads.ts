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

const THREADS_GRAPH = "https://graph.threads.net";

function getConfig() {
  const appId = (process.env.THREADS_APP_ID || process.env.META_APP_ID || "").trim();
  const appSecret = (process.env.THREADS_APP_SECRET || process.env.META_APP_SECRET || "").trim();
  if (!appId || !appSecret) {
    throw new Error("THREADS_APP_ID/META_APP_ID and THREADS_APP_SECRET/META_APP_SECRET must be set for Threads adapter");
  }
  return { appId, appSecret };
}

export const threadsAdapter: PlatformAdapter = {
  platform: "threads",

  isConfigured(): boolean {
    const appId = (process.env.THREADS_APP_ID || process.env.META_APP_ID || "").trim();
    const appSecret = (process.env.THREADS_APP_SECRET || process.env.META_APP_SECRET || "").trim();
    return !!(appId && appSecret);
  },

  getAuthUrl(state: string, scopes: string[], redirectUri: string): string {
    const { appId } = getConfig();
    const scope =
      scopes.length > 0
        ? scopes.join(",")
        : "threads_basic,threads_content_publish,threads_read_replies,threads_manage_insights";
    const params = new URLSearchParams({
      client_id: appId,
      redirect_uri: redirectUri,
      scope,
      response_type: "code",
      state,
    });
    return `https://threads.net/oauth/authorize?${params}`;
  },

  async exchangeCode(code: string, redirectUri: string, _state?: string): Promise<OAuthTokens> {
    const { appId, appSecret } = getConfig();
    const body = new URLSearchParams({
      client_id: appId,
      client_secret: appSecret,
      grant_type: "authorization_code",
      redirect_uri: redirectUri,
      code,
    });
    const res = await fetch(`${THREADS_GRAPH}/oauth/access_token`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: body.toString(),
      signal: AbortSignal.timeout(30_000),
    });
    if (!res.ok) {
      const err = await res.text();
      throw new Error(`Threads token exchange failed: ${res.status} ${err}`);
    }
    const data = (await res.json()) as {
      access_token: string;
      token_type?: string;
      expires_in?: number;
      user_id?: string;
    };
    const expiresIn = data.expires_in ?? 0;
    const tokenExpiresAt = expiresIn > 0 ? new Date(Date.now() + expiresIn * 1000) : undefined;
    return {
      accessToken: data.access_token,
      refreshToken: data.access_token,
      expiresIn,
      tokenExpiresAt,
    };
  },

  async refreshAccessToken(refreshToken: string): Promise<OAuthTokens> {
    const res = await fetch(
      `${THREADS_GRAPH}/refresh_access_token?grant_type=th_refresh_token&access_token=${encodeURIComponent(refreshToken)}`,
      { method: "GET", signal: AbortSignal.timeout(30_000) },
    );
    if (!res.ok) {
      const err = await res.text();
      throw new Error(`Threads token refresh failed: ${res.status} ${err}`);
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
    const url = `${THREADS_GRAPH}/v1.0/me/permissions?access_token=${encodeURIComponent(accessToken)}`;
    const res = await fetch(url, { method: "DELETE", signal: AbortSignal.timeout(15_000) });
    if (!res.ok) {
      const t = await res.text().catch(() => "");
      console.warn("Threads revokeAccess:", res.status, t.slice(0, 200));
    }
  },

  async publishPost(connection: ConnectionForAdapter, content: PublishPayload): Promise<PublishResult> {
    const userId = connection.platformUserId;
    if (!userId) throw new Error("Threads user ID not found");

    const caption = content.caption.length > 500 ? content.caption.slice(0, 500) : content.caption;

    const containerBody: Record<string, string> = {
      text: caption,
      access_token: connection.accessToken,
    };

    if (content.imageUrl) {
      containerBody.media_type = "IMAGE";
      containerBody.image_url = content.imageUrl;
    } else if (content.videoUrl) {
      containerBody.media_type = "VIDEO";
      containerBody.video_url = content.videoUrl;
    } else {
      containerBody.media_type = "TEXT";
    }

    const createRes = await fetch(`${THREADS_GRAPH}/v1.0/${userId}/threads`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams(containerBody).toString(),
      signal: AbortSignal.timeout(30_000),
    });
    if (!createRes.ok) {
      const err = await createRes.text();
      throw new Error(`Threads container creation failed: ${createRes.status} ${err}`);
    }
    const createData = (await createRes.json()) as { id: string };
    if (!createData.id) throw new Error("Threads container creation returned no ID");
    const creationId = createData.id;

    try {
      const publishRes = await fetch(`${THREADS_GRAPH}/v1.0/${userId}/threads_publish`, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          creation_id: creationId,
          access_token: connection.accessToken,
        }).toString(),
        signal: AbortSignal.timeout(30_000),
      });
      if (!publishRes.ok) {
        const err = await publishRes.text();
        throw new Error(`Threads publish failed: ${publishRes.status} ${err}`);
      }
      const publishData = (await publishRes.json()) as { id: string };
      if (!publishData.id) throw new Error("Threads publish returned no ID");
      const threadId = publishData.id;

      let platformPostUrl: string | undefined;
      try {
        const permalinkRes = await fetch(
          `${THREADS_GRAPH}/v1.0/${threadId}?fields=permalink&access_token=${encodeURIComponent(connection.accessToken)}`,
          { signal: AbortSignal.timeout(30_000) },
        );
        if (permalinkRes.ok) {
          const permalinkData = (await permalinkRes.json()) as { permalink?: string };
          platformPostUrl = permalinkData.permalink;
        }
      } catch {
        // Permalink fetch is best-effort
      }

      return {
        platformPostId: threadId,
        platformPostUrl,
      };
    } catch (err) {
      try {
        await fetch(
          `${THREADS_GRAPH}/v1.0/${creationId}?access_token=${encodeURIComponent(connection.accessToken)}`,
          { method: "DELETE", signal: AbortSignal.timeout(10_000) },
        );
      } catch {
        // Best-effort container cleanup
      }
      throw err;
    }
  },

  async deletePost(connection: ConnectionForAdapter, platformPostId: string): Promise<void> {
    const res = await fetch(
      `${THREADS_GRAPH}/v1.0/${platformPostId}?access_token=${encodeURIComponent(connection.accessToken)}`,
      { method: "DELETE", signal: AbortSignal.timeout(30_000) },
    );
    if (!res.ok && res.status !== 404) {
      const err = await res.text();
      throw new Error(`Threads delete failed: ${res.status} ${err}`);
    }
  },

  async getPostInsights(connection: ConnectionForAdapter, platformPostId: string): Promise<PostInsights> {
    const metrics = "views,likes,replies,reposts,quotes";
    const res = await fetch(
      `${THREADS_GRAPH}/v1.0/${platformPostId}/insights?metric=${metrics}&access_token=${encodeURIComponent(connection.accessToken)}`,
      { signal: AbortSignal.timeout(30_000) },
    );
    if (!res.ok) return { platformPostId, fetchedAt: new Date() };

    const data = (await res.json()) as {
      data?: Array<{ name: string; values?: Array<{ value: number }> }>;
    };
    const metricsMap: Record<string, number> = {};
    for (const metric of data.data ?? []) {
      metricsMap[metric.name] = metric.values?.[0]?.value ?? 0;
    }

    const likes = metricsMap.likes ?? 0;
    const comments = metricsMap.replies ?? 0;
    const shares = (metricsMap.reposts ?? 0) + (metricsMap.quotes ?? 0);

    return {
      platformPostId,
      impressions: metricsMap.views,
      likes,
      comments,
      shares,
      engagement: likes + comments + shares,
      fetchedAt: new Date(),
    };
  },

  async getAccountInsights(connection: ConnectionForAdapter, dateRange: DateRange): Promise<AccountInsights> {
    const userId = connection.platformUserId;
    if (!userId) throw new Error("Threads user ID required");
    const since = Math.floor(dateRange.since.getTime() / 1000);
    const until = Math.floor(dateRange.until.getTime() / 1000);
    const metrics = "views,likes,replies,reposts,quotes,followers_count";
    const res = await fetch(
      `${THREADS_GRAPH}/v1.0/${userId}/threads_insights?metric=${metrics}&since=${since}&until=${until}&access_token=${encodeURIComponent(connection.accessToken)}`,
      { signal: AbortSignal.timeout(30_000) },
    );
    if (!res.ok) {
      return { platformUserId: connection.platformUserId, dateRange, fetchedAt: new Date() };
    }

    const data = (await res.json()) as {
      data?: Array<{ name: string; values?: Array<{ value: number }> }>;
    };
    const metricsMap: Record<string, number> = {};
    for (const metric of data.data ?? []) {
      metricsMap[metric.name] = metric.values?.[0]?.value ?? 0;
    }

    return {
      platformUserId: connection.platformUserId,
      followers: metricsMap.followers_count,
      impressions: metricsMap.views,
      engagement: (metricsMap.likes ?? 0) + (metricsMap.replies ?? 0) + (metricsMap.reposts ?? 0) + (metricsMap.quotes ?? 0),
      dateRange,
      fetchedAt: new Date(),
    };
  },
};
