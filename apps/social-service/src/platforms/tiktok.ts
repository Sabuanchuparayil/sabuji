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

const TIKTOK_CLIENT_KEY = process.env.TIKTOK_CLIENT_KEY ?? process.env.TIKTOK_CLIENT_ID ?? "";
const TIKTOK_CLIENT_SECRET = process.env.TIKTOK_CLIENT_SECRET ?? "";
const TIKTOK_API = "https://open.tiktokapis.com";
const TIKTOK_UPLOAD = "https://open-upload.tiktokapis.com";

function getConfig() {
  if (!TIKTOK_CLIENT_KEY || !TIKTOK_CLIENT_SECRET) {
    throw new Error("TIKTOK_CLIENT_KEY (or TIKTOK_CLIENT_ID) and TIKTOK_CLIENT_SECRET must be set for TikTok adapter");
  }
  return { clientKey: TIKTOK_CLIENT_KEY, clientSecret: TIKTOK_CLIENT_SECRET };
}

export const tiktokAdapter: PlatformAdapter = {
  platform: "tiktok",

  isConfigured(): boolean {
    return !!(TIKTOK_CLIENT_KEY && TIKTOK_CLIENT_SECRET);
  },

  getAuthUrl(state: string, scopes: string[], redirectUri: string): string {
    getConfig();
    const scope = scopes.length > 0 ? scopes.join(",") : "user.info.basic,video.list,video.publish";
    const params = new URLSearchParams({
      client_key: TIKTOK_CLIENT_KEY,
      scope,
      response_type: "code",
      redirect_uri: redirectUri,
      state,
    });
    return `https://www.tiktok.com/v2/auth/authorize/?${params}`;
  },

  async exchangeCode(code: string, redirectUri: string, _state?: string): Promise<OAuthTokens> {
    const { clientKey, clientSecret } = getConfig();
    const body = new URLSearchParams({
      client_key: clientKey,
      client_secret: clientSecret,
      code,
      grant_type: "authorization_code",
      redirect_uri: redirectUri,
    });
    const res = await fetch(`${TIKTOK_API}/v2/oauth/token/`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: body.toString(),
    });
    if (!res.ok) {
      const err = await res.text();
      throw new Error(`TikTok token exchange failed: ${res.status} ${err}`);
    }
    const data = (await res.json()) as { access_token: string; refresh_token?: string; expires_in?: number };
    const expiresIn = data.expires_in ?? 86400;
    const tokenExpiresAt = new Date(Date.now() + expiresIn * 1000);
    return {
      accessToken: data.access_token,
      refreshToken: data.refresh_token ?? null,
      expiresIn,
      tokenExpiresAt,
    };
  },

  async refreshAccessToken(refreshToken: string): Promise<OAuthTokens> {
    const { clientKey, clientSecret } = getConfig();
    const body = new URLSearchParams({
      client_key: clientKey,
      client_secret: clientSecret,
      grant_type: "refresh_token",
      refresh_token: refreshToken,
    });
    const res = await fetch(`${TIKTOK_API}/v2/oauth/token/`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: body.toString(),
    });
    if (!res.ok) {
      const err = await res.text();
      throw new Error(`TikTok token refresh failed: ${res.status} ${err}`);
    }
    const data = (await res.json()) as { access_token: string; refresh_token?: string; expires_in?: number };
    const expiresIn = data.expires_in ?? 86400;
    const tokenExpiresAt = new Date(Date.now() + expiresIn * 1000);
    return {
      accessToken: data.access_token,
      refreshToken: data.refresh_token ?? null,
      expiresIn,
      tokenExpiresAt,
    };
  },

  async revokeAccess(accessToken: string): Promise<void> {
    const { clientKey, clientSecret } = getConfig();
    const body = new URLSearchParams({
      client_key: clientKey,
      client_secret: clientSecret,
      token: accessToken,
    });
    const res = await fetch(`${TIKTOK_API}/v2/oauth/revoke/`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: body.toString(),
    });
    if (!res.ok) {
      const t = await res.text().catch(() => "");
      console.warn("TikTok revokeAccess:", res.status, t.slice(0, 200));
    }
  },

  async publishPost(connection: ConnectionForAdapter, content: PublishPayload): Promise<PublishResult> {
    const mediaUrl = content.videoUrl ?? content.imageUrl;
    const isVideo = !!content.videoUrl;

    if (isVideo && mediaUrl) {
      const postInfo = {
        title: content.caption.slice(0, 150),
        privacy_level: "PUBLIC_TO_EVERYONE",
        disable_duet: false,
        disable_comment: false,
        disable_stitch: false,
        video_cover_timestamp_ms: 1000,
      };
      const sourceInfo: { source: string; video_url?: string; video_size?: number; chunk_size?: number; total_chunk_count?: number } = {
        source: "PULL_FROM_URL",
        video_url: mediaUrl,
      };
      const res = await fetch(`${TIKTOK_API}/v2/post/publish/video/init/`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json; charset=UTF-8",
          Authorization: `Bearer ${connection.accessToken}`,
        },
        body: JSON.stringify({ post_info: postInfo, source_info: sourceInfo }),
      });
      if (!res.ok) {
        const err = await res.text();
        throw new Error(`TikTok video post failed: ${res.status} ${err}`);
      }
      const data = (await res.json()) as { data?: { publish_id?: string }; error?: { code?: string; message?: string } };
      const publishId = data.data?.publish_id;
      if (!publishId) throw new Error("TikTok: no publish_id in response");
      return {
        platformPostId: publishId,
        platformPostUrl: `https://www.tiktok.com/@${connection.accountHandle}`,
      };
    }

    if (!isVideo && mediaUrl) {
      const postInfo = {
        title: content.caption.slice(0, 150),
        description: content.caption.slice(0, 2200),
        disable_comment: false,
        privacy_level: "PUBLIC_TO_EVERYONE",
        auto_add_music: true,
      };
      const res = await fetch(`${TIKTOK_API}/v2/post/publish/content/init/`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${connection.accessToken}`,
        },
        body: JSON.stringify({
          post_info: postInfo,
          source_info: { source: "PULL_FROM_URL", photo_cover_index: 1, photo_images: [mediaUrl] },
          post_mode: "DIRECT_POST",
          media_type: "PHOTO",
        }),
      });
      if (!res.ok) {
        const err = await res.text();
        throw new Error(`TikTok photo post failed: ${res.status} ${err}`);
      }
      const data = (await res.json()) as { data?: { publish_id?: string } };
      const publishId = data.data?.publish_id;
      if (!publishId) throw new Error("TikTok: no publish_id in response");
      return {
        platformPostId: publishId,
        platformPostUrl: `https://www.tiktok.com/@${connection.accountHandle}`,
      };
    }

    throw new Error("TikTok requires a video or image URL for posting");
  },

  async deletePost(_connection: ConnectionForAdapter, _platformPostId: string): Promise<void> {
    // TikTok Content Posting API does not expose delete; posts are managed in-app
  },

  async getPostInsights(connection: ConnectionForAdapter, platformPostId: string): Promise<PostInsights> {
    const res = await fetch(`${TIKTOK_API}/v2/video/query/`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json; charset=UTF-8",
        Authorization: `Bearer ${connection.accessToken}`,
      },
      body: JSON.stringify({
        filters: { video_ids: [platformPostId] },
        fields: ["id", "like_count", "comment_count", "share_count", "view_count"],
      }),
    });
    if (!res.ok) return { platformPostId, fetchedAt: new Date() };
    const data = (await res.json()) as {
      data?: {
        videos?: Array<{
          like_count?: number;
          comment_count?: number;
          share_count?: number;
          view_count?: number;
        }>;
      };
    };
    const video = data.data?.videos?.[0];
    const likes = video?.like_count ?? 0;
    const comments = video?.comment_count ?? 0;
    const shares = video?.share_count ?? 0;
    const views = video?.view_count ?? 0;
    return {
      platformPostId,
      impressions: views,
      likes,
      comments,
      shares,
      engagement: likes + comments + shares,
      fetchedAt: new Date(),
    };
  },

  async getAccountInsights(connection: ConnectionForAdapter, dateRange: DateRange): Promise<AccountInsights> {
    const res = await fetch(`${TIKTOK_API}/v2/user/info/?fields=follower_count,likes_count,video_count`, {
      headers: {
        Authorization: `Bearer ${connection.accessToken}`,
      },
    });
    if (!res.ok) {
      return { platformUserId: connection.platformUserId, dateRange, fetchedAt: new Date() };
    }
    const data = (await res.json()) as {
      data?: {
        user?: {
          follower_count?: number;
          likes_count?: number;
          video_count?: number;
        };
      };
    };
    const user = data.data?.user;
    return {
      platformUserId: connection.platformUserId,
      followers: user?.follower_count,
      engagement: user?.likes_count,
      dateRange,
      fetchedAt: new Date(),
    };
  },
};
