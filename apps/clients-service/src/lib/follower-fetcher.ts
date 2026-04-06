/**
 * Lightweight public profile follower count fetcher.
 * Best-effort extraction from public HTML / meta tags with 5s timeouts.
 * Falls back gracefully — returns null when extraction fails.
 */

import { CANONICAL_SITE_ORIGIN } from "@sabuji/shared";

const FETCH_TIMEOUT = 5000;

const USER_AGENT = `Mozilla/5.0 (compatible; SabujiBot/2.0; +${CANONICAL_SITE_ORIGIN})`;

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
        "User-Agent": USER_AGENT,
        Accept: "text/html,application/xhtml+xml",
        "Accept-Language": "en-US,en;q=0.9",
      },
      redirect: "follow",
      signal: AbortSignal.timeout(FETCH_TIMEOUT),
    });
    if (!res.ok) return null;
    return await res.text();
  } catch {
    return null;
  }
}

async function fetchInstagramFollowers(handle: string): Promise<number | null> {
  const url = `https://www.instagram.com/${handle.replace(/^@/, "")}/`;
  const html = await fetchHtml(url);
  if (!html) return null;

  // meta description: "123K Followers, 456 Following, 78 Posts"
  const metaDesc = html.match(/<meta[^>]+(?:name|property)=["'](?:description|og:description)["'][^>]+content=["']([^"']*)["']/i);
  if (metaDesc) {
    const fm = metaDesc[1].match(/([\d.,]+[KkMmBb]?)\s*Followers/i);
    if (fm) return parseFollowerCount(fm[1]);
  }

  // JSON-LD / shared data edge_followed_by
  const edgeMatch = html.match(/"edge_followed_by"\s*:\s*\{\s*"count"\s*:\s*(\d+)/);
  if (edgeMatch) return parseInt(edgeMatch[1], 10) || null;

  // interactionStatistic userInteractionCount
  const interactionMatch = html.match(/"userInteractionCount"\s*:\s*"?(\d+)"?/);
  if (interactionMatch) return parseInt(interactionMatch[1], 10) || null;

  return null;
}

async function fetchTwitterFollowers(handle: string): Promise<number | null> {
  const cleanHandle = handle.replace(/^@/, "");
  const url = `https://x.com/${cleanHandle}`;
  const html = await fetchHtml(url);
  if (!html) return null;

  // og:description often contains "123 Followers"
  const ogDesc = html.match(/<meta[^>]+(?:property|name)=["']og:description["'][^>]+content=["']([^"']*)["']/i);
  if (ogDesc) {
    const fm = ogDesc[1].match(/([\d.,]+[KkMmBb]?)\s*Followers/i);
    if (fm) return parseFollowerCount(fm[1]);
  }

  // data attribute
  const dataAttr = html.match(/data-followers-count=["'](\d+)["']/);
  if (dataAttr) return parseInt(dataAttr[1], 10) || null;

  return null;
}

async function fetchYouTubeFollowers(handle: string): Promise<number | null> {
  const cleanHandle = handle.replace(/^@/, "");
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

const PLATFORM_FETCHERS: Record<string, (handle: string) => Promise<number | null>> = {
  instagram: fetchInstagramFollowers,
  twitter: fetchTwitterFollowers,
  youtube: fetchYouTubeFollowers,
  tiktok: fetchTikTokFollowers,
  facebook: fetchFacebookFollowers,
};

/**
 * Fetch follower counts for a list of social handles.
 * Best-effort: returns null for any platform that fails or is unsupported.
 */
export async function fetchFollowerCounts(
  handles: Array<{ platform: string; handle: string; profileUrl?: string }>
): Promise<FollowerResult[]> {
  const results = await Promise.allSettled(
    handles.map(async (h) => {
      const fetcher = PLATFORM_FETCHERS[h.platform.toLowerCase()];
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

  return results.map((r, i) =>
    r.status === "fulfilled"
      ? r.value
      : { platform: handles[i].platform, handle: handles[i].handle, followers: null, profileUrl: handles[i].profileUrl ?? "" }
  );
}
