/**
 * Competitor scanning — fetches competitor websites and social profiles
 * to detect changes in content, SEO, social growth, and tech stack.
 */

import { validateExternalUrl, validateExternalUrlWithDns } from "./url-validator";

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
  responseTimeMs: number;
  pageSizeKb: number;
  /** Whether the HTTP fetch itself succeeded (vs timeout / DNS / network failure). */
  fetchOk: boolean;
}

export interface PageSnapshot {
  title: string | null;
  metaDescription: string | null;
  headings: string[];
  ogImage: string | null;
  canonicalUrl: string | null;
  techIndicators: string[];
  estimatedContentCount: number;
  conversionSignals: string[];
}

const FETCH_TIMEOUT_MS = 20_000;

/** Merge DB-stored JSON (possibly from older scans) into a full PageSnapshot for diffing. */
export function coercePageSnapshot(raw: unknown): PageSnapshot | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Partial<PageSnapshot>;
  const e = emptyPageSnapshot();
  return {
    ...e,
    ...r,
    headings: Array.isArray(r.headings) ? r.headings : e.headings,
    techIndicators: Array.isArray(r.techIndicators) ? r.techIndicators : e.techIndicators,
    conversionSignals: Array.isArray(r.conversionSignals) ? r.conversionSignals : e.conversionSignals,
    estimatedContentCount: typeof r.estimatedContentCount === "number" ? r.estimatedContentCount : e.estimatedContentCount,
  };
}

export function emptyPageSnapshot(): PageSnapshot {
  return {
    title: null,
    metaDescription: null,
    headings: [],
    ogImage: null,
    canonicalUrl: null,
    techIndicators: [],
    estimatedContentCount: 0,
    conversionSignals: [],
  };
}

/** Extract h1–h3 text for keyword diff / Pulse (same rules as parsePageSnapshot). */
export function extractHeadingsFromHtml(html: string): string[] {
  return extractAllMatches(html, /<h[1-3][^>]*>([^<]+)<\/h[1-3]>/gi)
    .map((h) => h.replace(/\s+/g, " "))
    .slice(0, 30);
}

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

function countContentSignals(html: string): number {
  const articleTags = (html.match(/<article[\s>]/gi) ?? []).length;
  const classHints = (html.match(/class=["'][^"']*(?:post|blog|article|blog-entry)[^"']*["']/gi) ?? []).length;
  let ldCount = 0;
  const scriptBlocks = html.match(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi) ?? [];
  for (const block of scriptBlocks) {
    const inner = block.replace(/^[\s\S]*?>/, "").replace(/<\/script>\s*$/i, "");
    try {
      const data = JSON.parse(inner) as unknown;
      const arr = Array.isArray(data) ? data : [data];
      for (const item of arr) {
        if (!item || typeof item !== "object") continue;
        const t = (item as { "@type"?: unknown })["@type"];
        const types = Array.isArray(t) ? t : [t];
        if (types.some((x) => typeof x === "string" && /\b(BlogPosting|Article)\b/i.test(x))) ldCount++;
      }
    } catch {
      /* ignore bad JSON */
    }
  }
  return Math.min(500, articleTags + Math.min(classHints, 20) + ldCount);
}

function detectConversionSignals(html: string): string[] {
  const lower = html.toLowerCase();
  const out: string[] = [];
  const add = (s: string) => {
    if (!out.includes(s)) out.push(s);
  };
  if (lower.includes("calendly.com") || /\bcalendly\b/i.test(html)) add("calendly");
  if (lower.includes("typeform.com")) add("typeform");
  if (lower.includes("hubspot") || lower.includes("hs-script")) add("hubspot");
  if (lower.includes("intercom") || lower.includes("intercomsettings")) add("intercom");
  if (lower.includes("drift") || lower.includes("drift.com")) add("drift");
  if (lower.includes("crisp.chat") || lower.includes("$crisp")) add("crisp");
  if (lower.includes("tawk.to")) add("tawk");
  if (/href=["'][^"']*pricing[^"']*["']/i.test(html)) add("pricing-page");
  if (/href=["'][^"']*\/demo[^"']*["']/i.test(html) || /\bdemo\b/i.test(lower) && /href=/i.test(html)) add("demo-cta");
  if (/href=["'][^"']*free-trial[^"']*["']/i.test(html)) add("free-trial");
  if (/<form[^>]*>[\s\S]*<input[^>]*type=["']email["'][\s\S]*<\/form>/i.test(html)) add("newsletter-form");
  return out;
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

  const estimatedContentCount = countContentSignals(html);
  const conversionSignals = detectConversionSignals(html);

  return {
    title,
    metaDescription,
    headings,
    ogImage,
    canonicalUrl,
    techIndicators,
    estimatedContentCount,
    conversionSignals,
  };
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

const BROWSER_UAS = [
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
  "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
];

async function fetchWithRetry(
  url: string,
  maxRetries = 2,
): Promise<{ html: string; responseTimeMs: number; pageSizeKb: number } | null> {
  const ua = BROWSER_UAS[Math.floor(Math.random() * BROWSER_UAS.length)];
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
    try {
      const t0 = Date.now();
      const res = await fetch(url, {
        signal: controller.signal,
        headers: {
          "User-Agent": ua,
          Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
          "Accept-Language": "en-US,en;q=0.9",
          "Sec-Fetch-Mode": "navigate",
          "Sec-Fetch-Site": "none",
          "Sec-Fetch-Dest": "document",
          "Cache-Control": "no-cache",
        },
        redirect: "follow",
      });
      if (!res.ok) {
        clearTimeout(timer);
        if (attempt < maxRetries && (res.status === 429 || res.status >= 500)) {
          await new Promise((r) => setTimeout(r, 1500 * (attempt + 1)));
          continue;
        }
        console.warn(`[competitor-scanner] HTTP ${res.status} for ${url}`);
        return null;
      }
      const contentLength = parseInt(res.headers.get("content-length") ?? "0", 10);
      if (contentLength > 5_000_000) throw new Error("Response too large");
      let html = await res.text();
      const responseTimeMs = Date.now() - t0;
      html = html.slice(0, 5_000_000);
      clearTimeout(timer);
      return { html, responseTimeMs, pageSizeKb: html.length / 1024 };
    } catch (err) {
      clearTimeout(timer);
      if (attempt < maxRetries) {
        await new Promise((r) => setTimeout(r, 1500 * (attempt + 1)));
        continue;
      }
      console.warn(`[competitor-scanner] Fetch failed for ${url}:`, err instanceof Error ? err.message : err);
      return null;
    }
  }
  return null;
}

export async function scanCompetitorWebsite(
  url: string,
  previousSnapshot?: PageSnapshot | null
): Promise<CompetitorScanResult> {
  const validation = await validateExternalUrlWithDns(url);
  if (!validation.valid) {
    const basicVal = validateExternalUrl(url);
    if (!basicVal.valid) {
      console.warn(`[competitor-scanner] URL validation failed for ${url}: ${basicVal.error}`);
      return {
        url,
        changes: [],
        snapshot: emptyPageSnapshot(),
        socialLinks: [],
        responseTimeMs: 0,
        pageSizeKb: 0,
        fetchOk: false,
      };
    }
    console.warn(
      `[competitor-scanner] DNS validation failed for ${url}: ${validation.error ?? "unknown"}. ` +
        "Basic URL validation passed; proceeding with fetch."
    );
  }

  const result = await fetchWithRetry(url);
  if (!result) {
    return {
      url,
      changes: [],
      snapshot: emptyPageSnapshot(),
      socialLinks: [],
      responseTimeMs: 0,
      pageSizeKb: 0,
      fetchOk: false,
    };
  }

  const snapshot = parsePageSnapshot(result.html);
  const changes = previousSnapshot ? diffSnapshots(snapshot, previousSnapshot) : [];
  const socialLinks = extractSocialLinksFromHtml(result.html);

  return { url, changes, snapshot, socialLinks, responseTimeMs: result.responseTimeMs, pageSizeKb: result.pageSizeKb, fetchOk: true };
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
