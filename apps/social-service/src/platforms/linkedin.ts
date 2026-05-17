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

const LINKEDIN_API = "https://api.linkedin.com";
const LINKEDIN_VERSION = "202402";

function getConfig() {
  const clientId = process.env.LINKEDIN_CLIENT_ID?.trim() ?? "";
  const clientSecret = process.env.LINKEDIN_CLIENT_SECRET?.trim() ?? "";
  if (!clientId || !clientSecret) {
    throw new Error("LINKEDIN_CLIENT_ID and LINKEDIN_CLIENT_SECRET must be set for LinkedIn adapter");
  }
  return { clientId, clientSecret };
}

export const linkedinAdapter: PlatformAdapter = {
  platform: "linkedin",

  isConfigured(): boolean {
    return !!(process.env.LINKEDIN_CLIENT_ID?.trim() && process.env.LINKEDIN_CLIENT_SECRET?.trim());
  },

  getAuthUrl(state: string, scopes: string[], redirectUri: string): string {
    const { clientId } = getConfig();
    const scope = scopes.length > 0 ? scopes.join(" ") : "openid profile email w_member_social w_organization_social";
    const params = new URLSearchParams({
      response_type: "code",
      client_id: clientId,
      redirect_uri: redirectUri,
      scope,
      state,
    });
    return `https://www.linkedin.com/oauth/v2/authorization?${params}`;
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
    const res = await fetch("https://www.linkedin.com/oauth/v2/accessToken", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: body.toString(),
    });
    if (!res.ok) {
      const err = await res.text();
      throw new Error(`LinkedIn token exchange failed: ${res.status} ${err}`);
    }
    const data = (await res.json()) as { access_token: string; refresh_token?: string; expires_in?: number };
    const expiresIn = data.expires_in ?? 0;
    const tokenExpiresAt = expiresIn > 0 ? new Date(Date.now() + expiresIn * 1000) : undefined;
    return {
      accessToken: data.access_token,
      refreshToken: data.refresh_token ?? null,
      expiresIn,
      tokenExpiresAt,
    };
  },

  async refreshAccessToken(refreshToken: string): Promise<OAuthTokens> {
    const { clientId, clientSecret } = getConfig();
    const body = new URLSearchParams({
      grant_type: "refresh_token",
      refresh_token: refreshToken,
      client_id: clientId,
      client_secret: clientSecret,
    });
    const res = await fetch("https://www.linkedin.com/oauth/v2/accessToken", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: body.toString(),
    });
    if (!res.ok) {
      const err = await res.text();
      throw new Error(`LinkedIn token refresh failed: ${res.status} ${err}`);
    }
    const data = (await res.json()) as { access_token: string; refresh_token?: string; expires_in?: number };
    const expiresIn = data.expires_in ?? 0;
    const tokenExpiresAt = expiresIn > 0 ? new Date(Date.now() + expiresIn * 1000) : undefined;
    return {
      accessToken: data.access_token,
      refreshToken: data.refresh_token ?? null,
      expiresIn,
      tokenExpiresAt,
    };
  },

  async revokeAccess(accessToken: string): Promise<void> {
    const { clientId, clientSecret } = getConfig();
    const body = new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      token: accessToken,
    });
    const res = await fetch("https://www.linkedin.com/oauth/v2/revoke", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: body.toString(),
    });
    if (!res.ok) {
      const t = await res.text().catch(() => "");
      console.warn("LinkedIn revokeAccess:", res.status, t.slice(0, 200));
    }
  },

  async publishPost(connection: ConnectionForAdapter, content: PublishPayload): Promise<PublishResult> {
    const personId = connection.platformUserId;
    if (!personId || personId === "unknown") throw new Error("LinkedIn user ID not found");
    const meta =
      connection.metadata && typeof connection.metadata === "object"
        ? (connection.metadata as Record<string, unknown>)
        : {};
    const urnRaw = typeof meta.linkedinPostingAuthor === "string" ? meta.linkedinPostingAuthor.trim() : "";
    let authorUrn: string;
    if (/^urn:li:(person|organization):\d+$/.test(urnRaw)) {
      authorUrn = urnRaw;
    } else {
      authorUrn = `urn:li:person:${personId}`;
    }

    let contentUrn: string | undefined;
    const mediaUrl = content.imageUrl ?? content.videoUrl;
    if (mediaUrl) {
      const mediaRes = await fetch(mediaUrl);
      if (!mediaRes.ok) throw new Error(`Failed to fetch media: ${mediaRes.status}`);
      const mediaBuf = await mediaRes.arrayBuffer();
      const uploadRes = await fetch(`${LINKEDIN_API}/rest/images?action=upload`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${connection.accessToken}`,
          "LinkedIn-Version": LINKEDIN_VERSION,
          "X-Restli-Protocol-Version": "2.0.0",
          "Content-Type": "application/octet-stream",
        },
        body: mediaBuf,
      });
      if (uploadRes.ok) {
        const uploadData = (await uploadRes.json()) as { value?: { image?: string } };
        contentUrn = uploadData.value?.image;
      }
    }
    const postBody: Record<string, unknown> = {
      author: authorUrn,
      commentary: content.caption.slice(0, 3000),
      visibility: "PUBLIC",
      lifecycleState: "PUBLISHED",
    };
    if (contentUrn) {
      postBody.content = { contentEntities: [{ entity: contentUrn }] };
    }
    const res = await fetch(`${LINKEDIN_API}/rest/posts`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${connection.accessToken}`,
        "LinkedIn-Version": LINKEDIN_VERSION,
        "X-Restli-Protocol-Version": "2.0.0",
      },
      body: JSON.stringify(postBody),
    });
    if (!res.ok) {
      const err = await res.text();
      throw new Error(`LinkedIn post failed: ${res.status} ${err}`);
    }
    const data = (await res.json()) as { id?: string };
    const id = data.id ?? "";
    return { platformPostId: id, platformPostUrl: id ? `https://www.linkedin.com/feed/update/${id}` : undefined };
  },

  async deletePost(connection: ConnectionForAdapter, platformPostId: string): Promise<void> {
    const res = await fetch(`${LINKEDIN_API}/rest/posts/${platformPostId}`, {
      method: "DELETE",
      headers: {
        Authorization: `Bearer ${connection.accessToken}`,
        "LinkedIn-Version": LINKEDIN_VERSION,
        "X-Restli-Protocol-Version": "2.0.0",
      },
    });
    if (!res.ok && res.status !== 404) {
      const err = await res.text();
      throw new Error(`LinkedIn delete failed: ${res.status} ${err}`);
    }
  },

  async getPostInsights(connection: ConnectionForAdapter, platformPostId: string): Promise<PostInsights> {
    const encodedUrn = encodeURIComponent(platformPostId);
    const res = await fetch(
      `${LINKEDIN_API}/rest/socialActions/${encodedUrn}`,
      {
        headers: {
          Authorization: `Bearer ${connection.accessToken}`,
          "LinkedIn-Version": LINKEDIN_VERSION,
          "X-Restli-Protocol-Version": "2.0.0",
        },
      }
    );
    if (!res.ok) return { platformPostId, fetchedAt: new Date() };
    const data = (await res.json()) as {
      likesSummary?: { totalLikes?: number };
      commentsSummary?: { totalFirstLevelComments?: number };
    };
    const likes = data.likesSummary?.totalLikes ?? 0;
    const comments = data.commentsSummary?.totalFirstLevelComments ?? 0;
    return {
      platformPostId,
      likes,
      comments,
      engagement: likes + comments,
      fetchedAt: new Date(),
    };
  },

  async getAccountInsights(connection: ConnectionForAdapter, dateRange: DateRange): Promise<AccountInsights> {
    const personUrn = `urn:li:person:${connection.platformUserId}`;
    const encodedUrn = encodeURIComponent(personUrn);
    const res = await fetch(
      `${LINKEDIN_API}/rest/networkSizes/${encodedUrn}?edgeType=FIRST_DEGREE`,
      {
        headers: {
          Authorization: `Bearer ${connection.accessToken}`,
          "LinkedIn-Version": LINKEDIN_VERSION,
          "X-Restli-Protocol-Version": "2.0.0",
        },
      }
    );
    let followers: number | undefined;
    if (res.ok) {
      const data = (await res.json()) as { firstDegreeSize?: number };
      followers = data.firstDegreeSize;
    }
    return {
      platformUserId: connection.platformUserId,
      followers,
      dateRange,
      fetchedAt: new Date(),
    };
  },
};
