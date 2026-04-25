import { getServiceUrl } from "./env";
import { internalFetch } from "./internal-fetch";

export type TrendTagCategory = "hashtag" | "audio" | "visual_trend" | "keyword" | "format";

export interface TrendTag {
  id: string;
  label: string;
  category: TrendTagCategory;
  icon: string;
  trendStrength: number;
  promptInjection: string;
  /** Present when derived from live platform / search signals (vs AI-only enrichment). */
  source?: "verified" | "ai";
}

interface CacheEntry {
  tags: TrendTag[];
  expiresAt: number;
}

const cache = new Map<string, CacheEntry>();
const TTL_MS = 60 * 60 * 1000;

function strengthForIndex(i: number, n: number): number {
  if (n <= 0) return 70;
  return Math.max(55, 90 - i * Math.min(8, Math.floor(80 / Math.max(n, 1))));
}

function normTag(s: string): string {
  return s.replace(/^#/, "").trim().toLowerCase();
}

/** Build TrendTag list from a trend report response */
export function buildTrendTagsFromReport(raw: Record<string, unknown>): TrendTag[] {
  const out: TrendTag[] = [];
  let id = 0;

  const pv = raw.platformVerified as { hashtags?: unknown; searchQueries?: unknown } | undefined;
  const verifiedHashtags = new Set(
    (Array.isArray(pv?.hashtags) ? pv.hashtags : []).map((x) => normTag(String(x)))
  );
  const verifiedQueries = new Set(
    (Array.isArray(pv?.searchQueries) ? pv.searchQueries : []).map((x) => String(x).trim().toLowerCase())
  );

  const hashtags = Array.isArray(raw.trendingHashtags) ? raw.trendingHashtags : [];
  hashtags.forEach((h, i) => {
    const label = typeof h === "string" ? h : String(h);
    const withHash = label.startsWith("#") ? label : `#${label}`;
    const verified = verifiedHashtags.has(normTag(withHash));
    out.push({
      id: `hashtag-${id++}`,
      label: withHash,
      category: "hashtag",
      icon: "📈",
      trendStrength: verified ? Math.min(95, 88 + i) : strengthForIndex(i, hashtags.length),
      promptInjection: `Incorporate trending hashtag / theme: ${withHash}.`,
      source: verified ? "verified" : "ai",
    });
  });

  const topics = Array.isArray(raw.trendingTopics) ? raw.trendingTopics : [];
  topics.forEach((t, i) => {
    const label = typeof t === "string" ? t : String(t);
    const verified = verifiedQueries.has(label.trim().toLowerCase());
    out.push({
      id: `keyword-${id++}`,
      label,
      category: "keyword",
      icon: "🗣",
      trendStrength: verified ? Math.min(95, 85 + i) : strengthForIndex(i, topics.length),
      promptInjection: `Lean into this topic / keyword: ${label}.`,
      source: verified ? "verified" : "ai",
    });
  });

  const formats = Array.isArray(raw.contentFormatTrends) ? raw.contentFormatTrends : [];
  formats.forEach((f, i) => {
    const label = typeof f === "string" ? f : String(f);
    out.push({
      id: `format-${id++}`,
      label,
      category: "format",
      icon: "🎬",
      trendStrength: strengthForIndex(i, formats.length),
      promptInjection: `Align format with this content trend: ${label}.`,
    });
  });

  const insights = Array.isArray(raw.audienceBehaviorInsights) ? raw.audienceBehaviorInsights : [];
  insights.forEach((x, i) => {
    const label = typeof x === "string" ? x : String(x);
    const isAudio = /audio|sound|music|viral track/i.test(label);
    out.push({
      id: `insight-${id++}`,
      label,
      category: isAudio ? "audio" : "visual_trend",
      icon: isAudio ? "🎵" : "📸",
      trendStrength: strengthForIndex(i, insights.length),
      promptInjection: `Reflect this audience / platform behavior: ${label}.`,
    });
  });

  return out;
}

export async function fetchTrendTagsForClient(clientId: string, platform = "instagram"): Promise<TrendTag[]> {
  const key = `${clientId}:${platform}`;
  const now = Date.now();
  const hit = cache.get(key);
  if (hit && hit.expiresAt > now) return hit.tags;

  const socialUrl = getServiceUrl("SOCIAL_SERVICE_URL", "http://localhost:4004").replace(/\/$/, "");
  const res = await internalFetch(`${socialUrl}/internal/trends/${clientId}?platform=${encodeURIComponent(platform)}`);
  if (!res.ok) {
    const empty: TrendTag[] = [];
    cache.set(key, { tags: empty, expiresAt: now + 5 * 60 * 1000 });
    return empty;
  }
  const raw = (await res.json()) as Record<string, unknown>;
  const tags = buildTrendTagsFromReport(raw);
  cache.set(key, { tags, expiresAt: now + TTL_MS });
  return tags;
}

export function resolveTrendContext(
  allTags: TrendTag[],
  selectedIds: string[] | undefined,
  optimizeForTrends: boolean,
): string {
  const set = new Set(selectedIds?.filter(Boolean) ?? []);
  let chosen: TrendTag[] = [];
  if (optimizeForTrends) {
    chosen = allTags.filter((t) => t.trendStrength > 70);
  } else if (set.size) {
    chosen = allTags.filter((t) => set.has(t.id));
  }
  if (chosen.length === 0) return "";
  return chosen.map((t) => t.promptInjection).join(" ");
}
