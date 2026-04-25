/**
 * Real platform trend signals (best-effort). Failures are non-fatal for callers.
 */

export type MetaTrendResult = { hashtags: string[]; error?: string };
export type TikTokTrendResult = { hashtags: string[]; note?: string };
export type GoogleTrendResult = { queries: string[]; error?: string };

function extractHashtags(text: string, limit = 30): string[] {
  const set = new Set<string>();
  const re = /#([\p{L}\p{N}_]+)/gu;
  let m: RegExpExecArray | null;
  for (;;) {
    m = re.exec(text);
    if (!m) break;
    if (m[1]) set.add(m[1].toLowerCase());
    if (set.size >= limit) break;
  }
  return [...set];
}

/** Recent IG captions → hashtag frequencies (Graph API, requires app + token). */
export async function fetchMetaTrends(params: { accessToken: string; igUserId: string }): Promise<MetaTrendResult> {
  const { accessToken, igUserId } = params;
  if (!accessToken?.trim() || !igUserId?.trim()) return { hashtags: [] };
  try {
    const u = new URL(`https://graph.facebook.com/v21.0/${encodeURIComponent(igUserId)}/media`);
    u.searchParams.set("fields", "caption");
    u.searchParams.set("limit", "25");
    u.searchParams.set("access_token", accessToken);
    const res = await fetch(u.toString(), { signal: AbortSignal.timeout(20_000) });
    if (!res.ok) {
      const t = await res.text().catch(() => "");
      return { hashtags: [], error: `${res.status} ${t.slice(0, 120)}` };
    }
    const data = (await res.json()) as { data?: Array<{ caption?: string }> };
    const combined = (data.data ?? []).map((r) => r.caption ?? "").join(" \n ");
    return { hashtags: extractHashtags(combined) };
  } catch (e) {
    return { hashtags: [], error: e instanceof Error ? e.message : "meta_fetch_failed" };
  }
}

/**
 * Public Google Trends "daily" JSON (unofficial, best-effort). Geo defaults to US.
 */
export async function fetchGoogleTrends(params: { region?: string } = {}): Promise<GoogleTrendResult> {
  const geo = (params.region || "US").toUpperCase();
  try {
    const res = await fetch(
      `https://trends.google.com/trends/api/dailytrends?hl=en&ed=0&geo=${encodeURIComponent(geo)}&ns=15`,
      { signal: AbortSignal.timeout(20_000), headers: { Accept: "application/json" } }
    );
    if (!res.ok) return { queries: [], error: String(res.status) };
    const raw = await res.text();
    const jsonSlice = raw.replace(/^\)\]\}\',\n?/, "").trim();
    const j = JSON.parse(jsonSlice) as {
      default?: { trendingSearchesDays?: Array<{ trendingSearches?: Array<{ title?: { query?: string } }> }> };
    };
    const days = j.default?.trendingSearchesDays?.[0]?.trendingSearches ?? [];
    const queries: string[] = [];
    for (const row of days) {
      const q = row?.title?.query;
      if (typeof q === "string" && q.trim()) queries.push(q.trim());
      if (queries.length >= 15) break;
    }
    return { queries };
  } catch (e) {
    return { queries: [], error: e instanceof Error ? e.message : "google_trends_failed" };
  }
}

/** TikTok Creative Center has no stable public API in many regions; optional RSS / env override hook. */
export async function fetchTikTokTrends(_region: string): Promise<TikTokTrendResult> {
  const env = process.env.TIKTOK_TRENDS_SAMPLE_HASHTAGS?.trim();
  if (env) {
    return {
      hashtags: env
        .split(/[,\s]+/)
        .map((s) => s.replace(/^#/, "").trim())
        .filter(Boolean)
        .slice(0, 20),
      note: "env_sample",
    };
  }
  return { hashtags: [], note: "no_public_api" };
}

export type AggregatedPlatformTrends = {
  meta: MetaTrendResult;
  tiktok: TikTokTrendResult;
  google: GoogleTrendResult;
  /** Names of sources that returned at least one signal */
  sources: Array<"meta" | "tiktok" | "google_trends">;
};

export async function fetchAggregatedPlatformTrends(opts: {
  /** Instagram Graph: page/IG user token */
  metaAccessToken?: string | null;
  instagramBusinessUserId?: string | null;
  region?: string;
}): Promise<AggregatedPlatformTrends> {
  const region = opts.region || "US";
  const [meta, tiktok, google] = await Promise.all([
    opts.metaAccessToken && opts.instagramBusinessUserId
      ? fetchMetaTrends({ accessToken: opts.metaAccessToken, igUserId: opts.instagramBusinessUserId })
      : Promise.resolve({ hashtags: [] } as MetaTrendResult),
    fetchTikTokTrends(region),
    fetchGoogleTrends({ region }),
  ]);

  const sources: Array<"meta" | "tiktok" | "google_trends"> = [];
  if (meta.hashtags.length) sources.push("meta");
  if (tiktok.hashtags.length) sources.push("tiktok");
  if (google.queries.length) sources.push("google_trends");

  return { meta, tiktok, google, sources };
}
