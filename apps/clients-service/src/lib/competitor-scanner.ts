/**
 * Competitor scanning — fetches competitor websites and social profiles
 * to detect changes in content, SEO, social growth, and tech stack.
 */

import { validateExternalUrl } from "./url-validator";

export interface CompetitorChange {
  type: "new_content" | "seo_change" | "social_growth" | "tech_change" | "price_change";
  title: string;
  description: string;
  severity: "low" | "medium" | "high";
  data?: Record<string, unknown>;
}

export interface CompetitorScanResult {
  url: string;
  changes: CompetitorChange[];
  snapshot: PageSnapshot;
  /** Social profile URLs discovered in competitor page HTML (same pass as snapshot). */
  socialLinks: string[];
}

export interface PageSnapshot {
  title: string | null;
  metaDescription: string | null;
  headings: string[];
  ogImage: string | null;
  canonicalUrl: string | null;
  techIndicators: string[];
}

const FETCH_TIMEOUT_MS = 10_000;

/** Extract social profile URLs from raw HTML (mirrors pulse website crawl patterns). */
export function extractSocialLinksFromHtml(html: string): string[] {
  const socialPatterns = [
    /https?:\/\/(?:www\.)?instagram\.com\/[a-zA-Z0-9_.]+/gi,
    /https?:\/\/(?:www\.)?facebook\.com\/[a-zA-Z0-9_.]+/gi,
    /https?:\/\/(?:www\.)?linkedin\.com\/(?:company|in)\/[a-zA-Z0-9_-]+/gi,
    /https?:\/\/(?:www\.)?(?:twitter|x)\.com\/[a-zA-Z0-9_]+/gi,
    /https?:\/\/(?:www\.)?tiktok\.com\/@[a-zA-Z0-9_.]+/gi,
    /https?:\/\/(?:www\.)?youtube\.com\/(?:@|channel\/|c\/)[a-zA-Z0-9_-]+/gi,
  ];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const pat of socialPatterns) {
    const matches = html.match(pat) || [];
    for (const m of matches) {
      const lower = m.toLowerCase();
      if (!seen.has(lower)) {
        seen.add(lower);
        out.push(m);
      }
    }
  }
  return out;
}

function extractTag(html: string, regex: RegExp): string | null {
  const match = html.match(regex);
  return match?.[1]?.trim() || null;
}

function extractAllMatches(html: string, regex: RegExp): string[] {
  const results: string[] = [];
  let match: RegExpExecArray | null;
  const re = new RegExp(regex.source, regex.flags.includes("g") ? regex.flags : regex.flags + "g");
  while ((match = re.exec(html)) !== null) {
    const val = match[1]?.trim();
    if (val) results.push(val);
  }
  return results;
}

function parsePageSnapshot(html: string): PageSnapshot {
  const title = extractTag(html, /<title[^>]*>([^<]+)<\/title>/i);
  const metaDescription =
    extractTag(html, /<meta[^>]*name=["']description["'][^>]*content=["']([^"']+)["']/i) ??
    extractTag(html, /<meta[^>]*content=["']([^"']+)["'][^>]*name=["']description["']/i);
  const ogImage =
    extractTag(html, /<meta[^>]*property=["']og:image["'][^>]*content=["']([^"']+)["']/i) ??
    extractTag(html, /<meta[^>]*content=["']([^"']+)["'][^>]*property=["']og:image["']/i);
  const canonicalUrl =
    extractTag(html, /<link[^>]*rel=["']canonical["'][^>]*href=["']([^"']+)["']/i) ??
    extractTag(html, /<link[^>]*href=["']([^"']+)["'][^>]*rel=["']canonical["']/i);

  const headings = extractAllMatches(html, /<h[1-3][^>]*>([^<]+)<\/h[1-3]>/gi)
    .map((h) => h.replace(/\s+/g, " "))
    .slice(0, 30);

  const techIndicators: string[] = [];
  if (html.includes("application/ld+json")) techIndicators.push("schema.org");
  if (/<meta[^>]*name=["']generator["']/i.test(html)) {
    const gen = extractTag(html, /<meta[^>]*name=["']generator["'][^>]*content=["']([^"']+)["']/i);
    if (gen) techIndicators.push(`generator:${gen}`);
  }
  if (html.includes("gtag(") || html.includes("google-analytics")) techIndicators.push("google-analytics");
  if (html.includes("fbq(") || html.includes("facebook-pixel")) techIndicators.push("facebook-pixel");
  if (html.includes("hotjar")) techIndicators.push("hotjar");
  if (html.includes("clarity.ms")) techIndicators.push("microsoft-clarity");

  return { title, metaDescription, headings, ogImage, canonicalUrl, techIndicators };
}

function diffSnapshots(current: PageSnapshot, previous: PageSnapshot): CompetitorChange[] {
  const changes: CompetitorChange[] = [];

  if (current.title && previous.title && current.title !== previous.title) {
    changes.push({
      type: "seo_change",
      title: "Title tag changed",
      description: `Title changed from "${previous.title}" to "${current.title}"`,
      severity: "medium",
      data: { previous: previous.title, current: current.title },
    });
  }

  if (current.metaDescription && previous.metaDescription && current.metaDescription !== previous.metaDescription) {
    changes.push({
      type: "seo_change",
      title: "Meta description updated",
      description: `Meta description changed (${current.metaDescription.slice(0, 80)}…)`,
      severity: "low",
      data: { previous: previous.metaDescription, current: current.metaDescription },
    });
  }

  if (current.ogImage && current.ogImage !== previous.ogImage) {
    changes.push({
      type: "new_content",
      title: "New social sharing image",
      description: `OG image updated to ${current.ogImage}`,
      severity: "low",
      data: { previous: previous.ogImage, current: current.ogImage },
    });
  }

  const previousHeadingSet = new Set(previous.headings.map((h) => h.toLowerCase()));
  const newHeadings = current.headings.filter((h) => !previousHeadingSet.has(h.toLowerCase()));
  if (newHeadings.length > 0) {
    changes.push({
      type: "new_content",
      title: `${newHeadings.length} new heading${newHeadings.length > 1 ? "s" : ""} detected`,
      description: `New headings: ${newHeadings.slice(0, 5).join(", ")}${newHeadings.length > 5 ? "…" : ""}`,
      severity: "medium",
      data: { newHeadings: newHeadings.slice(0, 10) },
    });
  }

  const prevTech = new Set(previous.techIndicators);
  const newTech = current.techIndicators.filter((t) => !prevTech.has(t));
  if (newTech.length > 0) {
    changes.push({
      type: "tech_change",
      title: "New tech detected on site",
      description: `Detected: ${newTech.join(", ")}`,
      severity: "low",
      data: { newTech },
    });
  }

  return changes;
}

export async function scanCompetitorWebsite(
  url: string,
  previousSnapshot?: PageSnapshot | null
): Promise<CompetitorScanResult> {
  const validation = validateExternalUrl(url);
  if (!validation.valid) {
    return {
      url,
      changes: [],
      snapshot: { title: null, metaDescription: null, headings: [], ogImage: null, canonicalUrl: null, techIndicators: [] },
      socialLinks: [],
    };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

  let html: string;
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        "User-Agent": "SabujiBot/1.0 (competitor-monitor)",
        Accept: "text/html",
      },
      redirect: "manual",
    });
    const contentLength = parseInt(res.headers.get("content-length") ?? "0", 10);
    if (contentLength > 5_000_000) throw new Error("Response too large");
    html = (await res.text()).slice(0, 5_000_000);
  } catch (err) {
    clearTimeout(timer);
    return {
      url,
      changes: [],
      snapshot: { title: null, metaDescription: null, headings: [], ogImage: null, canonicalUrl: null, techIndicators: [] },
      socialLinks: [],
    };
  } finally {
    clearTimeout(timer);
  }

  const snapshot = parsePageSnapshot(html);
  const changes = previousSnapshot ? diffSnapshots(snapshot, previousSnapshot) : [];
  const socialLinks = extractSocialLinksFromHtml(html);

  return { url, changes, snapshot, socialLinks };
}

export async function scanCompetitorSocial(
  handles: Array<{ platform: string; handle: string }>
): Promise<CompetitorChange[]> {
  const changes: CompetitorChange[] = [];

  for (const { platform, handle } of handles) {
    try {
      if (platform.toLowerCase() === "instagram") {
        const profileUrl = `https://www.instagram.com/${handle.replace(/^@/, "")}/`;
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
        try {
          const res = await fetch(profileUrl, {
            signal: controller.signal,
            headers: {
              "User-Agent":
                "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
              Accept: "text/html",
            },
          });
          const html = await res.text();
          const followerMatch = html.match(/"edge_followed_by":\s*\{\s*"count":\s*(\d+)/);
          const followers = followerMatch ? parseInt(followerMatch[1], 10) : null;
          if (followers !== null) {
            changes.push({
              type: "social_growth",
              title: `Instagram @${handle.replace(/^@/, "")} — ${followers.toLocaleString()} followers`,
              description: `Current follower count snapshot for competitor on Instagram`,
              severity: "low",
              data: { platform: "instagram", handle, followers },
            });
          }
        } finally {
          clearTimeout(timer);
        }
      }
    } catch {
      // Best-effort — silently skip failures
    }
  }

  return changes;
}
