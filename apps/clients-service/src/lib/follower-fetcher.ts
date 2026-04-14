/**
 * Follower count fetcher — multi-strategy:
 *  1. Connected-account API (Instagram Graph, YouTube Data, etc.) — most reliable
 *  2. Platform API keys from admin settings (YouTube Data API key)
 *  3. Public HTML scraping (last resort, frequently blocked by platforms)
 */

import { prisma } from "./db";
import { resolveSetting } from "./platform-settings";

const FETCH_TIMEOUT = 8000;

const BROWSER_UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36";

export interface FollowerResult {
  platform: string;
  handle: string;
  followers: number | null;
  profileUrl: string;
}

function parseFollowerCount(raw: string): number | null {
  if (!raw) return null;
  const cleaned = raw.replace(/[,\s]/g, "").trim();

  const suffixMatch = cleaned.match(/^([\d.]+)\s*([KkMmBb])/);
  if (suffixMatch) {
    const num = parseFloat(suffixMatch[1]);
    const suffix = suffixMatch[2].toUpperCase();
    const multipliers: Record<string, number> = { K: 1_000, M: 1_000_000, B: 1_000_000_000 };
    const result = Math.round(num * (multipliers[suffix] ?? 1));
    return result > 0 ? result : null;
  }

  const plain = parseInt(cleaned, 10);
  return Number.isFinite(plain) && plain > 0 ? plain : null;
}

async function fetchHtml(url: string): Promise<string | null> {
  try {
    const res = await fetch(url, {
      method: "GET",
      headers: {
        "User-Agent": BROWSER_UA,
        Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "Accept-Language": "en-US,en;q=0.9",
        "Sec-Fetch-Mode": "navigate",
        "Sec-Fetch-Site": "none",
        "Sec-Fetch-Dest": "document",
        "Cache-Control": "no-cache",
      },
      redirect: "follow",
      signal: AbortSignal.timeout(FETCH_TIMEOUT),
    });
    if (!res.ok) {
      console.warn(`[follower-fetcher] HTTP ${res.status} for ${url}`);
      return null;
    }
    return await res.text();
  } catch (err) {
    console.warn(`[follower-fetcher] Fetch failed for ${url}:`, err instanceof Error ? err.message : err);
    return null;
  }
}

async function fetchInstagramFollowers(handle: string): Promise<number | null> {
  const cleanHandle = handle.replace(/^@/, "");

  // Strategy 1: web profile info endpoint (most reliable public method)
  try {
    const apiUrl = `https://www.instagram.com/api/v1/users/web_profile_info/?username=${encodeURIComponent(cleanHandle)}`;
    const res = await fetch(apiUrl, {
      headers: {
        "User-Agent": BROWSER_UA,
        "X-IG-App-ID": "936619743392459",
        Accept: "*/*",
        "Accept-Language": "en-US,en;q=0.9",
      },
      signal: AbortSignal.timeout(FETCH_TIMEOUT),
    });
    if (res.ok) {
      const data = await res.json();
      const count = data?.data?.user?.edge_followed_by?.count ?? data?.data?.user?.follower_count;
      if (typeof count === "number" && count > 0) return count;
    }
  } catch (err) {
    console.warn(`[follower-fetcher] Instagram API failed for @${cleanHandle}:`, err instanceof Error ? err.message : err);
  }

  // Strategy 2: public profile page HTML parsing
  const url = `https://www.instagram.com/${cleanHandle}/`;
  const html = await fetchHtml(url);
  if (html) {
    // follower_count in embedded JSON (newer IG pages)
    const followerCountMatch = html.match(/"follower_count"\s*:\s*(\d+)/);
    if (followerCountMatch) return parseInt(followerCountMatch[1], 10) || null;

    // edge_followed_by in shared data
    const edgeMatch = html.match(/"edge_followed_by"\s*:\s*\{\s*"count"\s*:\s*(\d+)/);
    if (edgeMatch) return parseInt(edgeMatch[1], 10) || null;

    // interactionStatistic / userInteractionCount (schema.org)
    const interactionMatch = html.match(/"userInteractionCount"\s*:\s*"?(\d+)"?/);
    if (interactionMatch) return parseInt(interactionMatch[1], 10) || null;

    // meta description: "123K Followers, 456 Following, 78 Posts"
    const metaDesc = html.match(/<meta[^>]+(?:name|property)=["'](?:description|og:description)["'][^>]+content=["']([^"']*)["']/i);
    if (metaDesc) {
      const fm = metaDesc[1].match(/([\d.,]+[KkMmBb]?)\s*Followers/i);
      if (fm) return parseFollowerCount(fm[1]);
    }
  }

  return null;
}

async function fetchTwitterFollowers(handle: string): Promise<number | null> {
  const cleanHandle = handle.replace(/^@/, "");

  // Try nitter instances (public Twitter mirrors, less likely to block)
  for (const nitterHost of ["nitter.net", "nitter.privacydev.net"]) {
    try {
      const nitterUrl = `https://${nitterHost}/${cleanHandle}`;
      const html = await fetchHtml(nitterUrl);
      if (html) {
        const fm = html.match(/([\d.,]+[KkMmBb]?)\s*Followers/i);
        if (fm) return parseFollowerCount(fm[1]);
        const statMatch = html.match(/followers.*?([\d.,]+[KkMmBb]?)/i);
        if (statMatch) return parseFollowerCount(statMatch[1]);
      }
    } catch { /* try next */ }
  }

  // Fallback: try x.com directly (usually blocked but worth a try)
  const url = `https://x.com/${cleanHandle}`;
  const html = await fetchHtml(url);
  if (html) {
    const ogDesc = html.match(/<meta[^>]+(?:property|name)=["']og:description["'][^>]+content=["']([^"']*)["']/i);
    if (ogDesc) {
      const fm = ogDesc[1].match(/([\d.,]+[KkMmBb]?)\s*Followers/i);
      if (fm) return parseFollowerCount(fm[1]);
    }
    const dataAttr = html.match(/data-followers-count=["'](\d+)["']/);
    if (dataAttr) return parseInt(dataAttr[1], 10) || null;
  }

  return null;
}

async function fetchYouTubeFollowers(handle: string): Promise<number | null> {
  const cleanHandle = handle.replace(/^@/, "");

  // Try YouTube Data API first if key is available (platform admin settings → env)
  const ytKey = (await resolveSetting("YOUTUBE_DATA_API_KEY"))?.trim();
  if (ytKey) {
    try {
      const searchUrl = `https://www.googleapis.com/youtube/v3/channels?part=statistics&forHandle=${encodeURIComponent(cleanHandle)}&key=${ytKey}`;
      const res = await fetch(searchUrl, { signal: AbortSignal.timeout(FETCH_TIMEOUT) });
      if (res.ok) {
        const data = await res.json();
        const subs = parseInt(data?.items?.[0]?.statistics?.subscriberCount ?? "", 10);
        if (Number.isFinite(subs) && subs > 0) return subs;
      }
    } catch (err) { console.warn(`[follower-fetcher] YouTube API failed for @${cleanHandle}:`, err instanceof Error ? err.message : err); }
  }

  const url = `https://www.youtube.com/@${cleanHandle}`;
  const html = await fetchHtml(url);
  if (!html) return null;

  // subscriberCountText in ytInitialData
  const subMatch = html.match(/"subscriberCountText"\s*:\s*\{\s*"simpleText"\s*:\s*"([^"]+)"/);
  if (subMatch) {
    const fm = subMatch[1].match(/([\d.,]+[KkMmBb]?)\s*subscriber/i);
    if (fm) return parseFollowerCount(fm[1]);
  }

  // og:description "... subscribers"
  const ogDesc = html.match(/<meta[^>]+(?:property|name)=["']og:description["'][^>]+content=["']([^"']*)["']/i);
  if (ogDesc) {
    const fm = ogDesc[1].match(/([\d.,]+[KkMmBb]?)\s*subscriber/i);
    if (fm) return parseFollowerCount(fm[1]);
  }

  return null;
}

async function fetchTikTokFollowers(handle: string): Promise<number | null> {
  const cleanHandle = handle.replace(/^@/, "");
  const url = `https://www.tiktok.com/@${cleanHandle}`;
  const html = await fetchHtml(url);
  if (!html) return null;

  // meta description: "123.4K Followers"
  const metaDesc = html.match(/<meta[^>]+(?:name|property)=["'](?:description|og:description)["'][^>]+content=["']([^"']*)["']/i);
  if (metaDesc) {
    const fm = metaDesc[1].match(/([\d.,]+[KkMmBb]?)\s*Followers/i);
    if (fm) return parseFollowerCount(fm[1]);
  }

  // stats in JSON: "followerCount":12345
  const statsMatch = html.match(/"followerCount"\s*:\s*(\d+)/);
  if (statsMatch) return parseInt(statsMatch[1], 10) || null;

  return null;
}

async function fetchFacebookFollowers(handle: string): Promise<number | null> {
  const url = `https://www.facebook.com/${handle.replace(/^@/, "")}/`;
  const html = await fetchHtml(url);
  if (!html) return null;

  // og:description or meta: "123K people like this"
  const metaDesc = html.match(/<meta[^>]+(?:name|property)=["'](?:description|og:description)["'][^>]+content=["']([^"']*)["']/i);
  if (metaDesc) {
    const likeMatch = metaDesc[1].match(/([\d.,]+[KkMmBb]?)\s*(?:people like|likes|followers)/i);
    if (likeMatch) return parseFollowerCount(likeMatch[1]);
  }

  return null;
}

async function fetchLinkedInFollowers(_handle: string): Promise<number | null> {
  // LinkedIn blocks all public scraping; only available via connected-account API
  return null;
}

const PLATFORM_FETCHERS: Record<string, (handle: string) => Promise<number | null>> = {
  instagram: fetchInstagramFollowers,
  twitter: fetchTwitterFollowers,
  x: fetchTwitterFollowers,
  youtube: fetchYouTubeFollowers,
  tiktok: fetchTikTokFollowers,
  facebook: fetchFacebookFollowers,
  linkedin: fetchLinkedInFollowers,
};

/**
 * Try to fetch follower count via connected-account OAuth tokens (reliable API calls).
 * Returns null if no connection exists or API call fails.
 */
async function fetchFollowersViaConnectedAccount(
  clientId: string,
  platform: string,
  handle: string,
): Promise<number | null> {
  const p = platform.toLowerCase();
  const normalizedHandle = handle.replace(/^@/, "").toLowerCase();

  const connections = await prisma.platformConnection.findMany({
    where: { clientId, platform: p },
    select: { accessToken: true, platformUserId: true, accountHandle: true },
  });
  if (connections.length === 0) return null;

  // Prefer the connection whose accountHandle matches the queried handle
  const exactMatch = connections.find((c) => {
    const h = (c.accountHandle ?? "").replace(/^@/, "").toLowerCase();
    return h === normalizedHandle;
  });
  const connection = exactMatch ?? (connections.length === 1 ? connections[0] : null);

  // If multiple connections exist and none match the handle, skip to avoid misattribution
  if (!connection?.accessToken) return null;

  try {
    if (p === "instagram") {
      // Instagram Graph API — /me?fields=followers_count (Business/Creator accounts)
      const res = await fetch(
        `https://graph.instagram.com/me?fields=followers_count&access_token=${connection.accessToken}`,
        { signal: AbortSignal.timeout(FETCH_TIMEOUT) },
      );
      if (res.ok) {
        const data = await res.json();
        const count = data?.followers_count;
        if (typeof count === "number" && count > 0) return count;
      }
      // Try Facebook Graph API for Instagram business accounts
      const fbRes = await fetch(
        `https://graph.facebook.com/v21.0/${connection.platformUserId}?fields=followers_count&access_token=${connection.accessToken}`,
        { signal: AbortSignal.timeout(FETCH_TIMEOUT) },
      );
      if (fbRes.ok) {
        const fbData = await fbRes.json();
        const fbCount = fbData?.followers_count;
        if (typeof fbCount === "number" && fbCount > 0) return fbCount;
      }
    } else if (p === "facebook") {
      const res = await fetch(
        `https://graph.facebook.com/v21.0/${connection.platformUserId}?fields=followers_count,fan_count&access_token=${connection.accessToken}`,
        { signal: AbortSignal.timeout(FETCH_TIMEOUT) },
      );
      if (res.ok) {
        const data = await res.json();
        const count = data?.followers_count ?? data?.fan_count;
        if (typeof count === "number" && count > 0) return count;
      }
    } else if (p === "youtube") {
      const res = await fetch(
        `https://www.googleapis.com/youtube/v3/channels?part=statistics&mine=true`,
        {
          headers: { Authorization: `Bearer ${connection.accessToken}` },
          signal: AbortSignal.timeout(FETCH_TIMEOUT),
        },
      );
      if (res.ok) {
        const data = await res.json();
        const subs = parseInt(data?.items?.[0]?.statistics?.subscriberCount ?? "", 10);
        if (Number.isFinite(subs) && subs > 0) return subs;
      }
    } else if (p === "tiktok") {
      const res = await fetch(
        "https://open.tiktokapis.com/v2/user/info/?fields=follower_count",
        {
          headers: { Authorization: `Bearer ${connection.accessToken}` },
          signal: AbortSignal.timeout(FETCH_TIMEOUT),
        },
      );
      if (res.ok) {
        const data = await res.json();
        const count = data?.data?.user?.follower_count;
        if (typeof count === "number" && count > 0) return count;
      }
    }
  } catch (err) {
    console.warn(`[follower-fetcher] Connected account API failed for ${p}/@${handle}:`, err instanceof Error ? err.message : err);
  }

  return null;
}

/**
 * Fetch follower counts for a list of social handles.
 * Strategy per handle: connected-account API → public scraping → null.
 * Pass `clientId` to enable connected-account lookups (recommended).
 */
export async function fetchFollowerCounts(
  handles: Array<{ platform: string; handle: string; profileUrl?: string }>,
  clientId?: string,
): Promise<FollowerResult[]> {
  const results = await Promise.allSettled(
    handles.map(async (h) => {
      const p = h.platform.toLowerCase();

      // 1. Try connected-account API (most reliable)
      if (clientId) {
        const apiCount = await fetchFollowersViaConnectedAccount(clientId, p, h.handle);
        if (apiCount != null) {
          return { platform: h.platform, handle: h.handle, followers: apiCount, profileUrl: h.profileUrl ?? "" };
        }
      }

      // 2. Fall back to public HTML scraping
      const fetcher = PLATFORM_FETCHERS[p];
      if (!fetcher) {
        return { platform: h.platform, handle: h.handle, followers: null, profileUrl: h.profileUrl ?? "" };
      }
      const followers = await fetcher(h.handle);
      return {
        platform: h.platform,
        handle: h.handle,
        followers,
        profileUrl: h.profileUrl ?? "",
      };
    })
  );

  const out = results.map((r, i) =>
    r.status === "fulfilled"
      ? r.value
      : { platform: handles[i].platform, handle: handles[i].handle, followers: null, profileUrl: handles[i].profileUrl ?? "" }
  );

  const ok = out.filter((r) => r.followers != null).length;
  if (ok === 0 && out.length > 0) {
    console.warn(`[follower-fetcher] 0/${out.length} platforms returned follower data: ${out.map((r) => r.platform).join(", ")}`);
  }
  return out;
}
