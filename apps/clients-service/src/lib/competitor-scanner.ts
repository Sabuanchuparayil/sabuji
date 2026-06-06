/**
 * Competitor scanning — fetches competitor websites and social profiles
 * to detect changes in content, SEO, social growth, and tech stack.
 */

import { validateExternalUrl, validateExternalUrlWithDns } from "./url-validator";
import { safeFetch } from "@sabuji/shared/dist/safe-fetch";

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
  /** Enhanced SEO signals for richer scoring */
  h1Count: number;
  h1Text: string | null;
  hasViewport: boolean;
  isHttps: boolean;
  hasStructuredData: boolean;
  internalLinkCount: number;
  externalLinkCount: number;
  imageCount: number;
  imagesWithAlt: number;
  wordCount: number;
  /** Content freshness — ISO date string if found in ld+json */
  publishedDate: string | null;
  modifiedDate: string | null;
  /** Navigation/content hub links detected */
  hasAboutPage: boolean;
  hasPricingPage: boolean;
  hasBlogSection: boolean;
  hasContactPage: boolean;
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
    h1Count: typeof r.h1Count === "number" ? r.h1Count : e.h1Count,
    h1Text: typeof r.h1Text === "string" ? r.h1Text : e.h1Text,
    hasViewport: typeof r.hasViewport === "boolean" ? r.hasViewport : e.hasViewport,
    isHttps: typeof r.isHttps === "boolean" ? r.isHttps : e.isHttps,
    hasStructuredData: typeof r.hasStructuredData === "boolean" ? r.hasStructuredData : e.hasStructuredData,
    internalLinkCount: typeof r.internalLinkCount === "number" ? r.internalLinkCount : e.internalLinkCount,
    externalLinkCount: typeof r.externalLinkCount === "number" ? r.externalLinkCount : e.externalLinkCount,
    imageCount: typeof r.imageCount === "number" ? r.imageCount : e.imageCount,
    imagesWithAlt: typeof r.imagesWithAlt === "number" ? r.imagesWithAlt : e.imagesWithAlt,
    wordCount: typeof r.wordCount === "number" ? r.wordCount : e.wordCount,
    publishedDate: typeof r.publishedDate === "string" ? r.publishedDate : e.publishedDate,
    modifiedDate: typeof r.modifiedDate === "string" ? r.modifiedDate : e.modifiedDate,
    hasAboutPage: typeof r.hasAboutPage === "boolean" ? r.hasAboutPage : e.hasAboutPage,
    hasPricingPage: typeof r.hasPricingPage === "boolean" ? r.hasPricingPage : e.hasPricingPage,
    hasBlogSection: typeof r.hasBlogSection === "boolean" ? r.hasBlogSection : e.hasBlogSection,
    hasContactPage: typeof r.hasContactPage === "boolean" ? r.hasContactPage : e.hasContactPage,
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
    h1Count: 0,
    h1Text: null,
    hasViewport: false,
    isHttps: false,
    hasStructuredData: false,
    internalLinkCount: 0,
    externalLinkCount: 0,
    imageCount: 0,
    imagesWithAlt: 0,
    wordCount: 0,
    publishedDate: null,
    modifiedDate: null,
    hasAboutPage: false,
    hasPricingPage: false,
    hasBlogSection: false,
    hasContactPage: false,
  };
}

/** Extract h1–h3 text for keyword diff / Pulse — strips nested HTML tags. */
export function extractHeadingsFromHtml(html: string): string[] {
  const results: string[] = [];
  const re = /<h[1-3][^>]*>([\s\S]*?)<\/h[1-3]>/gi;
  let match: RegExpExecArray | null;
  while ((match = re.exec(html)) !== null) {
    const text = match[1].replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim();
    if (text) results.push(text);
    if (results.length >= 30) break;
  }
  return results;
}

/** Extract social profile URLs from raw HTML (mirrors pulse website crawl patterns). */
export function extractSocialLinksFromHtml(html: string): string[] {
  const seen = new Set<string>();
  const out: string[] = [];

  const add = (raw: string) => {
    let u = raw.trim();
    if (!u) return;
    if (u.startsWith("//")) u = `https:${u}`;
    if (!/^https?:\/\//i.test(u)) return;
    if (/facebook\.com\/(?:share|sharer|login|dialog|plugins)/i.test(u)) return;
    if (/instagram\.com\/(?:p|reel|stories|explore|accounts)\//i.test(u)) return;
    const normalized = u.split("?")[0].replace(/\/+$/, "").toLowerCase();
    if (seen.has(normalized)) return;
    seen.add(normalized);
    out.push(u.split("?")[0].replace(/\/+$/, "") || u);
  };

  const socialPatterns = [
    /https?:\/\/(?:www\.)?instagram\.com\/[a-zA-Z0-9_.]+(?:\/[a-zA-Z0-9_.]+)?/gi,
    /https?:\/\/(?:www\.)?facebook\.com\/[a-zA-Z0-9_.]+(?:\/[a-zA-Z0-9_.]+)?/gi,
    /https?:\/\/(?:www\.)?linkedin\.com\/(?:company|in)\/[a-zA-Z0-9_-]+/gi,
    /https?:\/\/(?:www\.)?(?:twitter|x)\.com\/[a-zA-Z0-9_]+/gi,
    /https?:\/\/(?:www\.)?tiktok\.com\/@[a-zA-Z0-9_.]+/gi,
    /https?:\/\/(?:www\.)?youtube\.com\/(?:@|channel\/|c\/)[a-zA-Z0-9_-]+/gi,
  ];
  for (const pat of socialPatterns) {
    for (const m of html.match(pat) || []) add(m);
  }

  const hrefRe = /href=["']([^"']+)["']/gi;
  let hrefMatch: RegExpExecArray | null;
  while ((hrefMatch = hrefRe.exec(html)) !== null) {
    const href = hrefMatch[1];
    if (/instagram|facebook|linkedin|twitter|x\.com|tiktok|youtube/i.test(href)) add(href);
  }

  const ldBlocks =
    html.match(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi) ?? [];
  for (const block of ldBlocks) {
    const inner = block.replace(/^<script[^>]*>/i, "").replace(/<\/script>$/i, "");
    try {
      const parsed = JSON.parse(inner) as unknown;
      const nodes = Array.isArray(parsed) ? parsed : [parsed];
      for (const node of nodes) {
        if (!node || typeof node !== "object") continue;
        const sameAs = (node as { sameAs?: unknown }).sameAs;
        const list = Array.isArray(sameAs) ? sameAs : sameAs ? [sameAs] : [];
        for (const entry of list) {
          if (typeof entry === "string") add(entry);
        }
      }
    } catch {
      /* ignore malformed JSON-LD */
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

function parsePageSnapshot(html: string, url?: string): PageSnapshot {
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

  // Enhanced: H1 analysis - use regex that captures content including nested tags
  const h1Matches = html.match(/<h1[^>]*>[\s\S]*?<\/h1>/gi) ?? [];
  const h1Count = h1Matches.length;
  // Strip all HTML tags from the first H1 to get plain text content
  const firstH1 = h1Matches[0];
  const h1Text = h1Count > 0 && firstH1
    ? (firstH1.replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim() || null) 
    : null;

  // Enhanced: Mobile viewport
  const hasViewport = /<meta[^>]*name=["']viewport["']/i.test(html);

  // Enhanced: HTTPS check
  const isHttps = url ? url.toLowerCase().startsWith("https://") : false;

  // Enhanced: Structured data detection
  const hasStructuredData = html.includes("application/ld+json");

  // Enhanced: Link analysis
  const lower = html.toLowerCase();
  let hostname = "";
  if (url) {
    try { hostname = new URL(url).hostname.toLowerCase(); } catch { /* ignore */ }
  }
  const allHrefs = html.match(/href=["']([^"']+)["']/gi) ?? [];
  let internalLinkCount = 0;
  let externalLinkCount = 0;
  for (const href of allHrefs) {
    const match = href.match(/href=["']([^"']+)["']/i);
    if (!match) continue;
    const link = match[1];
    if (link.startsWith("#") || link.startsWith("javascript:") || link.startsWith("mailto:") || link.startsWith("tel:")) continue;
    if (link.startsWith("/") || link.startsWith(".")) {
      internalLinkCount++;
    } else if (link.startsWith("http")) {
      try {
        const linkHost = new URL(link).hostname.toLowerCase();
        if (hostname && linkHost === hostname) internalLinkCount++;
        else externalLinkCount++;
      } catch {
        externalLinkCount++;
      }
    }
  }

  // Enhanced: Image analysis
  const imgTags = html.match(/<img[^>]*>/gi) ?? [];
  const imageCount = imgTags.length;
  const imagesWithAlt = imgTags.filter((img) => /alt=["'][^"']+["']/i.test(img)).length;

  // Enhanced: Word count (approximate from body text)
  const bodyMatch = html.match(/<body[^>]*>([\s\S]*?)<\/body>/i);
  const bodyText = bodyMatch ? bodyMatch[1].replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim() : "";
  const wordCount = bodyText.split(/\s+/).filter((w) => w.length > 0).length;

  // Enhanced: Content freshness from ld+json
  let publishedDate: string | null = null;
  let modifiedDate: string | null = null;
  const scriptBlocks = html.match(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi) ?? [];
  for (const block of scriptBlocks) {
    const inner = block.replace(/^[\s\S]*?>/, "").replace(/<\/script>\s*$/i, "");
    try {
      const data = JSON.parse(inner) as Record<string, unknown>;
      const arr = Array.isArray(data) ? data : [data];
      for (const item of arr) {
        if (!item || typeof item !== "object") continue;
        const dp = (item as Record<string, unknown>).datePublished;
        const dm = (item as Record<string, unknown>).dateModified;
        if (typeof dp === "string" && !publishedDate) publishedDate = dp;
        if (typeof dm === "string" && !modifiedDate) modifiedDate = dm;
      }
    } catch { /* ignore bad JSON */ }
  }

  // Enhanced: Navigation/content hub detection
  const hasAboutPage = /href=["'][^"']*\/(about|about-us|who-we-are)[^"']*["']/i.test(html);
  const hasPricingPage = /href=["'][^"']*\/(pricing|plans|packages)[^"']*["']/i.test(html);
  const hasBlogSection = /href=["'][^"']*\/(blog|articles|news|resources|insights)[^"']*["']/i.test(html);
  const hasContactPage = /href=["'][^"']*\/(contact|contact-us|get-in-touch)[^"']*["']/i.test(html);

  const techIndicators: string[] = [];
  if (hasStructuredData) techIndicators.push("schema.org");
  if (/<meta[^>]*name=["']generator["']/i.test(html)) {
    const gen = extractTag(html, /<meta[^>]*name=["']generator["'][^>]*content=["']([^"']+)["']/i);
    if (gen) techIndicators.push(`generator:${gen}`);
  }
  if (html.includes("gtag(") || html.includes("google-analytics")) techIndicators.push("google-analytics");
  if (html.includes("fbq(") || html.includes("facebook-pixel")) techIndicators.push("facebook-pixel");
  if (html.includes("hotjar")) techIndicators.push("hotjar");
  if (html.includes("clarity.ms")) techIndicators.push("microsoft-clarity");
  if (lower.includes("segment.com") || lower.includes("analytics.js")) techIndicators.push("segment");
  if (lower.includes("mixpanel")) techIndicators.push("mixpanel");
  if (lower.includes("amplitude")) techIndicators.push("amplitude");
  if (lower.includes("plausible")) techIndicators.push("plausible");
  if (lower.includes("matomo") || lower.includes("piwik")) techIndicators.push("matomo");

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
    h1Count,
    h1Text,
    hasViewport,
    isHttps,
    hasStructuredData,
    internalLinkCount,
    externalLinkCount,
    imageCount,
    imagesWithAlt,
    wordCount,
    publishedDate,
    modifiedDate,
    hasAboutPage,
    hasPricingPage,
    hasBlogSection,
    hasContactPage,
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
      const res = await safeFetch(url, {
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

/** HTML fetch with retries/backoff — shared by competitor scans and Pulse own-site crawl. */
export async function fetchHtmlWithRetries(url: string, maxRetries = 2): Promise<string | null> {
  const r = await fetchWithRetry(url, maxRetries);
  return r?.html ?? null;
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

  const snapshot = parsePageSnapshot(result.html, url);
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

/** Multi-page scan result with aggregated data from multiple subpages */
export interface MultiPageScanResult extends CompetitorScanResult {
  /** Individual page results for about, pricing, blog */
  subpages: Array<{
    path: string;
    title: string | null;
    headings: string[];
    wordCount: number;
    fetchOk: boolean;
  }>;
  /** Aggregated metrics across all pages */
  aggregated: {
    totalWordCount: number;
    totalHeadings: number;
    uniqueConversionSignals: string[];
    uniqueTechIndicators: string[];
    hasAbout: boolean;
    hasPricing: boolean;
    hasBlog: boolean;
  };
}

const SUBPAGE_PATHS = ["/about", "/about-us", "/pricing", "/plans", "/blog", "/articles", "/news"];

/** Scan multiple pages of a competitor website for deeper analysis */
export async function scanCompetitorWebsiteMultiPage(
  url: string,
  previousSnapshot?: PageSnapshot | null
): Promise<MultiPageScanResult> {
  const mainResult = await scanCompetitorWebsite(url, previousSnapshot);

  if (!mainResult.fetchOk) {
    return {
      ...mainResult,
      subpages: [],
      aggregated: {
        totalWordCount: 0,
        totalHeadings: 0,
        uniqueConversionSignals: [],
        uniqueTechIndicators: [],
        hasAbout: false,
        hasPricing: false,
        hasBlog: false,
      },
    };
  }

  let baseUrl: URL;
  try {
    baseUrl = new URL(url);
  } catch {
    return {
      ...mainResult,
      subpages: [],
      aggregated: {
        totalWordCount: mainResult.snapshot.wordCount,
        totalHeadings: mainResult.snapshot.headings.length,
        uniqueConversionSignals: mainResult.snapshot.conversionSignals,
        uniqueTechIndicators: mainResult.snapshot.techIndicators,
        hasAbout: mainResult.snapshot.hasAboutPage,
        hasPricing: mainResult.snapshot.hasPricingPage,
        hasBlog: mainResult.snapshot.hasBlogSection,
      },
    };
  }

  const subpages: MultiPageScanResult["subpages"] = [];
  const allConversionSignals = new Set(mainResult.snapshot.conversionSignals);
  const allTechIndicators = new Set(mainResult.snapshot.techIndicators);
  let totalWordCount = mainResult.snapshot.wordCount;
  let totalHeadings = mainResult.snapshot.headings.length;
  let hasAbout = mainResult.snapshot.hasAboutPage;
  let hasPricing = mainResult.snapshot.hasPricingPage;
  let hasBlog = mainResult.snapshot.hasBlogSection;

  // Prioritize scanning pages we've detected links to on the main page
  const pathsToCheck = SUBPAGE_PATHS.filter((path) => {
    if (path.includes("about")) return hasAbout;  // Scan about pages only if detected
    if (path.includes("pric") || path.includes("plan")) return hasPricing;  // Scan pricing only if detected
    if (path.includes("blog") || path.includes("article") || path.includes("news")) return hasBlog;  // Scan blog only if detected
    return false;
  });
  // If no sections were detected, try common paths anyway as fallback
  const finalPaths = pathsToCheck.length > 0 ? pathsToCheck : SUBPAGE_PATHS.slice(0, 3);
  const limitedPaths = finalPaths.slice(0, 4);

  const subpagePromises = limitedPaths.map(async (path) => {
    const subpageUrl = `${baseUrl.origin}${path}`;
    try {
      const result = await fetchWithRetry(subpageUrl, 1);
      if (!result) {
        return { path, title: null, headings: [], wordCount: 0, fetchOk: false };
      }
      const snapshot = parsePageSnapshot(result.html, subpageUrl);

      snapshot.conversionSignals.forEach((s) => allConversionSignals.add(s));
      snapshot.techIndicators.forEach((t) => allTechIndicators.add(t));
      totalWordCount += snapshot.wordCount;
      totalHeadings += snapshot.headings.length;

      if (path.includes("about")) hasAbout = true;
      if (path.includes("pric") || path.includes("plan")) hasPricing = true;
      if (path.includes("blog") || path.includes("article") || path.includes("news")) hasBlog = true;

      return {
        path,
        title: snapshot.title,
        headings: snapshot.headings.slice(0, 10),
        wordCount: snapshot.wordCount,
        fetchOk: true,
      };
    } catch {
      return { path, title: null, headings: [], wordCount: 0, fetchOk: false };
    }
  });

  const subpageResults = await Promise.all(subpagePromises);
  subpages.push(...subpageResults.filter((r) => r.fetchOk));

  return {
    ...mainResult,
    subpages,
    aggregated: {
      totalWordCount,
      totalHeadings,
      uniqueConversionSignals: [...allConversionSignals],
      uniqueTechIndicators: [...allTechIndicators],
      hasAbout,
      hasPricing,
      hasBlog,
    },
  };
}
