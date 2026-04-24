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

const YOUTUBE_CLIENT_ID = process.env.YOUTUBE_CLIENT_ID ?? process.env.GOOGLE_CLIENT_ID ?? "";
const YOUTUBE_CLIENT_SECRET = process.env.YOUTUBE_CLIENT_SECRET ?? process.env.GOOGLE_CLIENT_SECRET ?? "";
const YOUTUBE_API = "https://www.googleapis.com";
const YOUTUBE_UPLOAD = "https://www.googleapis.com/upload/youtube/v3";

function getConfig() {
  if (!YOUTUBE_CLIENT_ID || !YOUTUBE_CLIENT_SECRET) {
    throw new Error("YOUTUBE_CLIENT_ID (or GOOGLE_CLIENT_ID) and YOUTUBE_CLIENT_SECRET (or GOOGLE_CLIENT_SECRET) must be set for YouTube adapter");
  }
  return { clientId: YOUTUBE_CLIENT_ID, clientSecret: YOUTUBE_CLIENT_SECRET };
}

export const youtubeAdapter: PlatformAdapter = {
  platform: "youtube",

  isConfigured(): boolean {
    return !!(YOUTUBE_CLIENT_ID && YOUTUBE_CLIENT_SECRET);
  },

  getAuthUrl(state: string, scopes: string[], redirectUri: string): string {
    getConfig();
    const scope = scopes.length > 0 ? scopes.join(" ") : "https://www.googleapis.com/auth/youtube.upload https://www.googleapis.com/auth/youtube";
    const params = new URLSearchParams({
      client_id: YOUTUBE_CLIENT_ID,
      redirect_uri: redirectUri,
      response_type: "code",
      scope,
      state,
      access_type: "offline",
      prompt: "consent",
    });
    return `https://accounts.google.com/o/oauth2/v2/auth?${params}`;
  },

  async exchangeCode(code: string, redirectUri: string, _state?: string): Promise<OAuthTokens> {
    const { clientId, clientSecret } = getConfig();
    const body = new URLSearchParams({
      code,
      grant_type: "authorization_code",
      redirect_uri: redirectUri,
      client_id: clientId,
      client_secret: clientSecret,
    });
    const res = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: body.toString(),
    });
    if (!res.ok) {
      const err = await res.text();
      throw new Error(`YouTube token exchange failed: ${res.status} ${err}`);
    }
    const data = (await res.json()) as { access_token: string; refresh_token?: string; expires_in?: number };
    const expiresIn = data.expires_in ?? 3600;
    const tokenExpiresAt = new Date(Date.now() + expiresIn * 1000);
    return {
      accessToken: data.access_token,
      refreshToken: data.refresh_token ?? null,
      expiresIn,
      tokenExpiresAt,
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
      console.warn("YouTube/Google revokeAccess:", res.status, t.slice(0, 200));
    }
  },

  async refreshAccessToken(refreshToken: string): Promise<OAuthTokens> {
    const { clientId, clientSecret } = getConfig();
    const body = new URLSearchParams({
      grant_type: "refresh_token",
      refresh_token: refreshToken,
      client_id: clientId,
      client_secret: clientSecret,
    });
    const res = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: body.toString(),
    });
    if (!res.ok) {
      const err = await res.text();
      throw new Error(`YouTube token refresh failed: ${res.status} ${err}`);
    }
    const data = (await res.json()) as { access_token: string; expires_in?: number };
    const expiresIn = data.expires_in ?? 3600;
    const tokenExpiresAt = new Date(Date.now() + expiresIn * 1000);
    return {
      accessToken: data.access_token,
      refreshToken,
      expiresIn,
      tokenExpiresAt,
    };
  },

  async publishPost(connection: ConnectionForAdapter, content: PublishPayload): Promise<PublishResult> {
    const mediaUrl = content.videoUrl ?? content.imageUrl;
    if (!mediaUrl) throw new Error("YouTube requires a video URL for posting");

    const mediaRes = await fetch(mediaUrl);
    if (!mediaRes.ok) throw new Error(`Failed to fetch video: ${mediaRes.status}`);
    const videoBuf = await mediaRes.arrayBuffer();

    const metadata = {
      snippet: {
        title: (content.title ?? content.caption).slice(0, 100),
        description: content.caption.slice(0, 5000),
        tags: content.hashtags ?? [],
      },
      status: { privacyStatus: "public" },
    };

    const boundary = `boundary_${Date.now()}`;
    const metaPart = [
      `--${boundary}`,
      "Content-Type: application/json; charset=UTF-8",
      "",
      JSON.stringify(metadata),
    ].join("\r\n");
    const mediaPart = [
      `--${boundary}`,
      "Content-Type: application/octet-stream",
      "",
      "",
    ].join("\r\n");
    const body = Buffer.concat([
      Buffer.from(metaPart + "\r\n", "utf8"),
      Buffer.from(mediaPart, "utf8"),
      new Uint8Array(videoBuf),
      Buffer.from(`\r\n--${boundary}--`, "utf8"),
    ]);

    const res = await fetch(`${YOUTUBE_UPLOAD}/videos?uploadType=multipart&part=snippet,status`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${connection.accessToken}`,
        "Content-Type": `multipart/related; boundary=${boundary}`,
        "Content-Length": String(body.length),
      },
      body,
    });

    if (!res.ok) {
      const err = await res.text();
      throw new Error(`YouTube upload failed: ${res.status} ${err}`);
    }
    const data = (await res.json()) as { id?: string };
    const id = data.id ?? "";
    return {
      platformPostId: id,
      platformPostUrl: id ? `https://www.youtube.com/watch?v=${id}` : undefined,
    };
  },

  async deletePost(connection: ConnectionForAdapter, platformPostId: string): Promise<void> {
    const res = await fetch(`${YOUTUBE_API}/youtube/v3/videos?id=${platformPostId}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${connection.accessToken}` },
    });
    if (!res.ok && res.status !== 404) {
      const err = await res.text();
      throw new Error(`YouTube delete failed: ${res.status} ${err}`);
    }
  },

  async getPostInsights(connection: ConnectionForAdapter, platformPostId: string): Promise<PostInsights> {
    const res = await fetch(
      `${YOUTUBE_API}/youtube/v3/videos?part=statistics&id=${platformPostId}`,
      { headers: { Authorization: `Bearer ${connection.accessToken}` } }
    );
    if (!res.ok) return { platformPostId, fetchedAt: new Date() };
    const data = (await res.json()) as { items?: Array<{ statistics?: { viewCount?: string; likeCount?: string; commentCount?: string } }> };
    const stats = data.items?.[0]?.statistics ?? {};
    const views = stats.viewCount ? parseInt(stats.viewCount, 10) : undefined;
    const likes = stats.likeCount ? parseInt(stats.likeCount, 10) : undefined;
    const comments = stats.commentCount ? parseInt(stats.commentCount, 10) : undefined;
    return {
      platformPostId,
      impressions: views,
      engagement: (likes ?? 0) + (comments ?? 0),
      likes,
      comments,
      fetchedAt: new Date(),
    };
  },

  async getAccountInsights(connection: ConnectionForAdapter, dateRange: DateRange): Promise<AccountInsights> {
    const res = await fetch(
      `${YOUTUBE_API}/youtube/v3/channels?part=statistics&mine=true`,
      { headers: { Authorization: `Bearer ${connection.accessToken}` } }
    );
    if (!res.ok) return { platformUserId: connection.platformUserId, dateRange, fetchedAt: new Date() };
    const data = (await res.json()) as {
      items?: Array<{
        statistics?: {
          subscriberCount?: string;
          viewCount?: string;
          videoCount?: string;
        };
      }>;
    };
    const stats = data.items?.[0]?.statistics ?? {};
    const subscribers = stats.subscriberCount ? parseInt(stats.subscriberCount, 10) : undefined;
    const totalViews = stats.viewCount ? parseInt(stats.viewCount, 10) : undefined;
    return {
      platformUserId: connection.platformUserId,
      followers: subscribers,
      impressions: totalViews,
      dateRange,
      fetchedAt: new Date(),
    };
  },
};
