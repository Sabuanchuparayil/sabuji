/**
 * Online footprint / brand mention signals for Pulse reports.
 *
 * Providers:
 * - Free: Wikipedia OpenSearch (no API key)
 * - Google Programmable Search: GOOGLE_CSE_API_KEY + GOOGLE_CSE_CX (deprecated for new projects)
 * - Serper.dev: SERPER_API_KEY — Google Search API wrapper (fallback when CSE unavailable)
 * - NewsAPI: NEWS_API_KEY (https://newsapi.org)
 * - YouTube Data API v3: YOUTUBE_DATA_API_KEY
 *
 * All configured sources run in parallel where possible.
 */

import { CANONICAL_SITE_ORIGIN } from "@sabuji/shared";
import { resolveSetting } from "./platform-settings";

export type FootprintProvider = "free" | "google_cse" | "serper" | "newsapi" | "youtube_data";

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

const UA = `SabujiBot/2.0 (Pulse; +${CANONICAL_SITE_ORIGIN})`;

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

/**
 * Check whether a result title is relevant to the brand.
 * Case-insensitive substring match — avoids showing unrelated fuzzy results.
 */
function isBrandRelevant(title: string, brandName: string): boolean {
  const t = title.toLowerCase();
  const b = brandName.toLowerCase().trim();
  if (!b) return true;
  if (t.includes(b)) return true;
  const words = b.split(/\s+/).filter((w) => w.length >= 3);
  return words.length > 1 && words.every((w) => t.includes(w));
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
  id: string,
  brandName?: string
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
          friendlyNote = "Search API credentials are invalid or expired. Please contact your administrator to update the configuration.";
        } else if (msg?.toLowerCase().includes("billing") || reason === "accessNotConfigured") {
          friendlyNote = "Web search service is not enabled. Please contact your administrator.";
        } else if (msg?.toLowerCase().includes("cx") || msg?.toLowerCase().includes("search engine")) {
          friendlyNote = "Search engine configuration is invalid. Please contact your administrator.";
        } else if (msg) {
          friendlyNote = `Web search returned an error. Please try again later.`;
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
    const allLinks = items
      .slice(0, 10)
      .map((i) => ({ title: (i.title ?? "").slice(0, 200), url: i.link ?? "" }))
      .filter((x) => x.url.length > 0);
    const topLinks = brandName
      ? allLinks.filter((l) => isBrandRelevant(l.title, brandName))
      : allLinks;
    return {
      id,
      label,
      status: "ok",
      provider: "google_cse",
      providerLabel: "Google",
      count: total,
      note: topLinks.length > 0
        ? "Web search results matching your brand."
        : "No exact brand matches in top results.",
      topLinks: topLinks.slice(0, 5),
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

async function runSerperQuery(
  apiKey: string,
  q: string,
  label: string,
  id: string,
  brandName?: string
): Promise<FootprintChannel> {
  try {
    const res = await fetch("https://google.serper.dev/search", {
      method: "POST",
      headers: {
        "X-API-KEY": apiKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ q, num: 5 }),
      signal: AbortSignal.timeout(12_000),
    });
    if (!res.ok) {
      const text = await res.text().catch(() => "");
      return {
        id,
        label,
        status: "error",
        provider: "serper",
        providerLabel: "Google",
        note: `Search queries failed — ${res.status}. ${text.slice(0, 80)}`,
      };
    }
    const data = (await res.json()) as {
      searchParameters?: { totalResults?: number };
      organic?: Array<{ title?: string; link?: string }>;
    };
    const total = data.searchParameters?.totalResults ?? data.organic?.length ?? 0;
    const items = data.organic ?? [];
    const allLinks = items
      .slice(0, 10)
      .map((i) => ({ title: (i.title ?? "").slice(0, 200), url: i.link ?? "" }))
      .filter((x) => x.url.length > 0);
    const topLinks = brandName
      ? allLinks.filter((l) => isBrandRelevant(l.title, brandName))
      : allLinks;
    return {
      id,
      label,
      status: "ok",
      provider: "serper",
      providerLabel: "Google",
      count: total,
      note: topLinks.length > 0
        ? "Web search results matching your brand."
        : "No exact brand matches in top results.",
      topLinks: topLinks.slice(0, 5),
    };
  } catch (e) {
    return {
      id,
      label,
      status: "error",
      provider: "serper",
      providerLabel: "Google",
      note: e instanceof Error ? e.message : "Request failed",
    };
  }
}

async function fetchWebSearchChannels(params: {
  safeName: string;
  industry: string;
  siteHost: string | null;
}): Promise<FootprintChannel[]> {
  const cseKey = await resolveSetting("GOOGLE_CSE_API_KEY");
  const cseCx = await resolveSetting("GOOGLE_CSE_CX");
  const serperKey = await resolveSetting("SERPER_API_KEY");

  const hasCse = Boolean(cseKey && cseCx);
  const hasSerper = Boolean(serperKey);

  if (!hasCse && !hasSerper) {
    return [
      {
        id: "google_cse_bundle",
        label: "Web search mentions",
        status: "not_configured",
        provider: "google_cse",
        providerLabel: "Google",
        note: "Web search integration is not configured. Contact your administrator to enable Google CSE or Serper API.",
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

  if (hasCse) {
    const results = await Promise.all(
      queries.map((x) => runCseQuery(cseKey!, cseCx!, x.q, x.label, x.id, safeName))
    );
    const allFailed = results.every((r) => r.status === "error");
    if (!allFailed || !hasSerper) return results;
    // CSE failed entirely — fall through to Serper
    console.warn("[online-footprint] Google CSE failed on all queries, falling back to Serper");
  }

  return Promise.all(
    queries.map((x) => runSerperQuery(serperKey!, x.q, x.label, x.id, safeName))
  );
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
    const allLinks = titles
      .map((t, i) => ({ title: String(t), url: String(urls[i] ?? "") }))
      .filter((l) => l.url.length > 0);
    const topLinks = allLinks.filter((l) => isBrandRelevant(l.title, safeName));
    return {
      id: "wikipedia",
      label: "Wikipedia (article title matches)",
      status: "ok",
      provider: "free",
      providerLabel: "Free",
      count: topLinks.length,
      note: topLinks.length > 0
        ? "Wikipedia articles matching your brand name."
        : "No exact Wikipedia matches found for this brand name.",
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
  const key = await resolveSetting("NEWS_API_KEY");
  if (!key) {
    return {
      id: "newsapi_everything",
      label: "News articles",
      status: "not_configured",
      provider: "newsapi",
      providerLabel: "News",
      note: "News search is not configured. Contact your administrator to enable this feature.",
    };
  }
  if (!safeName.trim()) {
    return {
      id: "newsapi_everything",
      label: "News articles",
      status: "skipped",
      provider: "newsapi",
      providerLabel: "News",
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
        friendlyNote = "News search is limited on the current plan. Contact your administrator to upgrade.";
      } else if (res.status === 401 || lm.includes("api key")) {
        friendlyNote = "News search credentials are invalid or expired. Contact your administrator.";
      } else if (res.status === 429 || lm.includes("rate limit")) {
        friendlyNote = "News search rate limit reached. Please try again in a few minutes.";
      }
      return {
        id: "newsapi_everything",
        label: "News articles",
        status: "error",
        provider: "newsapi",
        providerLabel: "News",
        note: friendlyNote,
      };
    }
    const total = typeof data.totalResults === "number" ? data.totalResults : 0;
    const articles = data.articles ?? [];
    const allLinks = articles.slice(0, 10).map((a) => ({
      title: (a.title ?? a.source?.name ?? "Article").slice(0, 200),
      url: a.url ?? "",
    })).filter((l) => l.url.length > 0);
    const topLinks = allLinks.filter((l) => isBrandRelevant(l.title, safeName));
    return {
      id: "newsapi_everything",
      label: "News articles",
      status: "ok",
      provider: "newsapi",
      providerLabel: "News",
      count: total,
      note: topLinks.length > 0
        ? "Recent news articles matching your brand."
        : "No exact brand matches in recent news.",
      topLinks: topLinks.slice(0, 5),
    };
  } catch (e) {
    return {
      id: "newsapi_everything",
      label: "News articles",
      status: "error",
      provider: "newsapi",
      providerLabel: "News",
      note: e instanceof Error ? e.message : "Request failed",
    };
  }
}

/** YouTube Data API v3 search — requires YOUTUBE_DATA_API_KEY */
async function fetchYoutubeDataChannel(safeName: string): Promise<FootprintChannel> {
  const key = await resolveSetting("YOUTUBE_DATA_API_KEY");
  if (!key) {
    return {
      id: "youtube_data_api",
      label: "YouTube videos",
      status: "not_configured",
      provider: "youtube_data",
      providerLabel: "YouTube",
      note: "YouTube video search is not configured. Contact your administrator to enable this feature.",
    };
  }
  if (!safeName.trim()) {
    return {
      id: "youtube_data_api",
      label: "YouTube videos",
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
        friendlyNote = "YouTube search credentials are invalid or expired. Contact your administrator.";
      } else if (lm.includes("quota") || res.status === 429) {
        friendlyNote = "YouTube search daily limit reached. Results will refresh tomorrow.";
      }
      return {
        id: "youtube_data_api",
        label: "YouTube videos",
        status: "error",
        provider: "youtube_data",
        providerLabel: "YouTube",
        note: friendlyNote,
      };
    }
    const total = typeof data.pageInfo?.totalResults === "number" ? data.pageInfo.totalResults : 0;
    const items = data.items ?? [];
    const allLinks = items
      .map((it) => {
        const vid = it.id?.videoId;
        return {
          title: (it.snippet?.title ?? "Video").slice(0, 200),
          url: vid ? `https://www.youtube.com/watch?v=${vid}` : "",
        };
      })
      .filter((l) => l.url.length > 0);
    const topLinks = allLinks.filter((l) => isBrandRelevant(l.title, safeName));
    return {
      id: "youtube_data_api",
      label: "YouTube videos",
      status: "ok",
      provider: "youtube_data",
      providerLabel: "YouTube",
      count: total,
      note: topLinks.length > 0
        ? "Videos matching your brand name."
        : "No exact brand matches found in top video results.",
      topLinks,
    };
  } catch (e) {
    return {
      id: "youtube_data_api",
      label: "YouTube videos",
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
 * Aggregate footprint from Wikipedia (free), Google CSE / Serper, NewsAPI, and YouTube Data API.
 */
export async function fetchOnlineFootprint(params: {
  businessName: string;
  industry?: string;
  websiteUrl?: string | null;
}): Promise<OnlineFootprintResult> {
  const safeName = safeBrandName(params.businessName);
  const industry = (params.industry ?? "").trim();
  const siteHost = hostnameFromWebsite(params.websiteUrl ?? null);

  const [cseKey, cseCx, serperKey, newsKey, ytKey] = await Promise.all([
    resolveSetting("GOOGLE_CSE_API_KEY"),
    resolveSetting("GOOGLE_CSE_CX"),
    resolveSetting("SERPER_API_KEY"),
    resolveSetting("NEWS_API_KEY"),
    resolveSetting("YOUTUBE_DATA_API_KEY"),
  ]);
  const hasWebSearch = Boolean(cseKey && cseCx) || Boolean(serperKey);
  const hasNews = Boolean(newsKey);
  const hasYt = Boolean(ytKey);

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
        googleCse: hasWebSearch,
        newsApi: hasNews,
        youtubeDataApi: hasYt,
      },
    };
  }

  const [wiki, searchChannels, news, youtube] = await Promise.all([
    fetchWikipediaChannel(safeName),
    fetchWebSearchChannels({ safeName, industry, siteHost }),
    fetchNewsApiChannel(safeName, industry),
    fetchYoutubeDataChannel(safeName),
  ]);

  const channels: FootprintChannel[] = [wiki, ...searchChannels, news, youtube];

  return {
    channels,
    activeIntegrations: {
      wikipedia: true,
      googleCse: hasWebSearch,
      newsApi: hasNews,
      youtubeDataApi: hasYt,
    },
  };
}
