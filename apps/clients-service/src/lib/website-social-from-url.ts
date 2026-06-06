/**
 * Fetch a public URL and extract social profile links (same heuristics as pulse check).
 * Used for onboarding preview before a client exists.
 */

import { fetchFollowerCounts } from "./follower-fetcher";
import { validateExternalUrlWithDns } from "./url-validator";
import { safeFetch } from "@sabuji/shared/dist/safe-fetch";
import { CRAWL_UA } from "./crawl-ua";
import { extractSocialLinksFromHtml } from "./competitor-scanner";
import { discoverSocialProfilesViaWebSearch } from "./social-discovery-search";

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
  const lower = url.toLowerCase();
  if (lower.includes("instagram.com")) {
    const m = url.match(/instagram\.com\/(@?[a-zA-Z0-9_.]+)/i);
    if (!m) return null;
    const seg = m[1].replace(/^@/, "");
    if (["p", "reel", "stories", "explore", "accounts"].includes(seg.toLowerCase())) return null;
    return seg;
  }
  if (lower.includes("facebook.com")) {
    const m = url.match(/facebook\.com\/([a-zA-Z0-9.]+)/i);
    if (!m) return null;
    const seg = m[1];
    if (["share", "sharer", "login", "pages", "groups", "events", "watch", "profile.php"].includes(seg.toLowerCase())) {
      return null;
    }
    return seg;
  }
  const legacy =
    url.match(/(?:twitter|x)\.com\/(@?[a-zA-Z0-9_]+)/i) ||
    url.match(/linkedin\.com\/(?:company|in)\/([a-zA-Z0-9_-]+)/i) ||
    url.match(/tiktok\.com\/@([a-zA-Z0-9_.]+)/i) ||
    url.match(/youtube\.com\/(?:@|channel\/|c\/)([a-zA-Z0-9_-]+)/i);
  return legacy ? legacy[1].replace(/^@/, "") : null;
}

function extractBusinessNameFromTitle(html: string): string | null {
  const title = html.match(/<title[^>]*>([^<]+)<\/title>/i)?.[1]?.trim();
  if (!title) return null;
  const part = title.split(/\s[-–—|]\s/)[0]?.trim();
  return part && part.length >= 2 ? part : null;
}

const SOCIAL_JSON_KEYS = new Set(["instagram", "facebook", "youtube", "twitter", "linkedin", "tiktok", "x"]);

function extractSocialUrlsFromJson(obj: unknown, out: string[] = []): string[] {
  if (!obj || typeof obj !== "object") return out;
  if (Array.isArray(obj)) {
    for (const item of obj) extractSocialUrlsFromJson(item, out);
    return out;
  }
  for (const [key, value] of Object.entries(obj as Record<string, unknown>)) {
    if (typeof value === "string" && /^https?:\/\//i.test(value)) {
      const lowerKey = key.toLowerCase();
      if (SOCIAL_JSON_KEYS.has(lowerKey) || /instagram|facebook|linkedin|twitter|x\.com|tiktok|youtube/i.test(value)) {
        out.push(value);
      }
    } else if (value && typeof value === "object") {
      extractSocialUrlsFromJson(value, out);
    }
  }
  return out;
}

async function fetchText(url: string, timeoutMs = 10_000): Promise<string | null> {
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": CRAWL_UA, Accept: "application/json,text/html,*/*" },
      redirect: "follow",
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) return null;
    return await res.text();
  } catch {
    return null;
  }
}

async function collectApiBases(html: string, pageUrl: string): Promise<string[]> {
  const bases = new Set<string>();
  const apiUrlRe = /https?:\/\/[a-zA-Z0-9._-]+\/api\/?/gi;
  for (const match of html.match(apiUrlRe) || []) {
    bases.add(match.endsWith("/") ? match : `${match}/`);
  }

  try {
    bases.add(`${new URL(pageUrl).origin}/api/`);
  } catch {
    /* ignore invalid page URL */
  }

  const scriptRe = /src=["']([^"']+\.js)["']/gi;
  let scriptMatch: RegExpExecArray | null;
  while ((scriptMatch = scriptRe.exec(html)) !== null) {
    const scriptName = scriptMatch[1];
    if (!/(main|app|runtime|polyfills|scripts)\./i.test(scriptName)) continue;
    let scriptUrl: string;
    try {
      scriptUrl = new URL(scriptName, pageUrl).href;
    } catch {
      continue;
    }
    const js = await fetchText(scriptUrl);
    if (!js) continue;
    for (const match of js.match(apiUrlRe) || []) {
      bases.add(match.endsWith("/") ? match : `${match}/`);
    }
  }

  return [...bases];
}

/** Many SPAs (e.g. Angular) load social links from a public JSON API referenced in bundled JS. */
async function discoverSocialFromSpaApi(html: string, pageUrl: string): Promise<string[]> {
  const bases = await collectApiBases(html, pageUrl);
  const paths = ["home", "gethome", "settings", "general_settings"];
  const seen = new Set<string>();
  const out: string[] = [];

  for (const base of bases) {
    for (const path of paths) {
      const apiUrl = `${base}${path.replace(/^\//, "")}`;
      const body = await fetchText(apiUrl, 8000);
      if (!body || !body.trim().startsWith("{")) continue;
      try {
        const parsed = JSON.parse(body) as unknown;
        const urls = extractSocialUrlsFromJson(parsed);
        for (const raw of urls) {
          const normalized = raw.split("?")[0].replace(/\/+$/, "");
          const key = normalized.toLowerCase();
          if (!seen.has(key)) {
            seen.add(key);
            out.push(normalized);
          }
        }
        if (out.length > 0) return out;
      } catch {
        /* ignore malformed JSON */
      }
    }
  }

  return out;
}

function buildHandlesFromUrls(urls: string[]): {
  handles: PreviewSocialHandle[];
  byPlatform: Record<string, string>;
} {
  const handles: PreviewSocialHandle[] = [];
  const byPlatform: Record<string, string> = {};
  for (const socialUrl of urls) {
    const platform = platformFromUrl(socialUrl);
    const handle = handleFromUrl(socialUrl);
    if (platform && handle) {
      const clean = handle.replace(/^@/, "");
      handles.push({ platform, handle: clean, profileUrl: socialUrl });
      if (!byPlatform[platform]) byPlatform[platform] = clean;
    }
  }
  return { handles, byPlatform };
}

export type PreviewSocialHandle = { platform: string; handle: string; profileUrl: string; followers?: number | null };

/** Returns handles keyed by platform id (instagram, facebook, …) for form prefilling. */
export async function fetchSocialHandlesFromWebsiteUrl(
  rawUrl: string,
  opts?: { businessName?: string }
): Promise<{
  handles: PreviewSocialHandle[];
  byPlatform: Record<string, string>;
  followerCounts: Record<string, number | null>;
  source?: "website" | "search";
}> {
  const url = normalizeUrl(rawUrl);
  const urlCheck = await validateExternalUrlWithDns(url);
  if (!urlCheck.valid) {
    throw new Error(urlCheck.error ?? "URL is not reachable or points to a private network");
  }
  const response = await safeFetch(url, {
    method: "GET",
    headers: { "User-Agent": CRAWL_UA },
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
  let links = extractSocialLinksFromHtml(html);
  let source: "website" | "search" | undefined = links.length > 0 ? "website" : undefined;

  if (links.length === 0) {
    const apiLinks = await discoverSocialFromSpaApi(html, url);
    if (apiLinks.length > 0) {
      links = apiLinks;
      source = "website";
    }
  }

  if (links.length === 0) {
    const searchName = opts?.businessName?.trim() || extractBusinessNameFromTitle(html);
    if (searchName) {
      const searchLinks = await discoverSocialProfilesViaWebSearch(searchName);
      if (searchLinks.length > 0) {
        links = searchLinks;
        source = "search";
      }
    }
  }

  const { handles, byPlatform } = buildHandlesFromUrls(links);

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
      /* non-fatal */
    }
  }

  return { handles, byPlatform, followerCounts, ...(source ? { source } : {}) };
}
