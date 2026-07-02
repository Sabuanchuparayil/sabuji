import crypto from "crypto";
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

const TWITTER_API = "https://api.twitter.com";
const X_API = "https://api.x.com";
const DEFAULT_TWITTER_SCOPES = "tweet.read tweet.write users.read offline.access media.write";

function getConfig() {
  const clientId = process.env.TWITTER_CLIENT_ID?.trim() ?? "";
  const clientSecret = process.env.TWITTER_CLIENT_SECRET?.trim() ?? "";
  if (!clientId || !clientSecret) {
    throw new Error("TWITTER_CLIENT_ID and TWITTER_CLIENT_SECRET must be set for Twitter adapter");
  }
  return { clientId, clientSecret };
}

function base64UrlEncode(buf: Buffer): string {
  return buf.toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function generateCodeVerifier(): string {
  return base64UrlEncode(crypto.randomBytes(32));
}

function generateCodeChallenge(verifier: string): string {
  return base64UrlEncode(crypto.createHash("sha256").update(verifier).digest());
}

export const twitterAdapter: PlatformAdapter = {
  platform: "twitter",

  isConfigured(): boolean {
    return !!(process.env.TWITTER_CLIENT_ID?.trim() && process.env.TWITTER_CLIENT_SECRET?.trim());
  },

  getAuthUrl(state: string, scopes: string[], redirectUri: string): string {
    const { clientId } = getConfig();
    const scope = scopes.length > 0 ? scopes.join(" ") : DEFAULT_TWITTER_SCOPES;
    const verifier = generateCodeVerifier();
    const challenge = generateCodeChallenge(verifier);
    const stateWithVerifier = `${state}::${verifier}`;
    const params = new URLSearchParams({
      response_type: "code",
      client_id: clientId,
      redirect_uri: redirectUri,
      scope,
      state: stateWithVerifier,
      code_challenge: challenge,
      code_challenge_method: "S256",
    });
    return `${TWITTER_API}/2/oauth2/authorize?${params}`;
  },

  async exchangeCode(code: string, redirectUri: string, state?: string): Promise<OAuthTokens> {
    const { clientId, clientSecret } = getConfig();
    let codeVerifier = "";
    if (state && state.includes("::")) {
      const idx = state.lastIndexOf("::");
      codeVerifier = state.slice(idx + 2) ?? "";
    }
    if (!codeVerifier) throw new Error("code_verifier not found in state");
    const body = new URLSearchParams({
      code,
      grant_type: "authorization_code",
      redirect_uri: redirectUri,
      code_verifier: codeVerifier,
    });
    const auth = Buffer.from(`${clientId}:${clientSecret}`).toString("base64");
    const res = await fetch(`${TWITTER_API}/2/oauth2/token`, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        Authorization: `Basic ${auth}`,
      },
      body: body.toString(),
    });
    if (!res.ok) {
      const err = await res.text();
      throw new Error(`Twitter token exchange failed: ${res.status} ${err}`);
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
    });
    const auth = Buffer.from(`${clientId}:${clientSecret}`).toString("base64");
    const res = await fetch(`${TWITTER_API}/2/oauth2/token`, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        Authorization: `Basic ${auth}`,
      },
      body: body.toString(),
    });
    if (!res.ok) {
      const err = await res.text();
      throw new Error(`Twitter token refresh failed: ${res.status} ${err}`);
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

  async publishPost(connection: ConnectionForAdapter, content: PublishPayload): Promise<PublishResult> {
    let mediaId: string | undefined;
    const mediaUrl = content.imageUrl ?? content.videoUrl;
    const warnings: string[] = [];
    if (mediaUrl) {
      try {
        const mediaRes = await fetch(mediaUrl);
        if (!mediaRes.ok) throw new Error(`Fetch failed: ${mediaRes.status}`);
        const mediaBuf = await mediaRes.arrayBuffer();
        const isVideo = !!content.videoUrl;
        const contentType =
          mediaRes.headers.get("content-type")?.split(";")[0]?.trim() ||
          (isVideo ? "video/mp4" : "image/jpeg");
        mediaId = await uploadMediaV2(connection.accessToken, mediaBuf, {
          mediaCategory: isVideo ? "tweet_video" : "tweet_image",
          contentType,
        });
        if (!mediaId) warnings.push("X media upload returned no media ID; posted without attachment.");
      } catch (e) {
        const detail = e instanceof Error ? e.message : String(e);
        warnings.push(
          `X media upload failed (reconnect X with media.write scope if needed): ${detail.slice(0, 160)}`,
        );
      }
    }
    const text = content.caption.slice(0, 280);
    const body: { text: string; media?: { media_ids: string[] } } = { text };
    if (mediaId) body.media = { media_ids: [mediaId] };
    const res = await fetch(`${TWITTER_API}/2/tweets`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${connection.accessToken}`,
      },
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      const err = await res.text();
      throw new Error(`Twitter post failed: ${res.status} ${err}`);
    }
    const data = (await res.json()) as { data?: { id: string } };
    const id = data.data?.id ?? "";
    const out: PublishResult = {
      platformPostId: id,
      platformPostUrl: `https://x.com/i/status/${id}`,
    };
    if (warnings.length) out.warnings = warnings;
    return out;
  },

  async deletePost(connection: ConnectionForAdapter, platformPostId: string): Promise<void> {
    const res = await fetch(`${TWITTER_API}/2/tweets/${platformPostId}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${connection.accessToken}` },
    });
    if (!res.ok && res.status !== 404) {
      const err = await res.text();
      throw new Error(`Twitter delete failed: ${res.status} ${err}`);
    }
  },

  async getPostInsights(connection: ConnectionForAdapter, platformPostId: string): Promise<PostInsights> {
    const res = await fetch(`${TWITTER_API}/2/tweets/${platformPostId}?tweet.fields=public_metrics`, {
      headers: { Authorization: `Bearer ${connection.accessToken}` },
    });
    if (!res.ok) return { platformPostId, fetchedAt: new Date() };
    const data = (await res.json()) as { data?: { public_metrics?: { like_count?: number; retweet_count?: number; reply_count?: number; impression_count?: number } } };
    const m = data.data?.public_metrics ?? {};
    return {
      platformPostId,
      impressions: m.impression_count,
      engagement: (m.like_count ?? 0) + (m.retweet_count ?? 0) + (m.reply_count ?? 0),
      fetchedAt: new Date(),
    };
  },

  async getAccountInsights(connection: ConnectionForAdapter, dateRange: DateRange): Promise<AccountInsights> {
    const res = await fetch(`${TWITTER_API}/2/users/me?user.fields=public_metrics`, {
      headers: { Authorization: `Bearer ${connection.accessToken}` },
    });
    if (!res.ok) return { platformUserId: connection.platformUserId, dateRange, fetchedAt: new Date() };
    const data = (await res.json()) as { data?: { public_metrics?: { followers_count?: number; tweet_count?: number } } };
    const m = data.data?.public_metrics ?? {};
    return {
      platformUserId: connection.platformUserId,
      followers: m.followers_count,
      impressions: m.tweet_count,
      dateRange,
      fetchedAt: new Date(),
    };
  },

  async revokeAccess(accessToken: string): Promise<void> {
    const { clientId } = getConfig();
    const body = new URLSearchParams({
      client_id: clientId,
      token: accessToken,
      token_type_hint: "access_token",
    });
    const res = await fetch(`${TWITTER_API}/2/oauth2/revoke`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: body.toString(),
    });
    if (!res.ok) {
      const t = await res.text().catch(() => "");
      console.warn("Twitter revokeAccess:", res.status, t.slice(0, 200));
    }
  },
};

const MEDIA_CHUNK_BYTES = 5 * 1024 * 1024;

async function uploadMediaV2(
  accessToken: string,
  mediaBuf: ArrayBuffer,
  opts: { mediaCategory: "tweet_image" | "tweet_video"; contentType: string },
): Promise<string | undefined> {
  const bytes = Buffer.from(mediaBuf);
  const totalBytes = bytes.length;
  if (totalBytes === 0) throw new Error("Empty media buffer");

  const initRes = await fetch(`${X_API}/2/media/upload/initialize`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      media_type: opts.contentType,
      total_bytes: totalBytes,
      media_category: opts.mediaCategory,
    }),
  });
  if (!initRes.ok) {
    throw new Error(`Initialize failed: ${initRes.status} ${(await initRes.text()).slice(0, 200)}`);
  }
  const initData = (await initRes.json()) as { data?: { id?: string } };
  const mediaId = initData.data?.id;
  if (!mediaId) throw new Error("Initialize response missing media id");

  let segmentIndex = 0;
  for (let offset = 0; offset < totalBytes; offset += MEDIA_CHUNK_BYTES) {
    const chunk = bytes.subarray(offset, Math.min(offset + MEDIA_CHUNK_BYTES, totalBytes));
    const form = new FormData();
    form.append("media", new Blob([chunk], { type: opts.contentType }), "media");
    form.append("segment_index", String(segmentIndex));
    const appendRes = await fetch(`${X_API}/2/media/upload/${mediaId}/append`, {
      method: "POST",
      headers: { Authorization: `Bearer ${accessToken}` },
      body: form,
    });
    if (!appendRes.ok) {
      throw new Error(`Append chunk ${segmentIndex} failed: ${appendRes.status} ${(await appendRes.text()).slice(0, 200)}`);
    }
    segmentIndex++;
  }

  const finalizeRes = await fetch(`${X_API}/2/media/upload/${mediaId}/finalize`, {
    method: "POST",
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!finalizeRes.ok) {
    throw new Error(`Finalize failed: ${finalizeRes.status} ${(await finalizeRes.text()).slice(0, 200)}`);
  }
  const finalizeData = (await finalizeRes.json()) as {
    data?: { id?: string; processing_info?: { state?: string; check_after_secs?: number } };
  };

  let processing = finalizeData.data?.processing_info;
  while (processing && (processing.state === "pending" || processing.state === "in_progress")) {
    const waitMs = Math.max(1, processing.check_after_secs ?? 2) * 1000;
    await new Promise((resolve) => setTimeout(resolve, waitMs));
    const statusRes = await fetch(`${X_API}/2/media/upload?media_id=${encodeURIComponent(mediaId)}`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (!statusRes.ok) break;
    const statusData = (await statusRes.json()) as {
      data?: { processing_info?: { state?: string; check_after_secs?: number } };
    };
    processing = statusData.data?.processing_info;
    if (processing?.state === "failed") throw new Error("Media processing failed on X");
  }

  return finalizeData.data?.id ?? mediaId;
}
