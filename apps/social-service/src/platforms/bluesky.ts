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

const BLUESKY_SERVICE = process.env.BLUESKY_SERVICE ?? "https://bsky.social";

export const blueskyAdapter: PlatformAdapter = {
  platform: "bluesky",

  // Bluesky uses app passwords, not OAuth. This returns a custom scheme URL
  // that the frontend intercepts to show a credential form.
  getAuthUrl(state: string, _scopes: string[], redirectUri: string): string {
    const params = new URLSearchParams({
      service: BLUESKY_SERVICE,
      state,
      redirect_uri: redirectUri,
    });
    return `sabuji://bluesky/login?${params}`;
  },

  // Bluesky has no OAuth; credentials (identifier::appPassword) are passed via the
  // state parameter to fit the PlatformAdapter interface. Use app passwords, not
  // the account's primary password.
  async exchangeCode(_code: string, _redirectUri: string, state?: string): Promise<OAuthTokens> {
    if (!state || !state.includes("::")) {
      throw new Error("Bluesky exchangeCode requires identifier::password in state");
    }
    const separatorIdx = state.indexOf("::");
    const identifier = state.slice(0, separatorIdx);
    const password = state.slice(separatorIdx + 2);

    const res = await fetch(`${BLUESKY_SERVICE}/xrpc/com.atproto.server.createSession`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ identifier, password }),
      signal: AbortSignal.timeout(30_000),
    });
    if (!res.ok) {
      const err = await res.text();
      throw new Error(`Bluesky createSession failed: ${res.status} ${err}`);
    }
    const data = (await res.json()) as {
      accessJwt: string;
      refreshJwt: string;
      did: string;
      handle?: string;
    };
    return {
      accessToken: data.accessJwt,
      refreshToken: data.refreshJwt,
      platformUserId: data.did,
      accountHandle: data.handle,
    };
  },

  async refreshAccessToken(refreshToken: string): Promise<OAuthTokens> {
    const res = await fetch(`${BLUESKY_SERVICE}/xrpc/com.atproto.server.refreshSession`, {
      method: "POST",
      headers: { Authorization: `Bearer ${refreshToken}` },
      signal: AbortSignal.timeout(30_000),
    });
    if (!res.ok) {
      const err = await res.text();
      throw new Error(`Bluesky refreshSession failed: ${res.status} ${err}`);
    }
    const data = (await res.json()) as { accessJwt: string; refreshJwt: string };
    return {
      accessToken: data.accessJwt,
      refreshToken: data.refreshJwt,
    };
  },

  async publishPost(connection: ConnectionForAdapter, content: PublishPayload): Promise<PublishResult> {
    const did = connection.platformUserId;
    if (!did) throw new Error("Bluesky DID not found");

    const text = content.caption.slice(0, 300);

    const record: Record<string, unknown> = {
      $type: "app.bsky.feed.post",
      text,
      createdAt: new Date().toISOString(),
    };

    const isVideo = !!(content.videoUrl && !content.imageUrl);
    const mediaUrl = isVideo ? content.videoUrl : content.imageUrl;
    if (mediaUrl) {
      const mediaRes = await fetch(mediaUrl, { signal: AbortSignal.timeout(30_000) });
      if (!mediaRes.ok) throw new Error(`Failed to fetch media: ${mediaRes.status}`);
      const mediaBuf = await mediaRes.arrayBuffer();
      const contentType = mediaRes.headers.get("content-type") ?? (isVideo ? "video/mp4" : "image/jpeg");

      const uploadRes = await fetch(`${BLUESKY_SERVICE}/xrpc/com.atproto.repo.uploadBlob`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${connection.accessToken}`,
          "Content-Type": contentType,
        },
        body: mediaBuf,
        signal: AbortSignal.timeout(30_000),
      });
      if (!uploadRes.ok) {
        const err = await uploadRes.text();
        throw new Error(`Bluesky blob upload failed: ${uploadRes.status} ${err}`);
      }
      const uploadData = (await uploadRes.json()) as { blob: { ref: { $link: string }; mimeType: string; size: number } };

      if (isVideo) {
        record.embed = {
          $type: "app.bsky.embed.video",
          video: uploadData.blob,
          alt: content.title ?? "",
        };
      } else {
        record.embed = {
          $type: "app.bsky.embed.images",
          images: [
            {
              alt: content.title ?? "",
              image: uploadData.blob,
            },
          ],
        };
      }
    }

    const res = await fetch(`${BLUESKY_SERVICE}/xrpc/com.atproto.repo.createRecord`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${connection.accessToken}`,
      },
      body: JSON.stringify({
        repo: did,
        collection: "app.bsky.feed.post",
        record,
      }),
      signal: AbortSignal.timeout(30_000),
    });
    if (!res.ok) {
      const err = await res.text();
      throw new Error(`Bluesky post failed: ${res.status} ${err}`);
    }
    const data = (await res.json()) as { uri: string; cid: string };
    if (!data.uri || !data.cid) throw new Error("Bluesky createRecord returned invalid response");
    const rkey = data.uri.split("/").pop() ?? "";
    const handle = connection.accountHandle || did;
    return {
      platformPostId: data.uri,
      platformPostUrl: `https://bsky.app/profile/${handle}/post/${rkey}`,
    };
  },

  async deletePost(connection: ConnectionForAdapter, platformPostId: string): Promise<void> {
    const did = connection.platformUserId;
    if (!did) throw new Error("Bluesky DID required");
    const rkey = platformPostId.split("/").pop() ?? "";
    const res = await fetch(`${BLUESKY_SERVICE}/xrpc/com.atproto.repo.deleteRecord`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${connection.accessToken}`,
      },
      body: JSON.stringify({
        repo: did,
        collection: "app.bsky.feed.post",
        rkey,
      }),
      signal: AbortSignal.timeout(30_000),
    });
    if (!res.ok && res.status !== 404) {
      const err = await res.text();
      throw new Error(`Bluesky delete failed: ${res.status} ${err}`);
    }
  },

  async getPostInsights(connection: ConnectionForAdapter, platformPostId: string): Promise<PostInsights> {
    const params = new URLSearchParams({ uri: platformPostId, depth: "0" });
    const res = await fetch(`${BLUESKY_SERVICE}/xrpc/app.bsky.feed.getPostThread?${params}`, {
      headers: { Authorization: `Bearer ${connection.accessToken}` },
      signal: AbortSignal.timeout(30_000),
    });
    if (!res.ok) return { platformPostId, fetchedAt: new Date() };

    const data = (await res.json()) as {
      thread?: {
        post?: {
          likeCount?: number;
          repostCount?: number;
          replyCount?: number;
        };
      };
    };
    const post = data.thread?.post ?? {};
    const likes = post.likeCount ?? 0;
    const shares = post.repostCount ?? 0;
    const comments = post.replyCount ?? 0;

    return {
      platformPostId,
      likes,
      shares,
      comments,
      engagement: likes + shares + comments,
      fetchedAt: new Date(),
    };
  },

  async getAccountInsights(connection: ConnectionForAdapter, dateRange: DateRange): Promise<AccountInsights> {
    const did = connection.platformUserId;
    const params = new URLSearchParams({ actor: did });
    const res = await fetch(`${BLUESKY_SERVICE}/xrpc/app.bsky.actor.getProfile?${params}`, {
      headers: { Authorization: `Bearer ${connection.accessToken}` },
      signal: AbortSignal.timeout(30_000),
    });
    if (!res.ok) {
      return { platformUserId: did, dateRange, fetchedAt: new Date() };
    }
    const data = (await res.json()) as {
      followersCount?: number;
      followsCount?: number;
      postsCount?: number;
    };

    return {
      platformUserId: did,
      followers: data.followersCount,
      impressions: undefined,
      dateRange,
      fetchedAt: new Date(),
    };
  },
};
