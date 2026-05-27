/**
 * Fetch a public URL and extract social profile links (same heuristics as pulse check).
 * Used for onboarding preview before a client exists.
 */

import { fetchFollowerCounts } from "./follower-fetcher";
import { validateExternalUrlWithDns } from "./url-validator";
import { CRAWL_UA } from "./crawl-ua";

export function normalizeUrl(url: string): string {
  let u = url.trim();
  if (!/^https?:\/\//i.test(u)) u = "https://" + u;
  try {
    const parsed = new URL(u);
    return parsed.origin + (parsed.pathname === "/" ? "" : parsed.pathname);
  } catch {
    return u;
  }
}

interface ExtractedMeta {
  socialLinks: string[];
}

function extractSocialLinksFromHtml(html: string): ExtractedMeta {
  const result: ExtractedMeta = { socialLinks: [] };
  const socialPatterns = [
    /https?:\/\/(?:www\.)?instagram\.com\/[a-zA-Z0-9_.]+/gi,
    /https?:\/\/(?:www\.)?facebook\.com\/[a-zA-Z0-9_.]+/gi,
    /https?:\/\/(?:www\.)?linkedin\.com\/(?:company|in)\/[a-zA-Z0-9_-]+/gi,
    /https?:\/\/(?:www\.)?(?:twitter|x)\.com\/[a-zA-Z0-9_]+/gi,
    /https?:\/\/(?:www\.)?tiktok\.com\/@[a-zA-Z0-9_.]+/gi,
    /https?:\/\/(?:www\.)?youtube\.com\/(?:@|channel\/|c\/)[a-zA-Z0-9_-]+/gi,
  ];
  const seen = new Set<string>();
  for (const pat of socialPatterns) {
    const matches = html.match(pat) || [];
    for (const m of matches) {
      const lower = m.toLowerCase();
      if (!seen.has(lower)) {
        seen.add(lower);
        result.socialLinks.push(m);
      }
    }
  }
  return result;
}

export function platformFromUrl(url: string): string | null {
  const lower = url.toLowerCase();
  if (lower.includes("instagram.com")) return "instagram";
  if (lower.includes("facebook.com")) return "facebook";
  if (lower.includes("linkedin.com")) return "linkedin";
  if (lower.includes("twitter.com") || lower.includes("x.com")) return "twitter";
  if (lower.includes("tiktok.com")) return "tiktok";
  if (lower.includes("youtube.com")) return "youtube";
  return null;
}

export function handleFromUrl(url: string): string | null {
  const match = url.match(/(?:instagram|facebook|tiktok)\.com\/(@?[a-zA-Z0-9_.]+)/i) ||
    url.match(/(?:twitter|x)\.com\/(@?[a-zA-Z0-9_]+)/i) ||
    url.match(/linkedin\.com\/(?:company|in)\/([a-zA-Z0-9_-]+)/i) ||
    url.match(/youtube\.com\/(?:@|channel\/|c\/)([a-zA-Z0-9_-]+)/i);
  return match ? match[1] : null;
}

export type PreviewSocialHandle = { platform: string; handle: string; profileUrl: string; followers?: number | null };

/** Returns handles keyed by platform id (instagram, facebook, …) for form prefilling. */
export async function fetchSocialHandlesFromWebsiteUrl(rawUrl: string): Promise<{
  handles: PreviewSocialHandle[];
  byPlatform: Record<string, string>;
  followerCounts: Record<string, number | null>;
}> {
  const url = normalizeUrl(rawUrl);
  const urlCheck = await validateExternalUrlWithDns(url);
  if (!urlCheck.valid) {
    throw new Error(urlCheck.error ?? "URL is not reachable or points to a private network");
  }
  const response = await fetch(url, {
    method: "GET",
    headers: { "User-Agent": CRAWL_UA },
    redirect: "follow",
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) {
    if (response.status === 403) {
      throw new Error("This website blocks automated access. Please proceed to manually enter social handles.");
    }
    if (response.status === 404) {
      throw new Error("Website page not found. Please check the URL and try again.");
    }
    if (response.status >= 500) {
      throw new Error("Website is temporarily unavailable. Please try again later or enter social handles manually.");
    }
    throw new Error(`Website returned HTTP ${response.status}. Please proceed to manually enter social handles.`);
  }
  const html = await response.text();
  const meta = extractSocialLinksFromHtml(html);
  const handles: PreviewSocialHandle[] = [];
  const byPlatform: Record<string, string> = {};
  for (const socialUrl of meta.socialLinks) {
    const platform = platformFromUrl(socialUrl);
    const handle = handleFromUrl(socialUrl);
    if (platform && handle) {
      const clean = handle.replace(/^@/, "");
      handles.push({ platform, handle: clean, profileUrl: socialUrl });
      if (!byPlatform[platform]) byPlatform[platform] = clean;
    }
  }

  // Best-effort follower count fetching
  const followerCounts: Record<string, number | null> = {};
  if (handles.length > 0) {
    try {
      const results = await fetchFollowerCounts(handles);
      for (const r of results) {
        followerCounts[r.platform] = r.followers;
        const h = handles.find((x) => x.platform === r.platform);
        if (h) h.followers = r.followers;
      }
    } catch {
      // Fail silently — follower counts are a bonus
    }
  }

  return { handles, byPlatform, followerCounts };
}
