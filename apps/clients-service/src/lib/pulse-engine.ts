import type { Prisma } from "../generated/clients-client/client";
import { createHash } from "crypto";
import { prisma } from "./db";
import { fetchFollowerCounts } from "./follower-fetcher";
import { validateExternalUrlWithDns } from "./url-validator";
import { runWithAiFallback } from "./ai";
import {
  scanCompetitorWebsite,
  type PageSnapshot,
  extractHeadingsFromHtml,
  coercePageSnapshot,
  emptyPageSnapshot,
  fetchHtmlWithRetries,
} from "./competitor-scanner";
import { validateExternalUrl } from "./url-validator";
import { fetchOnlineFootprint } from "./online-footprint";
import { discoverSocialProfilesViaWebSearch } from "./social-discovery-search";
import { canRunPulseCheck, isSocialProfileUrl } from "./pulse-prerequisites";
import { notifyPlatformAdmins } from "./notify-in-app";
import { getPulseCoveragePlatformIds, getRegionalStrategyComplianceAppendix, excludedSocialPlatformsForMarket, getUpcomingCalendarEntries } from "@sabuji/regional-data";
import { getServiceUrl } from "./env";
import { internalFetch } from "./internal-fetch";

const MARKET_KEYWORDS: Array<{ market: string; keywords: string[] }> = [
  {
    market: "INDIA",
    keywords: [
      "india", "mumbai", "delhi", "bengaluru", "bangalore", "chennai", "hyderabad",
      "kolkata", "pune", "ahmedabad", "jaipur", "lucknow", "kanpur", "nagpur",
      "indore", "thane", "bhopal", "visakhapatnam", "patna", "vadodara", "ghaziabad",
      "ludhiana", "agra", "nashik", "faridabad", "meerut", "rajkot", "varanasi",
      "srinagar", "chandigarh", "coimbatore", "mysore", "mysuru", "thiruvananthapuram",
      "trivandrum", "kochi", "cochin", "thrissur", "kozhikode", "calicut",
      "ernakulam", "mangalore", "mangaluru", "madurai", "tiruchirappalli", "trichy",
      "salem", "gurgaon", "gurugram", "noida", "goa", "pondicherry", "puducherry",
      "bhubaneswar", "raipur", "ranchi", "dehradun", "shimla", "jammu", "amritsar",
      "jodhpur", "udaipur", "surat", "rajasthan", "gujarat", "maharashtra",
      "karnataka", "tamil nadu", "tamilnadu", "kerala", "andhra pradesh",
      "telangana", "west bengal", "uttar pradesh", "madhya pradesh", "odisha",
      "punjab", "haryana", "himachal", "uttarakhand", "jharkhand", "chhattisgarh",
      "assam", "manipur", "meghalaya", "mizoram", "nagaland", "tripura", "sikkim",
    ],
  },
  { market: "UAE", keywords: ["uae", "united arab emirates", "dubai", "abu dhabi", "sharjah", "ajman", "fujairah", "ras al khaimah"] },
  { market: "KSA", keywords: ["saudi", "ksa", "riyadh", "jeddah", "mecca", "medina", "dammam"] },
  { market: "PAKISTAN", keywords: ["pakistan", "karachi", "lahore", "islamabad", "rawalpindi", "faisalabad", "peshawar"] },
  { market: "BANGLADESH", keywords: ["bangladesh", "dhaka", "chittagong", "sylhet"] },
  { market: "UK", keywords: ["united kingdom", "uk", "london", "manchester", "birmingham", "leeds", "glasgow", "edinburgh", "liverpool"] },
  { market: "US", keywords: ["united states", "usa", "new york", "los angeles", "chicago", "houston", "phoenix", "san francisco", "seattle", "boston", "miami", "atlanta"] },
  { market: "CANADA", keywords: ["canada", "toronto", "vancouver", "montreal", "ottawa", "calgary"] },
  { market: "AUSTRALIA", keywords: ["australia", "sydney", "melbourne", "brisbane", "perth", "adelaide"] },
  { market: "SINGAPORE", keywords: ["singapore"] },
  { market: "MALAYSIA", keywords: ["malaysia", "kuala lumpur"] },
  { market: "INDONESIA", keywords: ["indonesia", "jakarta"] },
  { market: "PHILIPPINES", keywords: ["philippines", "manila", "cebu"] },
  { market: "NIGERIA", keywords: ["nigeria", "lagos", "abuja"] },
  { market: "SOUTH_AFRICA", keywords: ["south africa", "johannesburg", "cape town"] },
  { market: "GERMANY", keywords: ["germany", "berlin", "munich", "hamburg", "frankfurt"] },
  { market: "FRANCE", keywords: ["france", "paris", "marseille", "lyon"] },
  { market: "JAPAN", keywords: ["japan", "tokyo", "osaka"] },
  { market: "SOUTH_KOREA", keywords: ["south korea", "korea", "seoul"] },
  { market: "BRAZIL", keywords: ["brazil", "são paulo", "rio de janeiro"] },
  { market: "MEXICO", keywords: ["mexico", "mexico city", "guadalajara"] },
  { market: "QATAR", keywords: ["qatar", "doha"] },
  { market: "BAHRAIN", keywords: ["bahrain", "manama"] },
  { market: "KUWAIT", keywords: ["kuwait"] },
  { market: "OMAN", keywords: ["oman", "muscat"] },
  { market: "SRI_LANKA", keywords: ["sri lanka", "colombo"] },
  { market: "NEPAL", keywords: ["nepal", "kathmandu"] },
];

function inferMarketCode(input?: string | null): string | null {
  const value = (input ?? "").toLowerCase().trim();
  if (!value) return null;
  for (const { market, keywords } of MARKET_KEYWORDS) {
    if (keywords.some((kw) => value.includes(kw))) return market;
  }
  if (/\bus\b/.test(value)) return "US";
  return null;
}

export function getClientMarket(client: {
  businessLocation?: string | null;
  targetGeographies?: string[];
}): string {
  const candidates = [client.businessLocation ?? "", ...(client.targetGeographies ?? [])];
  for (const value of candidates) {
    const market = inferMarketCode(value);
    if (market) return market;
  }
  return "GLOBAL";
}

async function getRegionalContext(market: string, industry: string): Promise<{
  marketData?: unknown;
  benchmark?: unknown;
  upcomingEvents?: unknown;
}> {
  const base = getServiceUrl("INTELLIGENCE_SERVICE_URL", "http://localhost:4007");
  const [marketRes, benchmarkRes, calendarRes] = await Promise.allSettled([
    internalFetch(`${base}/intelligence/market/${market}`, { signal: AbortSignal.timeout(6000) }),
    internalFetch(`${base}/intelligence/benchmarks?market=${encodeURIComponent(market)}&industry=${encodeURIComponent(industry)}`, { signal: AbortSignal.timeout(6000) }),
    internalFetch(`${base}/intelligence/calendar?market=${encodeURIComponent(market)}`, { signal: AbortSignal.timeout(6000) }),
  ]);

  const out: { marketData?: unknown; benchmark?: unknown; upcomingEvents?: unknown } = {};
  if (marketRes.status === "fulfilled" && marketRes.value.ok) {
    out.marketData = await marketRes.value.json();
  }
  if (benchmarkRes.status === "fulfilled" && benchmarkRes.value.ok) {
    out.benchmark = await benchmarkRes.value.json();
  }
  if (calendarRes.status === "fulfilled" && calendarRes.value.ok) {
    const body = await calendarRes.value.json();
    out.upcomingEvents = body?.entries ?? [];
  }
  return out;
}

function normalizeUrl(url: string): string {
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
  title?: string;
  metaDescription?: string;
  ogImage?: string;
  themeColor?: string;
  favicon?: string;
  appleTouchIcon?: string;
  logoUrls: string[];
  socialLinks: string[];
}

const KEYWORD_STOP = new Set([
  // short determiners, articles, pronouns, prepositions (3-letter)
  "the", "and", "for", "are", "but", "not", "all", "can", "had", "has",
  "her", "was", "one", "our", "out", "day", "got", "let", "say", "she",
  "too", "its", "his", "him", "who", "how", "why", "few", "own", "did",
  "nor", "yet", "ago", "per", "via", "etc",
  // determiners & articles (4+)
  "this", "that", "these", "those", "every", "each", "some", "any",
  // pronouns (4+)
  "you", "your", "yours", "ours", "their", "theirs",
  "hers", "they", "them", "whom", "which", "what", "whose", "whoever",
  // prepositions & conjunctions (4+)
  "with", "from", "into", "over", "under", "between", "through",
  "about", "after", "before", "during", "without", "within", "against",
  "along", "among", "around", "upon", "onto", "toward", "towards",
  "across", "behind", "below", "beneath", "beside", "beyond", "since",
  "until", "near",
  // common verbs & auxiliaries
  "have", "has", "had", "having", "was", "were", "been", "being",
  "will", "would", "shall", "should", "can", "could", "may", "might",
  "must", "need", "dare", "get", "gets", "got", "getting", "let",
  "lets", "make", "makes", "made", "take", "takes", "took", "taken",
  "give", "gives", "gave", "given", "keep", "keeps", "kept",
  "come", "comes", "came", "coming", "going", "goes", "went", "gone",
  "know", "knows", "knew", "known", "think", "thinks", "thought",
  "say", "says", "said", "tell", "tells", "told", "ask", "asks", "asked",
  "see", "sees", "saw", "seen", "look", "looks", "looked", "looking",
  "find", "finds", "found", "want", "wants", "wanted", "put", "puts",
  "use", "uses", "used", "using", "try", "tries", "tried",
  "call", "calls", "called", "run", "runs", "show", "shows", "shown",
  "feel", "feels", "felt", "help", "helps", "helped",
  "set", "turn", "bring", "brings", "brought",
  "are", "not", "don", "didn", "doesn", "isn", "wasn", "weren",
  "won", "wouldn", "couldn", "shouldn", "hasn", "hadn", "haven",
  // adverbs & fillers
  "very", "really", "extremely", "quite", "rather", "almost", "already",
  "always", "never", "often", "sometimes", "usually", "still", "even",
  "just", "also", "too", "only", "well", "much", "many", "most",
  "more", "less", "least", "enough", "back", "then", "than",
  "now", "here", "there", "where", "when", "how", "why",
  // generic adjectives
  "good", "great", "best", "better", "nice", "fine", "big", "small",
  "new", "old", "first", "last", "next", "other", "same", "different",
  "right", "sure", "true", "real", "full", "free", "long", "high",
  "low", "able", "available", "easy", "hard", "open", "close",
  "friendly", "quick", "fast", "slow", "early", "late",
  // generic website/UI words
  "home", "page", "site", "website", "web", "online", "read", "view",
  "click", "learn", "visit", "contact", "request", "submit", "send",
  "welcome", "thanks", "thank", "please", "sorry", "hello",
  "services", "service", "support", "information", "info", "details",
  "latest", "update", "updates", "news", "blog", "post", "posts",
  "all", "top", "like", "way", "day", "time", "year", "today",
  "number", "part", "place", "case", "point", "group", "company",
  "world", "area", "work", "fact", "lot", "end", "bit",
]);

function tokenize(text: string): string[] {
  return text.toLowerCase().split(/\W+/).filter((w) => w.length >= 3 && !KEYWORD_STOP.has(w));
}

function topKeywordsFromPage(
  snapshot: { title: string | null; metaDescription: string | null; headings: string[] },
  limit = 24,
): string[] {
  const freq = new Map<string, number>();
  const addWeighted = (text: string, weight: number) => {
    for (const w of tokenize(text)) {
      freq.set(w, (freq.get(w) ?? 0) + weight);
    }
  };

  if (snapshot.title) addWeighted(snapshot.title, 3);
  if (snapshot.metaDescription) addWeighted(snapshot.metaDescription, 2);
  for (const h of snapshot.headings) addWeighted(h, 1);

  const allTexts: string[] = [];
  if (snapshot.title) allTexts.push(snapshot.title);
  if (snapshot.metaDescription) allTexts.push(snapshot.metaDescription);
  allTexts.push(...snapshot.headings);

  const bigrams = new Map<string, number>();
  const bigramFromHighValue = new Set<string>();
  for (let ti = 0; ti < allTexts.length; ti++) {
    const words = tokenize(allTexts[ti]);
    const isHighValue = ti < (snapshot.title ? 1 : 0) + (snapshot.metaDescription ? 1 : 0);
    for (let i = 0; i < words.length - 1; i++) {
      const bg = `${words[i]} ${words[i + 1]}`;
      bigrams.set(bg, (bigrams.get(bg) ?? 0) + 1);
      if (isHighValue) bigramFromHighValue.add(bg);
    }
  }

  const bigramEntries = [...bigrams.entries()]
    .filter(([bg, c]) => c >= 2 || bigramFromHighValue.has(bg) || bg.split(" ").some((w) => (freq.get(w) ?? 0) >= 2))
    .sort((a, b) => b[1] - a[1])
    .slice(0, Math.ceil(limit / 3));

  const usedInBigram = new Set<string>();
  for (const [bg] of bigramEntries) {
    for (const w of bg.split(" ")) usedInBigram.add(w);
  }

  const singleEntries = [...freq.entries()]
    .filter(([w]) => !usedInBigram.has(w))
    .sort((a, b) => b[1] - a[1]);

  const results: string[] = bigramEntries.map(([k]) => k);
  for (const [k] of singleEntries) {
    if (results.length >= limit) break;
    results.push(k);
  }
  return results;
}

function extractTechIndicatorsFromHtml(html: string): string[] {
  const t: string[] = [];
  if (html.includes("application/ld+json")) t.push("schema.org");
  if (html.includes("gtag(") || html.includes("google-analytics")) t.push("google-analytics");
  if (html.includes("fbq(") || html.includes("facebook-pixel")) t.push("facebook-pixel");
  if (html.includes("hotjar")) t.push("hotjar");
  if (html.includes("clarity.ms")) t.push("microsoft-clarity");
  return t;
}

function extractMeta(html: string): ExtractedMeta {
  const result: ExtractedMeta = { logoUrls: [], socialLinks: [] };

  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  if (titleMatch) result.title = titleMatch[1].replace(/<[^>]+>/g, "").trim().slice(0, 500);

  const metaDesc = html.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']*)["']/i) || html.match(/<meta[^>]+content=["']([^"']*)["'][^>]+name=["']description["']/i);
  if (metaDesc) result.metaDescription = metaDesc[1].trim().slice(0, 1000);

  const ogImage = html.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']*)["']/i) || html.match(/<meta[^>]+content=["']([^"']*)["'][^>]+property=["']og:image["']/i);
  if (ogImage) result.ogImage = ogImage[1].trim().slice(0, 2048);

  const theme = html.match(/<meta[^>]+name=["']theme-color["'][^>]+content=["']([^"']*)["']/i);
  if (theme) result.themeColor = theme[1].trim().slice(0, 32);

  const fav = html.match(/<link[^>]+rel=["'](?:icon|shortcut icon)["'][^>]+href=["']([^"']*)["']/i);
  if (fav) result.favicon = fav[1].trim().slice(0, 2048);

  const appleTouch = html.match(/<link[^>]+rel=["']apple-touch-icon["'][^>]+href=["']([^"']*)["']/i);
  if (appleTouch) result.appleTouchIcon = appleTouch[1].trim().slice(0, 2048);

  // Logo images: img with logo/brand/icon in class, id, or src
  const imgRegex = /<img[^>]+src=["']([^"']+)["'][^>]*(?:class=["'][^"']*(?:logo|brand|icon)[^"']*["']|id=["'][^"']*(?:logo|brand)[^"']*["']|[^>]*(?:class|id)=["'][^"']*(?:logo|brand|icon)[^"']*["'])[^>]*>/gi;
  const imgSrcRegex = /<img[^>]+(?:class=["'][^"']*(?:logo|brand|icon)[^"']*["']|id=["'][^"']*(?:logo|brand)[^"']*["'])[^>]+src=["']([^"']+)["']/gi;
  const logoPathRegex = /<img[^>]+src=["']([^"']*(?:\/logo|\/brand|\/icon|logo\.|brand\.|icon\.)[^"']*)["']/gi;
  const seenUrls = new Set<string>();
  for (const regex of [imgRegex, imgSrcRegex, logoPathRegex]) {
    let m;
    while ((m = regex.exec(html)) !== null) {
      const url = m[1].trim();
      if (url.length > 0 && url.length < 2048 && !seenUrls.has(url)) {
        seenUrls.add(url);
        result.logoUrls.push(url);
      }
    }
  }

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

/**
 * Comprehensive SEO score computation using 15+ factors.
 * Score breakdown:
 * - Title tag: 15 pts (presence + optimal length)
 * - Meta description: 12 pts (presence + optimal length)
 * - H1 heading: 10 pts (exactly one, with content)
 * - Heading structure: 8 pts (proper hierarchy)
 * - OG image: 5 pts
 * - Canonical URL: 5 pts
 * - HTTPS: 8 pts (critical for SEO)
 * - Mobile viewport: 7 pts
 * - Structured data: 7 pts
 * - Internal linking: 6 pts (good crawlability)
 * - Image alt text: 5 pts (accessibility/SEO)
 * - Content depth: 6 pts (word count / content signals)
 * - Page performance: 6 pts (response time / page size)
 */
interface EnhancedSeoInput {
  title?: string;
  metaDescription?: string;
  ogImage?: string;
  canonicalUrl?: string;
  h1Count?: number;
  h1Text?: string;
  headings?: string[];
  hasViewport?: boolean;
  isHttps?: boolean;
  hasStructuredData?: boolean;
  internalLinkCount?: number;
  imageCount?: number;
  imagesWithAlt?: number;
  wordCount?: number;
  estimatedContentCount?: number;
  responseTimeMs?: number;
  pageSizeKb?: number;
}

function computeSeoScore(meta: EnhancedSeoInput): number {
  let score = 0;
  const breakdown: Record<string, number> = {};

  // Title tag (15 pts max)
  if (meta.title) {
    const len = meta.title.length;
    if (len >= 30 && len <= 60) {
      score += 15;
      breakdown.title = 15;
    } else if (len >= 20 && len <= 70) {
      score += 10;
      breakdown.title = 10;
    } else {
      score += 5;
      breakdown.title = 5;
    }
  }

  // Meta description (12 pts max)
  if (meta.metaDescription) {
    const len = meta.metaDescription.length;
    if (len >= 120 && len <= 160) {
      score += 12;
      breakdown.metaDesc = 12;
    } else if (len >= 80 && len <= 200) {
      score += 8;
      breakdown.metaDesc = 8;
    } else {
      score += 4;
      breakdown.metaDesc = 4;
    }
  }

  // H1 heading (10 pts max)
  const h1Count = meta.h1Count ?? 0;
  if (h1Count === 1 && meta.h1Text && meta.h1Text.length >= 10) {
    score += 10;
    breakdown.h1 = 10;
  } else if (h1Count === 1) {
    score += 7;
    breakdown.h1 = 7;
  } else if (h1Count > 1) {
    score += 3; // Multiple H1s is suboptimal
    breakdown.h1 = 3;
  }

  // Heading structure (8 pts max)
  const headings = meta.headings ?? [];
  if (headings.length >= 3 && headings.length <= 15) {
    score += 8;
    breakdown.headings = 8;
  } else if (headings.length >= 1) {
    score += 4;
    breakdown.headings = 4;
  }

  // OG image (5 pts)
  if (meta.ogImage) {
    score += 5;
    breakdown.ogImage = 5;
  }

  // Canonical URL (5 pts)
  if (meta.canonicalUrl) {
    score += 5;
    breakdown.canonical = 5;
  }

  // HTTPS (8 pts - critical for SEO)
  if (meta.isHttps) {
    score += 8;
    breakdown.https = 8;
  }

  // Mobile viewport (7 pts)
  if (meta.hasViewport) {
    score += 7;
    breakdown.viewport = 7;
  }

  // Structured data (7 pts)
  if (meta.hasStructuredData) {
    score += 7;
    breakdown.structuredData = 7;
  }

  // Internal linking (6 pts max)
  const internalLinks = meta.internalLinkCount ?? 0;
  if (internalLinks >= 10) {
    score += 6;
    breakdown.internalLinks = 6;
  } else if (internalLinks >= 5) {
    score += 4;
    breakdown.internalLinks = 4;
  } else if (internalLinks >= 2) {
    score += 2;
    breakdown.internalLinks = 2;
  }

  // Image alt text (5 pts max)
  const imageCount = meta.imageCount ?? 0;
  const imagesWithAlt = meta.imagesWithAlt ?? 0;
  if (imageCount > 0) {
    const altRatio = imagesWithAlt / imageCount;
    if (altRatio >= 0.8) {
      score += 5;
      breakdown.imageAlt = 5;
    } else if (altRatio >= 0.5) {
      score += 3;
      breakdown.imageAlt = 3;
    } else {
      score += 1;
      breakdown.imageAlt = 1;
    }
  } else {
    // No images is neutral, not penalized
    score += 2;
    breakdown.imageAlt = 2;
  }

  // Content depth (6 pts max)
  const wordCount = meta.wordCount ?? 0;
  const contentCount = meta.estimatedContentCount ?? 0;
  if (wordCount >= 500 || contentCount >= 3) {
    score += 6;
    breakdown.contentDepth = 6;
  } else if (wordCount >= 200 || contentCount >= 1) {
    score += 3;
    breakdown.contentDepth = 3;
  }

  // Page performance (6 pts max) — penalize slow/heavy pages
  const responseTime = meta.responseTimeMs ?? 0;
  const pageSize = meta.pageSizeKb ?? 0;
  let perfScore = 6;
  if (responseTime > 5000) perfScore -= 3;
  else if (responseTime > 3000) perfScore -= 2;
  else if (responseTime > 2000) perfScore -= 1;
  if (pageSize > 3000) perfScore -= 2;
  else if (pageSize > 1500) perfScore -= 1;
  score += Math.max(0, perfScore);
  breakdown.performance = Math.max(0, perfScore);

  return Math.min(100, score);
}

function computeSeoScoreFromSnapshot(s: PageSnapshot, responseTimeMs?: number, pageSizeKb?: number): number {
  return computeSeoScore({
    title: s.title ?? undefined,
    metaDescription: s.metaDescription ?? undefined,
    ogImage: s.ogImage ?? undefined,
    canonicalUrl: s.canonicalUrl ?? undefined,
    h1Count: s.h1Count,
    h1Text: s.h1Text ?? undefined,
    headings: s.headings,
    hasViewport: s.hasViewport,
    isHttps: s.isHttps,
    hasStructuredData: s.hasStructuredData,
    internalLinkCount: s.internalLinkCount,
    imageCount: s.imageCount,
    imagesWithAlt: s.imagesWithAlt,
    wordCount: s.wordCount,
    estimatedContentCount: s.estimatedContentCount,
    responseTimeMs,
    pageSizeKb,
  });
}

function summarizeDiscoveryExtras(extras: unknown): string | null {
  if (!extras || typeof extras !== "object") return null;
  const o = extras as Record<string, unknown>;
  const qa = o.followUpQa;
  if (!Array.isArray(qa) || qa.length === 0) return null;
  const lines = qa
    .slice(0, 6)
    .map((item) => {
      if (item && typeof item === "object" && "q" in item) {
        const q = String((item as { q?: unknown }).q ?? "");
        const a = String((item as { a?: unknown }).a ?? "");
        if (!q && !a) return "";
        return a ? `${q}: ${a}` : q;
      }
      return "";
    })
    .filter(Boolean);
  return lines.length ? lines.join(" | ") : null;
}

/**
 * PRD-aligned 7-dimension Presence Score (deterministic, auditable).
 * Each dimension: 0-100, weighted average.
 */
const SCORE_WEIGHTS = {
  contentQuality: 0.15,
  postingConsistency: 0.1,
  engagementRate: 0.25,
  seoHealth: 0.15,
  brandVoiceConsistency: 0.1,
  sentimentHealth: 0.1,
  competitorGap: 0.15,
};

interface PresenceScoreInput {
  seoScore: number;
  socialCoverage: number;
  brandCompleteness: number;
  contentItemCount: number;
  benchmarkMedian: number;
  sentimentHealth: number;
}

function computePresenceScore(input: PresenceScoreInput): {
  total: number;
  breakdown: {
    contentQuality: number;
    postingConsistency: number;
    engagementRate: number;
    seoHealth: number;
    brandVoiceConsistency: number;
    sentimentHealth: number;
    competitorGap: number;
  };
  trend: "improving" | "declining" | "stable";
} {
  const seoHealth = Math.min(100, input.seoScore);

  const contentQuality = Math.min(100, Math.round(
    (input.seoScore * 0.4) + (input.brandCompleteness * 0.3) + (input.socialCoverage * 0.3)
  ));

  const postingConsistency = Math.min(100, Math.round(
    input.contentItemCount >= 20 ? 90 :
    input.contentItemCount >= 10 ? 70 :
    input.contentItemCount >= 5 ? 50 :
    input.contentItemCount >= 1 ? 30 : 10
  ));

  // Social presence & engagement: blend connected-platform coverage (already 0-100) with posting cadence
  const coveragePct = Math.min(100, input.socialCoverage);
  const engagementRate = Math.min(100, Math.round(coveragePct * 0.78 + postingConsistency * 0.22));

  const brandVoiceConsistency = Math.min(100, Math.round(input.brandCompleteness * 0.9));

  const sentimentHealth = Math.min(100, Math.max(0, Math.round(input.sentimentHealth)));

  const competitorGap = Math.min(100, Math.max(0, Math.round(
    50 + (((contentQuality + seoHealth) / 2 - input.benchmarkMedian) / Math.max(1, input.benchmarkMedian)) * 50
  )));

  const breakdown = {
    contentQuality,
    postingConsistency,
    engagementRate,
    seoHealth,
    brandVoiceConsistency,
    sentimentHealth,
    competitorGap,
  };

  const total = Math.min(100, Math.max(0, Math.round(
    breakdown.contentQuality * SCORE_WEIGHTS.contentQuality +
    breakdown.postingConsistency * SCORE_WEIGHTS.postingConsistency +
    breakdown.engagementRate * SCORE_WEIGHTS.engagementRate +
    breakdown.seoHealth * SCORE_WEIGHTS.seoHealth +
    breakdown.brandVoiceConsistency * SCORE_WEIGHTS.brandVoiceConsistency +
    breakdown.sentimentHealth * SCORE_WEIGHTS.sentimentHealth +
    breakdown.competitorGap * SCORE_WEIGHTS.competitorGap
  )));

  return { total, breakdown, trend: "stable" };
}

function platformFromUrl(url: string): string | null {
  const lower = url.toLowerCase();
  if (lower.includes("instagram.com")) return "instagram";
  if (lower.includes("facebook.com")) return "facebook";
  if (lower.includes("linkedin.com")) return "linkedin";
  if (lower.includes("twitter.com") || lower.includes("x.com")) return "twitter";
  if (lower.includes("tiktok.com")) return "tiktok";
  if (lower.includes("youtube.com")) return "youtube";
  return null;
}

function handleFromUrl(url: string): string | null {
  const match = url.match(/(?:instagram|facebook|tiktok)\.com\/(@?[a-zA-Z0-9_.]+)/i) ||
    url.match(/(?:twitter|x)\.com\/(@?[a-zA-Z0-9_]+)/i) ||
    url.match(/linkedin\.com\/(?:company|in)\/([a-zA-Z0-9_-]+)/i) ||
    url.match(/youtube\.com\/(?:@|channel\/|c\/)([a-zA-Z0-9_-]+)/i);
  return match ? match[1] : null;
}

/** Linked handles may use "x" while Pulse canonical list uses "twitter". */
function aliasesForPulseCoveragePlatform(canonical: string): string[] {
  const c = canonical.toLowerCase();
  if (c === "twitter") return ["twitter", "x"];
  return [c];
}

function handleCoversPulsePlatform(handlePlatformsLower: Set<string>, canonical: string): boolean {
  return aliasesForPulseCoveragePlatform(canonical).some((a) => handlePlatformsLower.has(a));
}

interface ContentFlaw {
  area: string;
  issue: string;
  fix: string;
  severity: "high" | "medium" | "low";
}

interface StrengtheningArea {
  area: string;
  description: string;
  example: string;
  before?: string;
  after?: string;
  impact: "high" | "medium" | "low";
}

interface PulseNarrative {
  executiveSummary: string;
  contentFlaws: ContentFlaw[];
  areasToStrengthen: StrengtheningArea[];
}

async function generatePulseNarrative(
  agencyId: string | null,
  context: {
    businessName: string;
    industry: string;
    websiteUrl?: string | null;
    score: number;
    scoreLabel: string;
    breakdown: Record<string, number>;
    siteTitle?: string | null;
    siteDescription?: string | null;
    ogImage?: string | null;
    seoNotes?: Record<string, unknown>;
    socialHandles: Array<{ platform: string; handle?: string | null; followers?: number | null }>;
    strengths: { website: string[]; social: string[]; brand: string[] };
    weaknesses: { website: string[]; social: string[]; brand: string[] };
    improvements: { website: string[]; social: string[]; brand: string[] };
    discoverySummary?: string | null;
    competitorDigest?: string;
    onlineFootprintDigest?: string;
    /** Inferred market (e.g. INDIA) — keeps narrative from recommending banned channels */
    primaryMarket?: string;
    pulseCoveragePlatforms?: string[];
    /** Explicitly banned platforms for this market (e.g. ["tiktok"] for India) */
    bannedPlatforms?: string[];
    /** Upcoming cultural moments in the next ~90 days */
    upcomingEvents?: Array<{
      name: string;
      date: string;
      commercialOpportunity?: string;
      hashtags?: string[];
    }>;
  }
): Promise<PulseNarrative> {
  const fallback: PulseNarrative = {
    executiveSummary: `${context.businessName} has a digital presence score of ${context.score}/100 (${context.scoreLabel}). ${context.score >= 70 ? "The brand has a solid foundation across key channels." : context.score >= 50 ? "There are several areas that need attention to improve overall digital health." : "Significant improvements are needed across website, social media, and brand assets to establish a strong digital presence."}`,
    contentFlaws: [],
    areasToStrengthen: [],
  };

  if (!context.seoNotes && context.socialHandles.length === 0 && context.score === 0) {
    return fallback;
  }

  // Build content flaws from SEO data
  const contentFlaws: ContentFlaw[] = [];
  const seoNotes = context.seoNotes as Record<string, unknown> | undefined;
  if (seoNotes) {
    if (!seoNotes.hasTitle) contentFlaws.push({ area: "Page Title", issue: "Your website has no <title> tag.", fix: `Add a descriptive title like "${context.businessName} | ${context.industry} Solutions"`, severity: "high" });
    else if (typeof seoNotes.titleLength === "number" && (seoNotes.titleLength < 30 || seoNotes.titleLength > 60))
      contentFlaws.push({ area: "Page Title Length", issue: `Title is ${seoNotes.titleLength} characters (ideal: 30–60).`, fix: `${seoNotes.titleLength < 30 ? "Expand" : "Shorten"} to include brand name + primary keyword. Example: "${context.businessName} | Premium ${context.industry} Services"`, severity: "medium" });

    if (!seoNotes.hasMetaDesc) contentFlaws.push({ area: "Meta Description", issue: "No meta description found.", fix: `Add a 120–160 character description: "${context.businessName} offers top ${context.industry.toLowerCase()} solutions. Contact us for a free consultation."`, severity: "high" });
    else if (typeof seoNotes.metaLength === "number" && (seoNotes.metaLength < 120 || seoNotes.metaLength > 160))
      contentFlaws.push({ area: "Meta Description Length", issue: `Meta description is ${seoNotes.metaLength} characters (ideal: 120–160).`, fix: `Adjust to ~140 characters with a clear call-to-action.`, severity: "medium" });

    if (!seoNotes.hasOgImage) contentFlaws.push({ area: "Social Share Image", issue: "No og:image meta tag found.", fix: "Add a 1200×630px branded image so links look professional when shared on social media.", severity: "high" });
  }

  try {
    const result = await runWithAiFallback(agencyId, "content", async ({ client, model }) => {
      const prompt = `You are a digital marketing expert. Analyze this brand's digital presence and provide actionable insights.

Brand: ${context.businessName}
Industry: ${context.industry}
Website: ${context.websiteUrl ?? "Not set"}
Presence Score: ${context.score}/100 (${context.scoreLabel})
Score Breakdown: ${JSON.stringify(context.breakdown)}

Website Title: ${context.siteTitle ?? "Not set"}
Meta Description: ${context.siteDescription ?? "Not set"}
OG Image: ${context.ogImage ? "Present" : "Missing"}

Social Platforms: ${context.socialHandles.map((h) => `${h.platform}: @${h.handle ?? "not set"}${h.followers != null ? ` (${h.followers.toLocaleString()} followers)` : ""}`).join(", ") || "None"}

Discovery session notes (from onboarding Q&A, if any): ${context.discoverySummary ?? "None captured"}

Competitive scan summary (crawled competitor sites from discovery — SEO signals & discovered social URLs; follower counts when available): ${context.competitorDigest ?? "No competitor URLs configured or scans unavailable."}

Broader online footprint (Wikipedia free lookup; optional Serper web search, NewsAPI, YouTube Data API — only cite numbers present in the digest): ${context.onlineFootprintDigest ?? "Not run."}

Regional / channel expectations: inferred market ${context.primaryMarket ?? "GLOBAL"}. Pulse evaluates presence on: ${(context.pulseCoveragePlatforms ?? []).join(", ") || "standard platforms"}. ${context.primaryMarket ? getRegionalStrategyComplianceAppendix(context.primaryMarket) : "Respect local laws: do not recommend platforms banned in the brand's operating countries."}${context.bannedPlatforms?.length ? ` STRICTLY BANNED PLATFORMS (DO NOT RECOMMEND UNDER ANY CIRCUMSTANCES): ${context.bannedPlatforms.join(", ")}. These are illegal or unavailable in this market.` : ""}

Upcoming cultural moments (next 90 days): ${
  context.upcomingEvents?.length
    ? context.upcomingEvents
        .slice(0, 8)
        .map(
          (e) =>
            `${e.name} (${e.date}${e.commercialOpportunity ? `, ${e.commercialOpportunity} opportunity` : ""})`,
        )
        .join("; ")
    : "None flagged in the current window — still align content with the brand's primary market seasons."
}

Current Strengths: ${[...context.strengths.website, ...context.strengths.social, ...context.strengths.brand].join("; ") || "None identified"}
Current Weaknesses: ${[...context.weaknesses.website, ...context.weaknesses.social, ...context.weaknesses.brand].join("; ") || "None identified"}
Improvement themes: ${[...context.improvements.website, ...context.improvements.social, ...context.improvements.brand].join("; ") || "None listed"}

In your executiveSummary, briefly acknowledge competitive positioning and online visibility (news/web/video signals) when data is provided — without inventing numbers. If competitor or footprint data is missing, say what was not configured.

Respond with a valid JSON object (no markdown, no code fences). Use this exact structure:
{
  "executiveSummary": "2-3 sentence plain-language summary of the brand's digital health, mentioning the most critical finding and the biggest opportunity",
  "areasToStrengthen": [
    {
      "area": "short label",
      "description": "why this matters",
      "example": "specific actionable suggestion with real example text",
      "before": "what they currently have (if applicable)",
      "after": "what it should look like",
      "impact": "high|medium|low"
    }
  ]
}

Provide 3-5 areasToStrengthen, each with concrete, brand-specific examples. Prioritize by impact.`;

      const response = await client.messages.create({ model, max_tokens: 1500, messages: [{ role: "user", content: prompt }] });
      const firstBlock = response.content?.[0];
      const rawText = firstBlock?.type === "text" ? (firstBlock as { text: string }).text : "";
      const text = (rawText ?? "").trim();
      const jsonMatch = text.match(/\{[\s\S]*\}/);
      if (!jsonMatch) throw new Error("No JSON found in AI response");
      const parsed = JSON.parse(jsonMatch[0]);

      // Filter out any recommendations for banned platforms
      const bannedLower = (context.bannedPlatforms ?? []).map((p) => p.toLowerCase());
      const mentionsBannedPlatform = (text: string): boolean => {
        const lower = text.toLowerCase();
        return bannedLower.some((banned) => lower.includes(banned));
      };

      let areas = Array.isArray(parsed.areasToStrengthen) ? parsed.areasToStrengthen.map((a: Record<string, unknown>) => ({
        area: String(a.area ?? ""),
        description: String(a.description ?? ""),
        example: String(a.example ?? ""),
        before: a.before ? String(a.before) : undefined,
        after: a.after ? String(a.after) : undefined,
        impact: ["high", "medium", "low"].includes(String(a.impact ?? "")) ? a.impact as "high" | "medium" | "low" : "medium",
      })) : [];

    // Remove any areas that primarily recommend banned platforms
    if (bannedLower.length > 0) {
      areas = areas.filter((a: { area: string; description: string; example: string }) => {
        const areaTitleMentionsBanned = bannedLower.some((b) => a.area.toLowerCase().includes(b));
        if (areaTitleMentionsBanned) return false;
        // Keep if only a minor mention in description/example (might be comparison context)
        return true;
      });
    }

      // Also filter banned platform mentions from executive summary
      let execSummary = typeof parsed.executiveSummary === "string" ? parsed.executiveSummary : fallback.executiveSummary;
      if (bannedLower.length > 0 && mentionsBannedPlatform(execSummary)) {
        // Replace mentions of banned platforms with a note about regional relevance
        for (const banned of bannedLower) {
          const regex = new RegExp(`\\b${banned}\\b`, "gi");
          execSummary = execSummary.replace(regex, "[unavailable in this market]");
        }
      }

      return {
        executiveSummary: execSummary,
        areasToStrengthen: areas,
      };
    });

    return {
      executiveSummary: result.executiveSummary,
      contentFlaws,
      areasToStrengthen: result.areasToStrengthen,
    };
  } catch (err) {
    console.warn("[pulse] AI narrative generation failed, using fallback:", err);
    return { ...fallback, contentFlaws };
  }
}

/** Check if the agency uses own API keys (exempts from pulse rate limit) */
async function hasOwnApiKeys(agencyId: string | null): Promise<boolean> {
  if (!agencyId) return false;
  const platformUrl = getServiceUrl("PLATFORM_SERVICE_URL", "http://localhost:4002");
  try {
    const res = await internalFetch(`${platformUrl}/internal/agency/${agencyId}/features`, { signal: AbortSignal.timeout(5000) });
    if (res.ok) {
      const data = await res.json();
      return data?.own_api === true;
    }
  } catch { /* ignore */ }
  return false;
}

const DAILY_PULSE_LIMIT = 7;

const PULSE_CACHE_MAX_AGE_MS = 60 * 60 * 1000; // 1 hour — skip re-scan if nothing changed

function computePulseFingerprint(client: {
  websiteUrl?: string | null;
  businessName: string;
  industry: string;
  competitorWebsites: string[];
  socialHandles: { platform: string; handle?: string | null; profileUrl?: string | null }[];
  connectedPlatforms: { accountHandle?: string | null }[];
}): string {
  const parts = [
    client.websiteUrl ?? "",
    client.businessName,
    client.industry,
    JSON.stringify([...client.competitorWebsites].sort()),
    JSON.stringify(
      client.socialHandles
        .map((h) => `${h.platform}:${h.handle ?? ""}:${h.profileUrl ?? ""}`)
        .sort(),
    ),
    JSON.stringify(
      client.connectedPlatforms
        .map((c) => c.accountHandle ?? "")
        .sort(),
    ),
  ];
  return createHash("sha256").update(parts.join("|")).digest("hex").slice(0, 16);
}

function pulseRunsTodayFromExtras(extras: unknown): { dayKey: string; count: number } {
  const dayKey = new Date().toISOString().slice(0, 10);
  const obj = extras && typeof extras === "object" && !Array.isArray(extras) ? (extras as Record<string, unknown>) : {};
  const lim = obj.pulseDailyLimit as { date?: string; count?: number } | undefined;
  if (lim?.date === dayKey && typeof lim.count === "number") return { dayKey, count: lim.count };
  return { dayKey, count: 0 };
}

/** Maps to HTTP responses when running Pulse from the dashboard route. */
export class PulseScanHttpError extends Error {
  constructor(
    message: string,
    public readonly statusCode: number,
    public readonly payload?: Record<string, unknown>
  ) {
    super(message);
    this.name = "PulseScanHttpError";
  }
}

/**
 * Full Pulse scan (crawl, footprint, score, narrative). Used by POST /pulse and internal cron.
 * `mode: "user"` enforces daily limits and increments pulseDailyLimit; `cron` skips both.
 */
export async function executePulseScan(
  clientId: string,
  agencyId: string | null,
  mode: "user" | "cron" = "user",
  options?: { force?: boolean }
) {
  const client = await prisma.client.findUnique({
    where: { id: clientId },
    include: {
      socialHandles: true,
      brandAssets: true,
      siteAnalyses: true,
      connectedPlatforms: { select: { accountHandle: true } },
    },
  });
  if (!client) {
    throw new PulseScanHttpError("Client not found", 404, { error: "Client not found" });
  }

  const pulseGate = canRunPulseCheck({
    websiteUrl: client.websiteUrl,
    lifecycleStatus: client.lifecycleStatus,
    socialHandles: client.socialHandles,
    connectedPlatforms: client.connectedPlatforms,
  });
  if (!pulseGate.ok) {
    throw new PulseScanHttpError(pulseGate.error, 400, { error: pulseGate.error, code: "PULSE_PREREQUISITES" });
  }

  const currentFingerprint = computePulseFingerprint(client);
  const lastFingerprint = (client as { pulseInputFingerprint?: string | null }).pulseInputFingerprint ?? null;
  const profileChanged = currentFingerprint !== lastFingerprint;
  const pulseAge = client.pulseGeneratedAt ? Date.now() - client.pulseGeneratedAt.getTime() : Infinity;

  if (mode === "user" && !options?.force && !profileChanged && pulseAge < PULSE_CACHE_MAX_AGE_MS && client.pulseReport) {
    return client as typeof client & { _pulseCached: true };
  }

  const { dayKey, count: runsToday } = pulseRunsTodayFromExtras(client.discoveryExtras);

  if (mode === "user") {
    const ownApi = await hasOwnApiKeys(agencyId);
    if (!ownApi && runsToday >= DAILY_PULSE_LIMIT && !profileChanged) {
      throw new PulseScanHttpError("Daily pulse limit reached", 429, {
        error: `Daily pulse limit reached for this brand (${DAILY_PULSE_LIMIT}/day). Agencies with own API keys get unlimited scans.`,
        limit: DAILY_PULSE_LIMIT,
        used: runsToday,
      });
    }
  }

  await prisma.client.update({ where: { id: clientId }, data: { onboardingStatus: "scanning" } });

  const insights: { insightType: string; title: string; description: string; platform: string; confidence: number }[] = [];
  const assetsCrawled: { type: string; name: string; url: string; stored: boolean }[] = [];
  let websiteScore = 0;
  let socialScore = 0;
  let brandScore = 0;
  let clientSiteHeadings: string[] = [];
  let clientSiteTitle: string | null = null;
  let clientSiteMeta: string | null = null;

  // --- Website crawl ---
  const websiteIsSocialUrl = client.websiteUrl ? isSocialProfileUrl(client.websiteUrl) : false;
  if (client.websiteUrl && !websiteIsSocialUrl) {
    const url = normalizeUrl(client.websiteUrl);
    const urlSafe = await validateExternalUrlWithDns(url).catch(() => ({ valid: false }));
    if (!urlSafe.valid) {
      console.warn(`[pulse] Skipping unsafe/private URL for ${client.id}: ${url}`);
    }
    if (urlSafe.valid) try {
      const html = await fetchHtmlWithRetries(url, 2);
      if (html) {
        clientSiteHeadings = extractHeadingsFromHtml(html);
        const meta = extractMeta(html);
        clientSiteTitle = meta.title ?? null;
        clientSiteMeta = meta.metaDescription ?? null;
        const techIndicators = extractTechIndicatorsFromHtml(html);
        websiteScore = computeSeoScore(meta);

        await prisma.clientSiteAnalysis.upsert({
          where: { clientId_url: { clientId, url } },
          create: {
            clientId,
            url,
            type: "client",
            title: meta.title ?? null,
            metaDescription: meta.metaDescription ?? null,
            ogImage: meta.ogImage ?? null,
            statusCode: 200,
            seoScore: websiteScore,
            seoNotes: {
              hasTitle: !!meta.title,
              hasMetaDesc: !!meta.metaDescription,
              hasOgImage: !!meta.ogImage,
              titleLength: meta.title?.length ?? 0,
              metaLength: meta.metaDescription?.length ?? 0,
              techIndicators,
            } as Prisma.InputJsonValue,
          },
          update: {
            title: meta.title ?? null,
            metaDescription: meta.metaDescription ?? null,
            ogImage: meta.ogImage ?? null,
            statusCode: 200,
            seoScore: websiteScore,
            seoNotes: {
              hasTitle: !!meta.title,
              hasMetaDesc: !!meta.metaDescription,
              hasOgImage: !!meta.ogImage,
              titleLength: meta.title?.length ?? 0,
              metaLength: meta.metaDescription?.length ?? 0,
              techIndicators,
            } as Prisma.InputJsonValue,
            crawledAt: new Date(),
          },
        });

        // Resolve relative URL to absolute
        const toAbs = (href: string) => (href.startsWith("http") ? href : new URL(href, url).toString());

        // Extract and store brand assets from website
        const storeAsset = async (type: string, name: string, assetUrl: string) => {
          const absUrl = toAbs(assetUrl);
          if (absUrl.length > 2048) return;
          try {
            const existing = await prisma.clientBrandAsset.findFirst({
              where: { clientId, notes: "auto-extracted", name },
            });
            if (existing) {
              await prisma.clientBrandAsset.update({ where: { id: existing.id }, data: { url: absUrl, type } });
            } else {
              await prisma.clientBrandAsset.create({
                data: { clientId, type, name, url: absUrl, notes: "auto-extracted", status: "pending_review" },
              });
            }
            assetsCrawled.push({ type, name, url: absUrl, stored: true });
          } catch {
            assetsCrawled.push({ type, name, url: absUrl, stored: false });
          }
        };

        if (meta.favicon) {
          await storeAsset("logo", "Website favicon", meta.favicon);
        }
        if (meta.appleTouchIcon) {
          await storeAsset("logo", "Apple touch icon", meta.appleTouchIcon);
        }
        if (meta.ogImage) {
          await storeAsset("og-image", "Social share image (og:image)", meta.ogImage);
        }
        for (let i = 0; i < Math.min(meta.logoUrls.length, 3); i++) {
          const logoUrl = meta.logoUrls[i];
          await storeAsset("logo", `Logo ${i + 1} (from page)`, logoUrl);
        }

        if (meta.themeColor) {
          await prisma.client.update({
            where: { id: clientId },
            data: { brandKit: { ...(typeof client.brandKit === "object" && client.brandKit ? client.brandKit as Record<string, unknown> : {}), primaryColor: meta.themeColor, source: "auto-extracted" } },
          });
          insights.push({ insightType: "brand_asset_found", title: "Brand color detected", description: `Primary brand color ${meta.themeColor} extracted from website.`, platform: "website", confidence: 0.8 });
        }

        // Cross-reference social links
        for (const socialUrl of meta.socialLinks) {
          const platform = platformFromUrl(socialUrl);
          const handle = handleFromUrl(socialUrl);
          if (platform && handle) {
            const exists = client.socialHandles.some((h) => h.platform === platform);
            if (!exists) {
              await prisma.clientSocialHandle.create({
                data: { clientId, platform, handle, profileUrl: socialUrl, notes: "auto-discovered from website" },
              }).catch(() => {});
              insights.push({ insightType: "social_discovered", title: `${platform} found on website`, description: `Social profile @${handle} discovered from website links.`, platform, confidence: 0.9 });
            }
          }
        }

        // Fallback: Serper web search when HTML has no social URLs (SPAs, client-rendered footers, etc.)
        if (meta.socialLinks.length === 0) {
          try {
            const searchUrls = await discoverSocialProfilesViaWebSearch(client.businessName);
            const existingPlatforms = new Set(
              (await prisma.clientSocialHandle.findMany({ where: { clientId }, select: { platform: true } }))
                .map((h) => h.platform.toLowerCase()),
            );
            for (const socialUrl of searchUrls) {
              const platform = platformFromUrl(socialUrl);
              const handle = handleFromUrl(socialUrl);
              if (!platform || !handle) continue;
              if (existingPlatforms.has(platform.toLowerCase())) continue;
              const created = await prisma.clientSocialHandle
                .create({
                  data: {
                    clientId,
                    platform,
                    handle,
                    profileUrl: socialUrl,
                    notes: "auto-discovered from web search",
                  },
                })
                .catch(() => null);
              if (created) {
                existingPlatforms.add(platform.toLowerCase());
                insights.push({
                  insightType: "social_discovered",
                  title: `${platform} found via web search`,
                  description: `Social profile @${handle} matched from public search (website had no discoverable social links in HTML).`,
                  platform,
                  confidence: 0.75,
                });
              }
            }
          } catch (err) {
            console.warn("[pulse] Web search social discovery failed:", err);
          }
        }

        if (!meta.title) insights.push({ insightType: "seo_gap", title: "Missing page title", description: "Your website has no <title> tag. This hurts search visibility.", platform: "website", confidence: 1.0 });
        if (!meta.metaDescription) insights.push({ insightType: "seo_gap", title: "Missing meta description", description: "No meta description found. Search engines will generate one from your page content.", platform: "website", confidence: 1.0 });
        if (!meta.ogImage) insights.push({ insightType: "seo_gap", title: "No Open Graph image", description: "When shared on social media, your link will appear without an image preview.", platform: "website", confidence: 1.0 });
        if (meta.title && (meta.title.length < 30 || meta.title.length > 60)) insights.push({ insightType: "seo_gap", title: "Title length not ideal", description: `Title is ${meta.title.length} characters. Ideal range is 30–60 for search results.`, platform: "website", confidence: 0.7 });

      } else {
        websiteScore = 10;
        insights.push({
          insightType: "seo_gap",
          title: "Website could not be fetched",
          description:
            "We could not load your homepage after retrying—check the URL, firewall, rate limits, or try again shortly.",
          platform: "website",
          confidence: 1.0,
        });
      }
    } catch (e) {
      websiteScore = 0;
      insights.push({ insightType: "seo_gap", title: "Website unreachable", description: "Could not connect to website. Check the URL is correct.", platform: "website", confidence: 1.0 });
    }
  } else if (websiteIsSocialUrl) {
    insights.push({ insightType: "seo_gap", title: "Website URL is a social profile", description: "The website URL points to a social media profile (e.g. Instagram, Facebook). Add your actual website domain to get a full presence analysis.", platform: "website", confidence: 1.0 });
  } else {
    insights.push({ insightType: "social_gap", title: "No website URL", description: "Add your website URL to get a full presence analysis.", platform: "website", confidence: 1.0 });
  }

  const market = getClientMarket({
    businessLocation: client.businessLocation,
    targetGeographies: client.targetGeographies,
  });

  // --- Social presence score (region-aware: e.g. India does not expect TikTok) ---
  const allHandles = await prisma.clientSocialHandle.findMany({ where: { clientId } });
  const majorPlatforms = getPulseCoveragePlatformIds(market);
  const coveredPlatforms = new Set(allHandles.map((h) => h.platform.toLowerCase()));
  const coveredCount = majorPlatforms.filter((p) => handleCoversPulsePlatform(coveredPlatforms, p)).length;
  const coverage = majorPlatforms.length > 0 ? coveredCount / majorPlatforms.length : 0;
  socialScore = Math.round(coverage * 100);

  for (const p of majorPlatforms) {
    if (!handleCoversPulsePlatform(coveredPlatforms, p)) {
      insights.push({ insightType: "social_gap", title: `No ${p} presence`, description: `Consider creating a ${p} presence to reach more of your audience.`, platform: p, confidence: 0.6 });
    }
  }

  // --- Fetch follower counts (best-effort) ---
  const handlesWithFollowers = allHandles.filter((h) => h.handle);
  let followerResults: Array<{ platform: string; handle: string; followers: number | null; profileUrl: string }> = [];
  let totalFollowers = 0;
  if (handlesWithFollowers.length > 0) {
    try {
      followerResults = await fetchFollowerCounts(
        handlesWithFollowers.map((h) => ({ platform: h.platform, handle: h.handle!, profileUrl: h.profileUrl ?? "" })),
        clientId,
      );
      for (let i = 0; i < followerResults.length; i++) {
        const fr = followerResults[i];
        if (fr.followers != null && fr.followers > 0) {
          totalFollowers += fr.followers;
          const matchingHandle = handlesWithFollowers[i];
          if (matchingHandle) {
            await prisma.clientSocialHandle.update({
              where: { id: matchingHandle.id },
              data: { followers: fr.followers, followersUpdatedAt: new Date() },
            }).catch(() => {});
          }
        }
      }
    } catch (err) {
      console.warn("[pulse] Follower count fetch failed:", err instanceof Error ? err.message : err);
    }
  }

  // Fall back to cached DB values for handles where live fetch returned null
  for (let i = 0; i < followerResults.length; i++) {
    if (followerResults[i].followers == null) {
      const cached = handlesWithFollowers[i];
      if (cached?.followers != null && cached.followers > 0) {
        followerResults[i].followers = cached.followers;
        totalFollowers += cached.followers;
      }
    }
  }
  // If we had no live results AND no cached results, also build followerResults from DB
  if (followerResults.length === 0 && handlesWithFollowers.length > 0) {
    for (const h of handlesWithFollowers) {
      const f = h.followers != null && h.followers > 0 ? h.followers : null;
      followerResults.push({ platform: h.platform, handle: h.handle!, followers: f, profileUrl: h.profileUrl ?? "" });
      if (f != null) totalFollowers += f;
    }
  }

  if (handlesWithFollowers.length > 0 && followerResults.filter((f) => f.followers != null).length === 0) {
    console.warn(`[pulse] Follower estimates: 0/${handlesWithFollowers.length} returned data (live + cached). Handles: ${handlesWithFollowers.map((h) => `${h.platform}:${h.handle}`).join(", ")}`);
  }

  const MAX_COMPETITORS_IN_PULSE = 10;
  const MAX_COMPETITOR_SOCIAL_FETCHES = 20;
  const discoverySummary = summarizeDiscoveryExtras(client.discoveryExtras);

  const ownSiteNorm = client.websiteUrl
    ? normalizeUrl(client.websiteUrl).toLowerCase().replace(/\/+$/, "")
    : null;
  const competitorUrls = (client.competitorWebsites ?? [])
    .map((u) => u.trim().toLowerCase().replace(/\/+$/, ""))
    .filter((u) => /^https?:\/\/.+/i.test(u))
    .filter((u) => !ownSiteNorm || u !== ownSiteNorm)
    .slice(0, MAX_COMPETITORS_IN_PULSE);

  type CompetitorPulseRow = {
    url: string;
    host: string;
    seoScore: number | null;
    title: string | null;
    techStack: string[];
    crawlOk: boolean;
    error?: string;
    socialProfiles: Array<{ platform: string; handle: string; profileUrl: string; followers: number | null }>;
    vsYourWebsite?: { yourSeoScore: number; competitorSeoScore: number; delta: number };
    followerComparison?: Array<{ platform: string; yours: number; theirs: number; delta: number }>;
    market?: string;
    ogImage?: string | null;
    estimatedContentCount?: number;
    conversionSignals?: string[];
    responseTimeMs?: number;
    pageSizeKb?: number;
    headingKeywords?: string[];
    keywordGaps?: string[];
  };

  type ScanOut = { base: Omit<CompetitorPulseRow, "socialProfiles">; links: string[] };

  const scanTasks = competitorUrls.map(async (rawUrl): Promise<ScanOut> => {
    const validation = validateExternalUrl(rawUrl);
    let host = rawUrl;
    try {
      host = new URL(rawUrl).hostname;
    } catch {
      /* keep */
    }
    if (!validation.valid) {
      return {
        base: {
          url: rawUrl,
          host,
          seoScore: null,
          title: null,
          techStack: [],
          crawlOk: false,
          error: validation.error ?? "Invalid URL",
          market,
        },
        links: [],
      };
    }
    const previousAnalysis = await prisma.clientSiteAnalysis.findFirst({
      where: { clientId, url: rawUrl, type: "competitor" },
      orderBy: { crawledAt: "desc" },
      select: { seoNotes: true, seoScore: true, title: true, metaDescription: true, ogImage: true },
    }).catch(() => null);
    try {
      const previousSnapshot = coercePageSnapshot(previousAnalysis?.seoNotes);
      const result = await scanCompetitorWebsite(rawUrl, previousSnapshot);

      const crawlOk =
        result.fetchOk && (
          !!result.snapshot.title ||
          !!result.snapshot.metaDescription ||
          result.snapshot.headings.length > 0 ||
          !!result.snapshot.ogImage ||
          result.snapshot.techIndicators.length > 0
        );

      if (crawlOk) {
        const compScore = computeSeoScoreFromSnapshot(result.snapshot, result.responseTimeMs, result.pageSizeKb);
        const seoNotesWithLinks = { ...result.snapshot, _socialLinks: result.socialLinks } as unknown as Prisma.InputJsonValue;
        await prisma.clientSiteAnalysis.upsert({
          where: { clientId_url: { clientId, url: rawUrl } },
          create: {
            clientId,
            url: rawUrl,
            type: "competitor",
            title: result.snapshot.title,
            metaDescription: result.snapshot.metaDescription,
            ogImage: result.snapshot.ogImage,
            statusCode: 200,
            seoScore: compScore,
            seoNotes: seoNotesWithLinks,
          },
          update: {
            title: result.snapshot.title,
            metaDescription: result.snapshot.metaDescription,
            ogImage: result.snapshot.ogImage,
            statusCode: 200,
            seoScore: compScore,
            seoNotes: seoNotesWithLinks,
            crawledAt: new Date(),
          },
        });

        const headingKeywords = topKeywordsFromPage(result.snapshot);
        const base: Omit<CompetitorPulseRow, "socialProfiles"> = {
          url: rawUrl,
          host,
          seoScore: compScore,
          title: result.snapshot.title,
          techStack: result.snapshot.techIndicators,
          crawlOk: true,
          market,
          ogImage: result.snapshot.ogImage,
          estimatedContentCount: result.snapshot.estimatedContentCount,
          conversionSignals: result.snapshot.conversionSignals,
          responseTimeMs: result.responseTimeMs,
          pageSizeKb: result.pageSizeKb,
          headingKeywords,
          vsYourWebsite:
            client.websiteUrl != null && websiteScore >= 0
              ? { yourSeoScore: websiteScore, competitorSeoScore: compScore, delta: websiteScore - compScore }
              : undefined,
        };
        return { base, links: result.socialLinks };
      }

      /* Crawl failed or returned empty — fall back to previously stored data */
      if (previousAnalysis) {
        const prevSnapshot = previousSnapshot ?? emptyPageSnapshot();
        const prevNotes = previousAnalysis.seoNotes as Record<string, unknown> | null | undefined;
        const cachedLinks = Array.isArray(prevNotes?._socialLinks) ? prevNotes!._socialLinks as string[] : [];
        const prevScore = previousAnalysis.seoScore ?? computeSeoScoreFromSnapshot(prevSnapshot);
        const headingKeywords = topKeywordsFromPage(prevSnapshot);
        const base: Omit<CompetitorPulseRow, "socialProfiles"> = {
          url: rawUrl,
          host,
          seoScore: prevScore,
          title: previousAnalysis.title ?? prevSnapshot.title,
          techStack: prevSnapshot.techIndicators,
          crawlOk: true,
          market,
          ogImage: previousAnalysis.ogImage ?? prevSnapshot.ogImage,
          estimatedContentCount: prevSnapshot.estimatedContentCount,
          conversionSignals: prevSnapshot.conversionSignals,
          responseTimeMs: 0,
          pageSizeKb: 0,
          headingKeywords,
          vsYourWebsite:
            client.websiteUrl != null && websiteScore >= 0
              ? { yourSeoScore: websiteScore, competitorSeoScore: prevScore, delta: websiteScore - prevScore }
              : undefined,
        };
        return { base, links: cachedLinks };
      }

      return {
        base: {
          url: rawUrl,
          host,
          seoScore: null,
          title: null,
          techStack: [],
          crawlOk: false,
          error: "Fetch failed — site may be unreachable from our servers",
          market,
        },
        links: [],
      };
    } catch (e) {
      const prevNotes = previousAnalysis?.seoNotes as Record<string, unknown> | null | undefined;
      const cachedLinks = Array.isArray(prevNotes?._socialLinks) ? prevNotes!._socialLinks as string[] : [];
      if (previousAnalysis) {
        const prevSnapshot = coercePageSnapshot(previousAnalysis.seoNotes) ?? emptyPageSnapshot();
        const prevScore = previousAnalysis.seoScore ?? computeSeoScoreFromSnapshot(prevSnapshot);
        return {
          base: {
            url: rawUrl,
            host,
            seoScore: prevScore,
            title: previousAnalysis.title ?? prevSnapshot.title,
            techStack: prevSnapshot.techIndicators,
            crawlOk: true,
            market,
            ogImage: previousAnalysis.ogImage ?? prevSnapshot.ogImage,
          },
          links: cachedLinks,
        };
      }
      return {
        base: {
          url: rawUrl,
          host,
          seoScore: null,
          title: null,
          techStack: [],
          crawlOk: false,
          error: e instanceof Error ? e.message : "Crawl failed",
          market,
        },
        links: cachedLinks,
      };
    }
  });

  const [footprintResult, scanOutputs] = await Promise.all([
    fetchOnlineFootprint({
      businessName: client.businessName,
      industry: client.industry,
      websiteUrl: client.websiteUrl,
    }),
    Promise.all(scanTasks),
  ]);
  const footprintChannels = footprintResult.channels;
  const footprintIntegrations = footprintResult.activeIntegrations;

  const failedFootprintChannels = footprintChannels.filter((ch) => ch.status === "error");
  if (failedFootprintChannels.length > 0) {
    void notifyPlatformAdmins({
      type: "system_scan_failure",
      title: "Pulse scan: data source errors",
      body: `${failedFootprintChannels.length} source(s) failed for "${client.businessName}": ${failedFootprintChannels.map((c) => c.label).join(", ")}`,
      link: "/admin/api-settings",
      metadata: {
        clientId,
        failedSources: failedFootprintChannels.map((c) => ({ label: c.label, note: c.note })),
      },
    });
  }

  const crawledOk = scanOutputs.filter((o) => o.base.crawlOk).length;
  const withSocialLinks = scanOutputs.filter((o) => o.links.length > 0).length;
  if (competitorUrls.length > 0) {
    console.info(`[pulse] Competitor scan: ${crawledOk}/${competitorUrls.length} crawled, ${withSocialLinks}/${competitorUrls.length} have social links. Total unique discoveries: pending.`);
    if (crawledOk === 0) {
      console.warn(`[pulse] Competitor crawl: 0/${competitorUrls.length} succeeded. URLs: ${competitorUrls.join(", ")}. Errors: ${scanOutputs.map((o) => o.base.error ?? "empty page").join("; ")}`);
    }
  }

  const socialDiscoveries: Array<{ platform: string; handle: string; profileUrl: string }> = [];
  for (const out of scanOutputs) {
    for (const socialUrl of out.links) {
      const platform = platformFromUrl(socialUrl);
      const handle = handleFromUrl(socialUrl);
      if (!platform || !handle) continue;
      const dupe = socialDiscoveries.some(
        (s) => s.platform === platform && s.handle.toLowerCase() === handle.toLowerCase()
      );
      if (!dupe) socialDiscoveries.push({ platform, handle, profileUrl: socialUrl });
    }
  }

  let compFollowerResults: Array<{ platform: string; handle: string; followers: number | null; profileUrl: string }> = [];
  const toFetchComp = socialDiscoveries.slice(0, MAX_COMPETITOR_SOCIAL_FETCHES);
  if (toFetchComp.length > 0) {
    try {
      compFollowerResults = await fetchFollowerCounts(toFetchComp);
      const fetched = compFollowerResults.filter((f) => f.followers != null).length;
      if (fetched < toFetchComp.length) {
        console.warn(`[pulse] Competitor followers: ${fetched}/${toFetchComp.length} returned data. Missing: ${compFollowerResults.filter((f) => f.followers == null).map((f) => `${f.platform}:${f.handle}`).join(", ")}`);
      }
    } catch (e) {
      console.warn("[pulse] Competitor follower fetch failed:", e);
    }
  }

  const competitorAnalysis: CompetitorPulseRow[] = scanOutputs.map((out) => {
    const socialProfiles = out.links
      .map((socialUrl) => {
        const platform = platformFromUrl(socialUrl);
        const handle = handleFromUrl(socialUrl);
        if (!platform || !handle) return null;
        const fr = compFollowerResults.find(
          (f) => f.platform === platform && f.handle.toLowerCase() === handle.toLowerCase()
        );
        return {
          platform,
          handle,
          profileUrl: socialUrl,
          followers: fr?.followers ?? null,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x != null)
      .slice(0, 8);
    return { ...out.base, socialProfiles };
  });

  const clientKeywordSet = new Set(topKeywordsFromPage({ title: clientSiteTitle, metaDescription: clientSiteMeta, headings: clientSiteHeadings }));
  for (const c of competitorAnalysis) {
    const hkw = c.headingKeywords ?? [];
    if (hkw.length > 0 && clientKeywordSet.size > 0) {
      c.keywordGaps = hkw.filter((kw) => !clientKeywordSet.has(kw)).slice(0, 15);
    }
  }

  // Store historical competitor snapshots for trend analysis (after gap computation)
  const snapshotPromises = competitorAnalysis.map(async (c) => {
    if (!c.crawlOk) return;
    const totalFollowers = c.socialProfiles.reduce((sum, p) => sum + (p.followers ?? 0), 0);
    try {
      await prisma.competitorSnapshot.create({
        data: {
          clientId,
          competitorUrl: c.url,
          host: c.host,
          seoScore: c.seoScore,
          totalFollowers: totalFollowers > 0 ? totalFollowers : null,
          estimatedContentCount: c.estimatedContentCount,
          responseTimeMs: c.responseTimeMs ? Math.round(c.responseTimeMs) : null,
          pageSizeKb: c.pageSizeKb ? Math.round(c.pageSizeKb) : null,
          conversionSignalCount: c.conversionSignals?.length ?? null,
          techStackCount: c.techStack.length,
          snapshotData: {
            title: c.title,
            market: c.market,
            techStack: c.techStack,
            conversionSignals: c.conversionSignals,
            socialProfiles: c.socialProfiles,
            keywordGaps: c.keywordGaps,
          } as Prisma.InputJsonValue,
        },
      });
    } catch (e) {
      console.warn(`[pulse] Failed to store competitor snapshot for ${c.host}:`, e);
    }
  });
  await Promise.all(snapshotPromises);

  for (const c of competitorAnalysis) {
    if (!c.vsYourWebsite || !c.crawlOk || c.seoScore == null) continue;
    const { delta, competitorSeoScore, yourSeoScore } = c.vsYourWebsite;
    if (delta <= -20) {
      insights.push({
        insightType: "competitor_gap",
        title: `Competitor ${c.host} shows stronger on-page SEO signals`,
        description: `Their public page checklist score is ~${competitorSeoScore}/100 vs your ~${yourSeoScore}/100. Compare titles, meta descriptions, and structured content.`,
        platform: "competitive",
        confidence: 0.75,
      });
    } else if (delta >= 20) {
      insights.push({
        insightType: "competitor_gap",
        title: `Ahead of ${c.host} on baseline SEO signals`,
        description: `Your on-page checklist score is higher (~${yourSeoScore} vs ~${competitorSeoScore}). Keep publishing and backlinks to defend the edge.`,
        platform: "competitive",
        confidence: 0.7,
      });
    }
  }

  const brandFollowersByPlatform = new Map<string, number>();
  for (const h of client.socialHandles) {
    const pl = h.platform.toLowerCase();
    const f = h.followers;
    if (f == null || f < 0) continue;
    const prev = brandFollowersByPlatform.get(pl);
    if (prev == null || f > prev) brandFollowersByPlatform.set(pl, f);
  }

  for (const c of competitorAnalysis) {
    const followerComparison: Array<{ platform: string; yours: number; theirs: number; delta: number }> = [];
    for (const sp of c.socialProfiles) {
      const pl = sp.platform.toLowerCase();
      const yours = brandFollowersByPlatform.get(pl);
      const theirs = sp.followers;
      if (yours == null || theirs == null) continue;
      followerComparison.push({ platform: sp.platform, yours, theirs, delta: yours - theirs });
      if (theirs > yours) {
        insights.push({
          insightType: "social_gap",
          title: `Competitor ${c.host} has more ${sp.platform} followers`,
          description: `They show ~${theirs.toLocaleString()} followers vs your ~${yours.toLocaleString()} on ${sp.platform}.`,
          platform: pl,
          confidence: 0.72,
        });
      } else if (yours > theirs) {
        insights.push({
          insightType: "social_discovered",
          title: `You lead ${c.host} on ${sp.platform}`,
          description: `You have ~${yours.toLocaleString()} followers vs their ~${theirs.toLocaleString()}.`,
          platform: pl,
          confidence: 0.68,
        });
      }
    }
    if (followerComparison.length) c.followerComparison = followerComparison;
  }

  const competitorDigest =
    competitorAnalysis.length === 0
      ? "No competitor websites listed in discovery."
      : competitorAnalysis
          .map((c) => {
            const parts: string[] = [
              `Competitor ${c.host} (market: ${c.market ?? market}) (${c.url})`,
              c.crawlOk ? "crawl ok" : `crawl failed${c.error ? `: ${c.error}` : ""}`,
            ];
            if (c.seoScore != null) parts.push(`on-page SEO checklist ~${c.seoScore}/100`);
            if (c.title) parts.push(`title: ${c.title.slice(0, 140)}`);
            if (c.techStack.length) parts.push(`tech/analytics hints: ${c.techStack.join(", ")}`);
            if (c.socialProfiles.length) {
              parts.push(
                `social discovered on their site: ${c.socialProfiles
                  .map((s) => `${s.platform} @${s.handle}${s.followers != null ? ` (~${s.followers} followers)` : ""}`)
                  .join("; ")}`
              );
            }
            if (c.followerComparison?.length) {
              parts.push(
                `follower vs your configured handles: ${c.followerComparison
                  .map((f) => `${f.platform} you ~${f.yours.toLocaleString()} vs them ~${f.theirs.toLocaleString()}`)
                  .join("; ")}`
              );
            }
            if (c.vsYourWebsite) {
              parts.push(
                `vs your site checklist: you ${c.vsYourWebsite.yourSeoScore}, them ${c.vsYourWebsite.competitorSeoScore} (delta ${c.vsYourWebsite.delta >= 0 ? "+" : ""}${c.vsYourWebsite.delta})`
              );
            }
            return parts.join(". ");
          })
          .join("\n");

  const onlineFootprintDigest = footprintChannels
    .map((ch) => {
      const src = ch.providerLabel ? `[${ch.providerLabel}] ` : "";
      if (ch.status === "ok" && ch.count != null) {
        return `${src}${ch.label}: ~${ch.count.toLocaleString()} results. ${ch.note ?? ""}`;
      }
      return `${src}${ch.label}: [${ch.status}]${ch.note ? ` ${ch.note}` : ""}`;
    })
    .join("\n");

  // --- Brand completeness score ---
  const brandAssetCount = await prisma.clientBrandAsset.count({ where: { clientId, status: "approved" } });
  const hasBrandKit = client.brandKit && typeof client.brandKit === "object" && Object.keys(client.brandKit as object).length > 0;
  let brandPoints = 0;
  if (brandAssetCount >= 1) brandPoints += 30;
  if (brandAssetCount >= 3) brandPoints += 20;
  if (hasBrandKit) brandPoints += 25;
  if (client.businessDescription && client.businessDescription.length > 50) brandPoints += 25;
  brandScore = Math.min(100, brandPoints);

  if (brandAssetCount === 0) insights.push({ insightType: "brand_gap", title: "No brand assets", description: "Upload your logo, brand guidelines, or other visual assets to the Brand Vault.", platform: "brand", confidence: 1.0 });

  // --- Content item count for posting consistency ---
  const contentItemCount = await prisma.contentItem.count({ where: { clientId } });

  // Benchmark median: platform-service first, then intelligence, then default 58
  let benchmarkMedian = 58;
  let benchmarkFromPlatform = false;
  const platformBase = getServiceUrl("PLATFORM_SERVICE_URL", "http://localhost:4002");
  try {
    const bmRes = await internalFetch(
      `${platformBase}/benchmarks?industry=${encodeURIComponent(client.industry)}&market=${encodeURIComponent(market)}`,
      { signal: AbortSignal.timeout(4000) }
    );
    if (bmRes.ok) {
      const row = await bmRes.json();
      const med =
        typeof row?.median === "number"
          ? row.median
          : typeof row?.percentile50 === "number"
            ? row.percentile50
            : null;
      if (med != null) {
        benchmarkMedian = med;
        benchmarkFromPlatform = true;
      }
    }
  } catch {
    /* use fallback */
  }
  if (!benchmarkFromPlatform) {
    const intelligenceBase = getServiceUrl("INTELLIGENCE_SERVICE_URL", "http://localhost:4007");
    try {
      const bmRes = await internalFetch(
        `${intelligenceBase}/intelligence/benchmarks?market=${encodeURIComponent(market)}&industry=${encodeURIComponent(client.industry)}`,
        { signal: AbortSignal.timeout(4000) }
      );
      if (bmRes.ok) {
        const bmData = await bmRes.json();
        const m = bmData?.medianPresenceScore;
        if (typeof m === "number") benchmarkMedian = m;
      }
    } catch {
      /* use default */
    }
  }

  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  const mentionAgg = await prisma.brandMention.aggregate({
    where: { clientId, createdAt: { gte: thirtyDaysAgo } },
    _avg: { sentimentScore: true },
    _count: { _all: true },
  });
  const mentionCount = mentionAgg._count._all;
  // Map [-1, 1] → [0, 100], same as GET /internal/listening/sentiment-score/:clientId
  const sentimentHealth =
    mentionCount > 0
      ? Math.round(((mentionAgg._avg.sentimentScore ?? 0) + 1) / 2 * 100)
      : 50;
  const sentimentHealthClamped = Math.min(100, Math.max(0, sentimentHealth));

  // --- Compute composite score (7-dimension PRD model) ---
  const { total, breakdown, trend } = computePresenceScore({
    seoScore: websiteScore,
    socialCoverage: socialScore,
    brandCompleteness: brandScore,
    contentItemCount,
    benchmarkMedian,
    sentimentHealth: sentimentHealthClamped,
  });

  let scoreLabel = "Critical";
  if (total >= 90) scoreLabel = "Excellent";
  else if (total >= 70) scoreLabel = "Strong";
  else if (total >= 50) scoreLabel = "Needs work";

  insights.unshift({
    insightType: "presence_score",
    title: `Presence Score: ${total}/100`,
    description: `Overall digital presence is "${scoreLabel}". Content Quality: ${breakdown.contentQuality}, Posting Consistency: ${breakdown.postingConsistency}, Engagement: ${breakdown.engagementRate}, SEO: ${breakdown.seoHealth}, Brand Voice: ${breakdown.brandVoiceConsistency}, Sentiment Health: ${breakdown.sentimentHealth}, Competitor Gap: ${breakdown.competitorGap}. Benchmark median: ${benchmarkMedian}.`,
    platform: "overall",
    confidence: 1.0,
  });

  // --- Persist insights ---
  await prisma.clientInsight.deleteMany({
    where: {
      clientId,
      insightType: {
        in: [
          "presence_score",
          "seo_gap",
          "social_gap",
          "social_discovered",
          "brand_gap",
          "brand_asset_found",
          "competitor_gap",
        ],
      },
    },
  });
  if (insights.length > 0) {
    await prisma.clientInsight.createMany({ data: insights.map((i) => ({ clientId, ...i })) });
  }

  // --- Build detailed pulse report ---
  const site = await prisma.clientSiteAnalysis.findFirst({ where: { clientId }, orderBy: { crawledAt: "desc" } });
  const siteNotes = (site?.seoNotes as { hasTitle?: boolean; hasMetaDesc?: boolean; hasOgImage?: boolean; titleLength?: number; metaLength?: number }) ?? {};
  const reportWins = insights.filter((i) => ["social_discovered", "brand_asset_found"].includes(i.insightType));
  const reportGaps = insights.filter((i) => ["seo_gap", "social_gap", "brand_gap"].includes(i.insightType));

  // Strengths — what's working well
  const strengths: {
    website: Array<{ title: string; description: string }>;
    social: Array<{ platform?: string; title: string; description: string }>;
    brand: Array<{ title: string; description: string }>;
  } = { website: [], social: [], brand: [] };

  if (client.websiteUrl && websiteScore > 0) {
    strengths.website.push({ title: "Website reachable", description: "Your website is accessible and has been successfully crawled for analysis." });
    if (site?.title) strengths.website.push({ title: "Page title present", description: `Your page has a title tag set, which helps search engines understand your page. Current length: ${siteNotes.titleLength ?? site.title.length} characters.` });
    if (site?.metaDescription) strengths.website.push({ title: "Meta description present", description: `Your page has a meta description for search results. Length: ${siteNotes.metaLength ?? site.metaDescription.length} characters — helps with click-through rates.` });
    if (site?.ogImage) strengths.website.push({ title: "Open Graph image set", description: "When your link is shared on social media, it displays a preview image — improving engagement and brand visibility." });
    if (assetsCrawled.length > 0) strengths.website.push({ title: "Brand assets found", description: `${assetsCrawled.length} brand asset(s) (favicon, logo, og:image) were extracted from your website and stored in the Brand Vault.` });
  }
  for (const w of reportWins) {
    if (w.insightType === "brand_asset_found") strengths.brand.push({ title: w.title, description: w.description });
    else strengths.social.push({ platform: w.platform, title: w.title, description: w.description });
  }
  if (allHandles.length > 0) strengths.social.push({ title: "Social presence linked", description: `${allHandles.length} social platform(s) connected or discovered. This establishes your brand across multiple channels.` });
  if (brandAssetCount > 0) strengths.brand.push({ title: "Brand assets in vault", description: `${brandAssetCount} brand asset(s) stored in Brand Vault — logos and visual identity are ready for content creation.` });

  // Weaknesses — what's lacking or problematic
  const weaknesses: {
    website: Array<{ title: string; description: string }>;
    social: Array<{ platform?: string; title: string; description: string }>;
    brand: Array<{ title: string; description: string }>;
  } = { website: [], social: [], brand: [] };

  for (const g of reportGaps) {
    const item = { title: g.title, description: g.description };
    if (g.platform === "website") weaknesses.website.push(item);
    else if (g.platform === "brand") weaknesses.brand.push(item);
    else weaknesses.social.push({ platform: g.platform, ...item });
  }

  // Improvements with recommendations
  const improvements: {
    website: Array<{ area: string; detail: string; recommendation: string; priority: "high" | "medium" | "low" }>;
    social: Array<{ area: string; detail: string; recommendation: string; platform?: string; priority: "high" | "medium" | "low" }>;
    brand: Array<{ area: string; detail: string; recommendation: string; priority: "high" | "medium" | "low" }>;
  } = { website: [], social: [], brand: [] };

  const improvementRecs: Record<string, { detail: string; recommendation: string; priority: "high" | "medium" | "low" }> = {
    "Missing page title": { detail: "No <title> tag found in the page HTML.", recommendation: "Add a unique, descriptive title (30–60 characters) to every page. Include your brand name and a relevant keyword. Example: \"Acme Co | Best Widgets in Mumbai\".", priority: "high" },
    "Missing meta description": { detail: "No meta description tag found.", recommendation: "Add a meta description (120–160 characters) that summarizes the page and includes a call-to-action. This appears in search results and affects click-through rates.", priority: "high" },
    "No Open Graph image": { detail: "og:image meta tag is missing.", recommendation: "Add an Open Graph image (1200×630px recommended) so your links display a rich preview when shared on Facebook, LinkedIn, Twitter, etc.", priority: "high" },
    "Title length not ideal": { detail: `Current title is ${siteNotes.titleLength ?? 0} characters.`, recommendation: "Keep titles between 30–60 characters for optimal display in search results. Shorten or expand as needed.", priority: "medium" },
    "Website returned error": { detail: "The website returned an HTTP error when accessed.", recommendation: "Fix the server error or check your hosting. Search engines may not index pages that return errors.", priority: "high" },
    "Website unreachable": { detail: "Could not connect to the website URL.", recommendation: "Verify the URL is correct, the site is online, and not blocking automated requests. Ensure SSL certificate is valid.", priority: "high" },
    "No website URL": { detail: "No website URL has been added for this brand.", recommendation: "Add the brand's website URL in profile settings to enable full presence analysis and SEO checks.", priority: "medium" },
    "Website URL is a social profile": { detail: "The website URL points to a social media profile instead of an actual website.", recommendation: "Update the website URL field to your actual business domain (e.g. yourbrand.com). Social profiles are analyzed separately.", priority: "high" },
    "No Instagram presence": { detail: "No Instagram account linked.", recommendation: "Create an Instagram business account and connect it. Instagram is essential for visual brands and B2C engagement.", priority: "medium" },
    "No Facebook presence": { detail: "No Facebook page linked.", recommendation: "Create a Facebook business page and connect it. Facebook offers broad reach and targeted advertising.", priority: "medium" },
    "No LinkedIn presence": { detail: "No LinkedIn company page linked.", recommendation: "Create a LinkedIn company page for B2B credibility and professional networking.", priority: "medium" },
    "No Twitter presence": { detail: "No X (Twitter) account linked.", recommendation: "Consider a Twitter/X presence for real-time updates and industry conversations.", priority: "low" },
    "No TikTok presence": { detail: "No TikTok account linked.", recommendation: "TikTok can reach younger demographics — consider if it fits your target audience.", priority: "low" },
    "No whatsapp presence": { detail: "No WhatsApp Business channel linked.", recommendation: "In many markets WhatsApp is a primary discovery and support channel — add a business profile if it fits your audience.", priority: "low" },
    "No YouTube presence": { detail: "No YouTube channel linked.", recommendation: "YouTube is ideal for video content and tutorials — add if relevant to your content strategy.", priority: "medium" },
    "No brand assets": { detail: "No logos or brand assets in the Brand Vault.", recommendation: "Upload your logo (PNG with transparency), brand guidelines, and key visual assets. This enables consistent branding across all content.", priority: "high" },
  };

  for (const g of reportGaps) {
    const rec = improvementRecs[g.title] ?? { detail: g.description, recommendation: `Address this gap: ${g.title}. Review the analysis above for context.`, priority: "medium" as const };
    const item = { area: g.title, detail: rec.detail, recommendation: rec.recommendation, priority: rec.priority };
    if (g.platform === "website") improvements.website.push(item);
    else if (g.platform === "brand") improvements.brand.push(item);
    else improvements.social.push({ ...item, platform: g.platform });
  }

  // Legacy inPlace for backwards compatibility
  const inPlace: { website: string[]; social: string[]; brand: string[] } = { website: [], social: [], brand: [] };
  for (const s of strengths.website) inPlace.website.push(s.title);
  for (const s of strengths.social) inPlace.social.push(s.title);
  for (const s of strengths.brand) inPlace.brand.push(s.title);
  const legacyImprovements: { website: string[]; social: string[]; brand: string[] } = { website: [], social: [], brand: [] };
  for (const i of improvements.website) legacyImprovements.website.push(i.area);
  for (const i of improvements.social) legacyImprovements.social.push(i.area);
  for (const i of improvements.brand) legacyImprovements.brand.push(i.area);

  const regionalContext = await getRegionalContext(market, client.industry).catch(() => ({}));
  const upcomingEvents =
    market !== "GLOBAL"
      ? getUpcomingCalendarEntries({ market, withinDays: 90 }).map((e) => ({
          name: e.name,
          date: e.date,
          commercialOpportunity: e.commercialOpportunity,
          hashtags: e.hashtags,
        }))
      : [];

  // --- AI-powered Pulse Narrative ---
  const refreshedHandles = await prisma.clientSocialHandle.findMany({ where: { clientId } });

  let narrative: PulseNarrative = {
    executiveSummary: "",
    contentFlaws: [],
    areasToStrengthen: [],
  };
  try {
    narrative = await generatePulseNarrative(client.agencyId, {
      businessName: client.businessName,
      industry: client.industry,
      websiteUrl: client.websiteUrl,
      score: total,
      scoreLabel,
      breakdown,
      siteTitle: site?.title,
      siteDescription: site?.metaDescription,
      ogImage: site?.ogImage,
      seoNotes: siteNotes,
      socialHandles: refreshedHandles.map((h) => ({ platform: h.platform, handle: h.handle, followers: h.followers })),
      strengths: { website: strengths.website.map((s) => s.title), social: strengths.social.map((s) => s.title), brand: strengths.brand.map((s) => s.title) },
      weaknesses: { website: weaknesses.website.map((w) => w.title), social: weaknesses.social.map((w) => w.title), brand: weaknesses.brand.map((w) => w.title) },
      improvements: { website: improvements.website.map((i) => i.area), social: improvements.social.map((i) => i.area), brand: improvements.brand.map((i) => i.area) },
      discoverySummary,
      competitorDigest,
      onlineFootprintDigest,
      primaryMarket: market,
      pulseCoveragePlatforms: majorPlatforms,
      bannedPlatforms: excludedSocialPlatformsForMarket(market),
      upcomingEvents,
    });
  } catch (err) {
    console.warn("[pulse] Narrative generation failed:", err);
  }

  // --- Social profiles with follower data ---
  const socialProfiles = refreshedHandles.map((h) => ({
    platform: h.platform,
    handle: h.handle,
    profileUrl: h.profileUrl,
    followers: h.followers,
    followersUpdatedAt: h.followersUpdatedAt?.toISOString() ?? null,
  }));

  const scanCoverage = [
    {
      id: "website",
      label: "Primary website HTML & SEO meta crawl",
      completed: Boolean(client.websiteUrl) && !websiteIsSocialUrl,
      detail: client.websiteUrl
        ? websiteIsSocialUrl
          ? `${normalizeUrl(client.websiteUrl)} (social profile, not crawled as website)`
          : normalizeUrl(client.websiteUrl)
        : undefined,
    },
    {
      id: "social_registry",
      label: "Social profiles linked to this brand",
      completed: allHandles.length > 0,
      detail: `${allHandles.length} profile(s)`,
    },
    {
      id: "social_reach_estimates",
      label: "Public follower / subscriber estimates",
      completed: followerResults.some((f) => f.followers != null),
      detail: `${followerResults.filter((f) => f.followers != null).length} platform(s) with data`,
    },
    {
      id: "competitor_sites",
      label: "Competitor website analysis",
      completed: competitorUrls.length > 0,
      detail: `${competitorAnalysis.filter((c) => c.crawlOk).length} of ${Math.max(competitorUrls.length, 1)} competitor site${competitorUrls.length !== 1 ? "s" : ""} crawled`,
    },
    {
      id: "competitor_social",
      label: "Competitor social media profiles",
      completed: socialDiscoveries.length > 0,
      detail: `${toFetchComp.length} profile${toFetchComp.length !== 1 ? "s" : ""} sampled for audience comparison`,
    },
    {
      id: "discovery_qa",
      label: "Discovery session Q&A context",
      completed: Boolean(discoverySummary),
      detail: discoverySummary
        ? discoverySummary.length > 180
          ? `${discoverySummary.slice(0, 180)}…`
          : discoverySummary
        : undefined,
    },
    {
      id: "market_benchmarks",
      label: "Regional & industry benchmarks",
      completed: true,
      detail: `Median presence score in your category: ${benchmarkMedian}`,
    },
    {
      id: "footprint_wikipedia",
      label: "Wikipedia presence check",
      completed: footprintChannels.some((c) => c.id === "wikipedia" && c.status === "ok"),
      detail: (() => {
        const w = footprintChannels.find((c) => c.id === "wikipedia");
        if (w?.status === "ok" && w.count != null) return `${w.count} article title match${w.count !== 1 ? "es" : ""}`;
        if (w?.status === "error") return "Lookup failed — will retry next scan";
        return "Checks English Wikipedia for brand mentions";
      })(),
    },
    {
      id: "footprint_web_search",
      label: "Google web search mentions",
      completed: footprintIntegrations.webSearch && footprintChannels.some((c) => c.provider === "serper" && c.status === "ok"),
      detail: footprintIntegrations.webSearch
        ? (() => {
            const isSearch = (c: { provider?: string }) => c.provider === "serper";
            const okCount = footprintChannels.filter((c) => isSearch(c) && c.status === "ok").length;
            const errCount = footprintChannels.filter((c) => isSearch(c) && c.status === "error").length;
            if (errCount > 0 && okCount === 0) return "Search queries failed — check SERPER_API_KEY configuration";
            return `${okCount} search quer${okCount !== 1 ? "ies" : "y"} returned results`;
          })()
        : "Not enabled — set SERPER_API_KEY in server settings to expand coverage",
    },
    {
      id: "footprint_newsapi",
      label: "News article coverage",
      completed: footprintIntegrations.newsApi && footprintChannels.some((c) => c.id === "newsapi_everything" && c.status === "ok"),
      detail: footprintIntegrations.newsApi
        ? (() => {
            const nch = footprintChannels.find((c) => c.id === "newsapi_everything");
            if (nch?.status === "ok" && nch.count != null) return `${nch.count} article${nch.count !== 1 ? "s" : ""} found in recent news`;
            if (nch?.status === "error") return "News lookup failed — check API key";
            return "News article search active";
          })()
        : "Not enabled — configure in server settings for news monitoring",
    },
    {
      id: "footprint_youtube_data",
      label: "YouTube video mentions",
      completed: footprintIntegrations.youtubeDataApi && footprintChannels.some((c) => c.id === "youtube_data_api" && c.status === "ok"),
      detail: footprintIntegrations.youtubeDataApi
        ? (() => {
            const ych = footprintChannels.find((c) => c.id === "youtube_data_api");
            if (ych?.status === "ok" && ych.count != null) return `~${ych.count.toLocaleString()} video${ych.count !== 1 ? "s" : ""} found`;
            if (ych?.status === "error") return "Video search failed — check API key";
            return "YouTube video search active";
          })()
        : "Not enabled — configure in server settings for video monitoring",
    },
  ];

  const pulseReport = {
    generatedAt: new Date().toISOString(),
    score: total,
    scoreLabel,
    trend,
    breakdown,
    rawDimensions: { website: websiteScore, social: socialScore, brand: brandScore },
    benchmarkMedian,
    clientName: client.businessName,
    websiteUrl: client.websiteUrl ?? undefined,
    market,
    strengths,
    weaknesses,
    improvements,
    inPlace,
    improvementsLegacy: legacyImprovements,
    assetsCrawled,
    regionalContext,
    // New narrative fields
    narrative: narrative.executiveSummary,
    contentFlaws: narrative.contentFlaws,
    areasToStrengthen: narrative.areasToStrengthen,
    socialProfiles,
    totalFollowers,
    discoverySummary: discoverySummary ?? undefined,
    competitorAnalysis,
    onlineFootprint: {
      generatedAt: new Date().toISOString(),
      channels: footprintChannels,
      activeIntegrations: footprintIntegrations,
    },
    scanCoverage,
  };

  const mergedExtras =
    client.discoveryExtras && typeof client.discoveryExtras === "object" && !Array.isArray(client.discoveryExtras)
      ? { ...(client.discoveryExtras as Record<string, unknown>) }
      : {};
  if (mode === "user") {
    mergedExtras.pulseDailyLimit = { date: dayKey, count: runsToday + 1 };
  }

  // --- Update client ---
  const updated = await prisma.client.update({
    where: { id: clientId },
    data: {
      presenceScore: total,
      presenceBreakdown: { ...breakdown, rawDimensions: { website: websiteScore, social: socialScore, brand: brandScore } } as Prisma.InputJsonValue,
      pulseGeneratedAt: new Date(),
      pulseInputFingerprint: currentFingerprint,
      onboardingStatus: "pulse_ready",
      pulseReport: pulseReport as unknown as Prisma.InputJsonValue,
      discoveryExtras: mergedExtras as Prisma.InputJsonValue,
    },
    include: { insights: { orderBy: { createdAt: "desc" }, take: 30 }, socialHandles: true, siteAnalyses: { orderBy: { crawledAt: "desc" } } },
  });

  return updated;
}
