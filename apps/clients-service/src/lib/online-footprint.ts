/**
 * Online footprint / brand mention signals for Pulse reports.
 *
 * Phase 2 providers:
 * - Free: Wikipedia OpenSearch (no API key)
 * - Google Programmable Search: GOOGLE_CSE_API_KEY + GOOGLE_CSE_CX
 * - NewsAPI: NEWS_API_KEY (https://newsapi.org)
 * - YouTube Data API v3: YOUTUBE_DATA_API_KEY
 *
 * All configured sources run in parallel where possible.
 */

export type FootprintProvider = "free" | "google_cse" | "newsapi" | "youtube_data";

export type FootprintChannel = {
  id: string;
  label: string;
  status: "ok" | "skipped" | "error" | "not_configured";
  count?: number;
  note?: string;
  topLinks?: Array<{ title: string; url: string }>;
  /** UI grouping + attribution */
  provider?: FootprintProvider;
  /** Short label for badges, e.g. "NewsAPI.org" */
  providerLabel?: string;
};

const CSE_BASE = "https://www.googleapis.com/customsearch/v1";
const UA = "SabujiBot/2.0 (Pulse; +https://sabuji.com)";

/** Avoid stale responses from any intermediary; Google APIs are still subject to their own index/cache. */
const NO_STORE_FETCH: RequestInit = {
  cache: "no-store",
  headers: {
    Accept: "application/json",
    "Cache-Control": "no-cache",
    Pragma: "no-cache",
  },
};

function safeBrandName(raw: string): string {
  return raw.trim().slice(0, 120);
}

function hostnameFromWebsite(websiteUrl?: string | null): string | null {
  if (!websiteUrl?.trim()) return null;
  try {
    const u = websiteUrl.trim();
    const withProto = /^https?:\/\//i.test(u) ? u : `https://${u}`;
    return new URL(withProto).hostname.replace(/^www\./i, "");
  } catch {
    return null;
  }
}

async function runCseQuery(
  key: string,
  cx: string,
  q: string,
  label: string,
  id: string
): Promise<FootprintChannel> {
  try {
    const url = new URL(CSE_BASE);
    url.searchParams.set("key", key);
    url.searchParams.set("cx", cx);
    url.searchParams.set("q", q);
    url.searchParams.set("num", "5");
    const filterRaw = process.env.GOOGLE_CSE_FILTER?.trim().toLowerCase();
    if (filterRaw === "0" || filterRaw === "off" || filterRaw === "false") {
      url.searchParams.set("filter", "0");
    }
    const res = await fetch(url.toString(), {
      ...NO_STORE_FETCH,
      signal: AbortSignal.timeout(12_000),
    });
    if (!res.ok) {
      const text = await res.text().catch(() => "");
      let friendlyNote = `Google returned HTTP ${res.status}.`;
      try {
        const errBody = JSON.parse(text) as { error?: { message?: string; errors?: Array<{ reason?: string }> } };
        const msg = errBody?.error?.message;
        const reason = errBody?.error?.errors?.[0]?.reason;
        if (msg?.toLowerCase().includes("api key not valid") || reason === "badRequest") {
          friendlyNote = "API key is invalid or not authorized for Custom Search API. Regenerate the key in Google Cloud Console and update GOOGLE_CSE_API_KEY on Railway.";
        } else if (msg?.toLowerCase().includes("billing") || reason === "accessNotConfigured") {
          friendlyNote = "Custom Search API is not enabled or billing is required on this Google Cloud project.";
        } else if (msg?.toLowerCase().includes("cx") || msg?.toLowerCase().includes("search engine")) {
          friendlyNote = "Search engine ID (cx) is invalid. Verify GOOGLE_CSE_CX matches your Programmable Search Engine.";
        } else if (msg) {
          friendlyNote = msg.slice(0, 160);
        }
      } catch {
        if (text.length > 0 && text.length < 200) friendlyNote += ` ${text.slice(0, 120)}`;
      }
      return {
        id,
        label,
        status: "error",
        provider: "google_cse",
        providerLabel: "Google",
        note: friendlyNote,
      };
    }
    const data = (await res.json()) as {
      searchInformation?: { totalResults?: string };
      items?: Array<{ title?: string; link?: string }>;
    };
    const total = parseInt(data.searchInformation?.totalResults ?? "0", 10) || 0;
    const items = data.items ?? [];
    return {
      id,
      label,
      status: "ok",
      provider: "google_cse",
      providerLabel: "Google",
      count: total,
      note: "Approximate index size from Google Programmable Search (not exhaustive).",
      topLinks: items
        .slice(0, 5)
        .map((i) => ({ title: (i.title ?? "").slice(0, 200), url: i.link ?? "" }))
        .filter((x) => x.url.length > 0),
    };
  } catch (e) {
    return {
      id,
      label,
      status: "error",
      provider: "google_cse",
      providerLabel: "Google",
      note: e instanceof Error ? e.message : "Request failed",
    };
  }
}

async function fetchGoogleCseChannels(params: {
  safeName: string;
  industry: string;
  siteHost: string | null;
}): Promise<FootprintChannel[]> {
  const key = process.env.GOOGLE_CSE_API_KEY?.trim();
  const cx = process.env.GOOGLE_CSE_CX?.trim();
  if (!key || !cx) {
    return [
      {
        id: "google_cse_bundle",
        label: "Google Programmable Search (web, news-style & YouTube via Google)",
        status: "not_configured",
        provider: "google_cse",
        providerLabel: "Google",
        note: "Set GOOGLE_CSE_API_KEY and GOOGLE_CSE_CX for open-web and site-restricted mention estimates.",
      },
    ];
  }

  const { safeName, industry, siteHost } = params;
  const industryBit = industry.trim().slice(0, 40);
  const newsQuery = industryBit ? `"${safeName}" ${industryBit} news` : `"${safeName}" news`;

  const queries: Array<{ q: string; label: string; id: string }> = [
    { q: `"${safeName}"`, label: "Open-web mentions (Google)", id: "web_mentions" },
    { q: newsQuery.slice(0, 200), label: "News & editorial-style results (Google)", id: "news_style" },
    { q: `"${safeName}" site:youtube.com`, label: "YouTube presence (via Google search)", id: "youtube_google" },
  ];

  if (siteHost) {
    queries.push({
      q: `site:${siteHost}`,
      label: "Your domain — indexed page sample (Google)",
      id: "site_domain",
    });
  }

  return Promise.all(queries.map((x) => runCseQuery(key, cx, x.q, x.label, x.id)));
}

/** Wikipedia OpenSearch — no API key. */
async function fetchWikipediaChannel(safeName: string): Promise<FootprintChannel> {
  const q = safeName.trim().slice(0, 80);
  if (!q) {
    return {
      id: "wikipedia",
      label: "Wikipedia (article title matches)",
      status: "skipped",
      provider: "free",
      providerLabel: "Free",
      note: "No brand name for Wikipedia lookup.",
    };
  }
  try {
    const url = new URL("https://en.wikipedia.org/w/api.php");
    url.searchParams.set("action", "opensearch");
    url.searchParams.set("search", q);
    url.searchParams.set("limit", "5");
    url.searchParams.set("namespace", "0");
    url.searchParams.set("format", "json");
    const res = await fetch(url.toString(), {
      cache: "no-store",
      headers: {
        "User-Agent": UA,
        Accept: "application/json",
        "Cache-Control": "no-cache",
        Pragma: "no-cache",
      },
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) {
      return {
        id: "wikipedia",
        label: "Wikipedia (article title matches)",
        status: "error",
        provider: "free",
        providerLabel: "Free",
        note: `HTTP ${res.status}`,
      };
    }
    const data = (await res.json()) as unknown;
    if (!Array.isArray(data) || data.length < 4) {
      return {
        id: "wikipedia",
        label: "Wikipedia (article title matches)",
        status: "ok",
        provider: "free",
        providerLabel: "Free",
        count: 0,
        note: "No matching article titles returned.",
        topLinks: [],
      };
    }
    const titles = (data[1] as string[]) ?? [];
    const urls = (data[3] as string[]) ?? [];
    const topLinks = titles
      .map((t, i) => ({ title: String(t), url: String(urls[i] ?? "") }))
      .filter((l) => l.url.length > 0);
    return {
      id: "wikipedia",
      label: "Wikipedia (article title matches)",
      status: "ok",
      provider: "free",
      providerLabel: "Free",
      count: titles.length,
      note: "English Wikipedia OpenSearch — title matches only, not full-web mentions.",
      topLinks,
    };
  } catch (e) {
    return {
      id: "wikipedia",
      label: "Wikipedia (article title matches)",
      status: "error",
      provider: "free",
      providerLabel: "Free",
      note: e instanceof Error ? e.message : "Request failed",
    };
  }
}

/** NewsAPI v2 /everything — requires NEWS_API_KEY */
async function fetchNewsApiChannel(safeName: string, industry: string): Promise<FootprintChannel> {
  const key = process.env.NEWS_API_KEY?.trim();
  if (!key) {
    return {
      id: "newsapi_everything",
      label: "News articles (NewsAPI)",
      status: "not_configured",
      provider: "newsapi",
      providerLabel: "NewsAPI.org",
      note: "Set NEWS_API_KEY for recent news article matches (see newsapi.org pricing & attribution).",
    };
  }
  if (!safeName.trim()) {
    return {
      id: "newsapi_everything",
      label: "News articles (NewsAPI)",
      status: "skipped",
      provider: "newsapi",
      providerLabel: "NewsAPI.org",
      note: "No brand name.",
    };
  }
  try {
    const url = new URL("https://newsapi.org/v2/everything");
    const q = industry.trim()
      ? `"${safeName}" ${industry.trim().slice(0, 80)}`
      : `"${safeName}"`;
    url.searchParams.set("q", q.slice(0, 400));
    url.searchParams.set("sortBy", "relevancy");
    url.searchParams.set("pageSize", "5");
    url.searchParams.set("language", "en");
    const rawDays = process.env.NEWS_API_FROM_DAYS?.trim();
    let newsFromDays: number | null;
    if (rawDays === undefined || rawDays === "") {
      newsFromDays = 14;
    } else {
      const parsed = parseInt(rawDays, 10);
      if (!Number.isFinite(parsed)) {
        newsFromDays = 14;
      } else if (parsed === 0) {
        newsFromDays = null;
      } else {
        newsFromDays = Math.min(30, Math.max(1, parsed));
      }
    }
    if (newsFromDays != null) {
      const fromDate = new Date();
      fromDate.setUTCDate(fromDate.getUTCDate() - newsFromDays);
      url.searchParams.set("from", fromDate.toISOString().slice(0, 10));
    }
    url.searchParams.set("apiKey", key);
    const res = await fetch(url.toString(), {
      ...NO_STORE_FETCH,
      headers: { ...NO_STORE_FETCH.headers, "User-Agent": UA },
      signal: AbortSignal.timeout(12_000),
    });
    const data = (await res.json()) as {
      status?: string;
      totalResults?: number;
      message?: string;
      articles?: Array<{ title?: string; url?: string; source?: { name?: string } }>;
    };
    if (!res.ok || data.status === "error") {
      let friendlyNote = data.message ?? `HTTP ${res.status}`;
      const lm = friendlyNote.toLowerCase();
      if (res.status === 426 || lm.includes("upgrade") || lm.includes("developer")) {
        friendlyNote = "NewsAPI free (Developer) plan does not allow requests from production servers. Upgrade to a paid plan at newsapi.org or test locally.";
      } else if (res.status === 401 || lm.includes("api key")) {
        friendlyNote = "NEWS_API_KEY is invalid or expired. Regenerate at newsapi.org/account.";
      } else if (res.status === 429 || lm.includes("rate limit")) {
        friendlyNote = "NewsAPI rate limit reached. Wait a minute and try again, or upgrade your plan.";
      }
      return {
        id: "newsapi_everything",
        label: "News articles (NewsAPI)",
        status: "error",
        provider: "newsapi",
        providerLabel: "NewsAPI.org",
        note: friendlyNote,
      };
    }
    const total = typeof data.totalResults === "number" ? data.totalResults : 0;
    const articles = data.articles ?? [];
    const topLinks = articles.slice(0, 5).map((a) => ({
      title: (a.title ?? a.source?.name ?? "Article").slice(0, 200),
      url: a.url ?? "",
    })).filter((l) => l.url.length > 0);
    const noteBase = total === 0
      ? "No recent articles found for this brand. Free NewsAPI plans return fewer results from production; consider testing locally or upgrading."
      : "Powered by NewsAPI.org — article counts depend on your plan. Not exhaustive of all global news.";
    return {
      id: "newsapi_everything",
      label: "News articles (NewsAPI)",
      status: "ok",
      provider: "newsapi",
      providerLabel: "NewsAPI.org",
      count: total,
      note: noteBase,
      topLinks,
    };
  } catch (e) {
    return {
      id: "newsapi_everything",
      label: "News articles (NewsAPI)",
      status: "error",
      provider: "newsapi",
      providerLabel: "NewsAPI.org",
      note: e instanceof Error ? e.message : "Request failed",
    };
  }
}

/** YouTube Data API v3 search — requires YOUTUBE_DATA_API_KEY */
async function fetchYoutubeDataChannel(safeName: string): Promise<FootprintChannel> {
  const key = process.env.YOUTUBE_DATA_API_KEY?.trim();
  if (!key) {
    return {
      id: "youtube_data_api",
      label: "YouTube videos (Data API)",
      status: "not_configured",
      provider: "youtube_data",
      providerLabel: "YouTube",
      note: "Set YOUTUBE_DATA_API_KEY (Google Cloud, YouTube Data API v3 enabled) for video search totals and samples.",
    };
  }
  if (!safeName.trim()) {
    return {
      id: "youtube_data_api",
      label: "YouTube videos (Data API)",
      status: "skipped",
      provider: "youtube_data",
      providerLabel: "YouTube",
      note: "No brand name.",
    };
  }
  try {
    const url = new URL("https://www.googleapis.com/youtube/v3/search");
    url.searchParams.set("part", "snippet");
    url.searchParams.set("type", "video");
    url.searchParams.set("maxResults", "5");
    url.searchParams.set("q", safeName.slice(0, 200));
    url.searchParams.set("key", key);
    const res = await fetch(url.toString(), {
      ...NO_STORE_FETCH,
      signal: AbortSignal.timeout(12_000),
    });
    const data = (await res.json()) as {
      error?: { message?: string };
      pageInfo?: { totalResults?: number };
      items?: Array<{ id?: { videoId?: string }; snippet?: { title?: string } }>;
    };
    if (!res.ok || data.error) {
      let friendlyNote = data.error?.message ?? `HTTP ${res.status}`;
      const lm = friendlyNote.toLowerCase();
      if (lm.includes("api key") || lm.includes("not valid") || res.status === 403) {
        friendlyNote = "YouTube Data API key is invalid or not authorized. Verify YOUTUBE_DATA_API_KEY and ensure YouTube Data API v3 is enabled in Google Cloud Console.";
      } else if (lm.includes("quota") || res.status === 429) {
        friendlyNote = "YouTube Data API daily quota exceeded. Quota resets at midnight Pacific time.";
      }
      return {
        id: "youtube_data_api",
        label: "YouTube videos (Data API)",
        status: "error",
        provider: "youtube_data",
        providerLabel: "YouTube",
        note: friendlyNote,
      };
    }
    const total = typeof data.pageInfo?.totalResults === "number" ? data.pageInfo.totalResults : 0;
    const items = data.items ?? [];
    const topLinks = items
      .map((it) => {
        const id = it.id?.videoId;
        return {
          title: (it.snippet?.title ?? "Video").slice(0, 200),
          url: id ? `https://www.youtube.com/watch?v=${id}` : "",
        };
      })
      .filter((l) => l.url.length > 0);
    return {
      id: "youtube_data_api",
      label: "YouTube videos (Data API)",
      status: "ok",
      provider: "youtube_data",
      providerLabel: "YouTube",
      count: total,
      note: "YouTube search API — totalResults is an estimate for this query; not all videos mention the brand.",
      topLinks,
    };
  } catch (e) {
    return {
      id: "youtube_data_api",
      label: "YouTube videos (Data API)",
      status: "error",
      provider: "youtube_data",
      providerLabel: "YouTube",
      note: e instanceof Error ? e.message : "Request failed",
    };
  }
}

export type OnlineFootprintResult = {
  channels: FootprintChannel[];
  /** Which integrations had keys at run time (for scan coverage UI). */
  activeIntegrations: {
    wikipedia: boolean;
    googleCse: boolean;
    newsApi: boolean;
    youtubeDataApi: boolean;
  };
};

/**
 * Aggregate footprint from Wikipedia (free), Google CSE, NewsAPI, and YouTube Data API.
 */
export async function fetchOnlineFootprint(params: {
  businessName: string;
  industry?: string;
  websiteUrl?: string | null;
}): Promise<OnlineFootprintResult> {
  const safeName = safeBrandName(params.businessName);
  const industry = (params.industry ?? "").trim();
  const siteHost = hostnameFromWebsite(params.websiteUrl ?? null);

  const hasCse = Boolean(process.env.GOOGLE_CSE_API_KEY?.trim() && process.env.GOOGLE_CSE_CX?.trim());
  const hasNews = Boolean(process.env.NEWS_API_KEY?.trim());
  const hasYt = Boolean(process.env.YOUTUBE_DATA_API_KEY?.trim());

  if (!safeName) {
    return {
      channels: [
        {
          id: "footprint_skipped",
          label: "Online footprint scan",
          status: "skipped",
          note: "No business name — mention scans skipped.",
        },
      ],
      activeIntegrations: {
        wikipedia: false,
        googleCse: hasCse,
        newsApi: hasNews,
        youtubeDataApi: hasYt,
      },
    };
  }

  const [wiki, googleChannels, news, youtube] = await Promise.all([
    fetchWikipediaChannel(safeName),
    fetchGoogleCseChannels({ safeName, industry, siteHost }),
    fetchNewsApiChannel(safeName, industry),
    fetchYoutubeDataChannel(safeName),
  ]);

  const channels: FootprintChannel[] = [wiki, ...googleChannels, news, youtube];

  return {
    channels,
    activeIntegrations: {
      wikipedia: true,
      googleCse: hasCse,
      newsApi: hasNews,
      youtubeDataApi: hasYt,
    },
  };
}
