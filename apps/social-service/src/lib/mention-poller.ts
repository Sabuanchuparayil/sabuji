import { internalFetch } from "./internal-fetch";
import { getServiceUrl } from "./env";
import { resolveSetting } from "./platform-settings";

export type PollKeyword = {
  clientId: string;
  agencyId: string;
  keyword: string;
  type: string;
};

type RawMention = PollKeyword & {
  source: string;
  platform?: string;
  title?: string;
  snippet: string;
  url?: string;
  author?: string;
  authorHandle?: string;
  publishedAt: string;
};

const POS = new Set([
  "great", "excellent", "love", "amazing", "best", "fantastic", "wonderful", "happy", "recommend",
  "impressed", "outstanding", "perfect",
]);
const NEG = new Set([
  "terrible", "worst", "hate", "awful", "bad", "horrible", "disappointed", "scam", "fraud", "broken",
  "useless", "fail", "disaster", "crisis",
]);

function classifyKeyword(text: string): { sentiment: string; sentimentScore: number } {
  const tokens = text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter(Boolean);
  let pos = 0;
  let neg = 0;
  for (const t of tokens) {
    if (POS.has(t)) pos++;
    if (NEG.has(t)) neg++;
  }
  const total = pos + neg;
  if (total === 0) return { sentiment: "neutral", sentimentScore: 0 };
  const raw = (pos - neg) / total;
  const sentimentScore = Math.max(-1, Math.min(1, raw));
  const sentiment =
    sentimentScore > 0.15 ? "positive" : sentimentScore < -0.15 ? "negative" : "neutral";
  return { sentiment, sentimentScore };
}

async function fetchTwitter(kw: PollKeyword): Promise<RawMention[]> {
  const token =
    (await resolveSetting("TWITTER_BEARER_TOKEN")) ?? process.env.TWITTER_BEARER_TOKEN?.trim() ?? "";
  if (!token) return [];

  const q = encodeURIComponent(kw.keyword);
  const url = `https://api.twitter.com/2/tweets/search/recent?query=${q}&max_results=100&tweet.fields=created_at,author_id,text`;

  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(25_000),
  });
  if (res.status === 429) {
    console.warn("[mention-poller] Twitter rate limited, skipping");
    return [];
  }
  if (!res.ok) {
    console.warn("[mention-poller] Twitter HTTP", res.status);
    return [];
  }
  const data = (await res.json()) as {
    data?: Array<{ id: string; text?: string; created_at?: string }>;
  };
  const tweets = data.data ?? [];
  return tweets.map((t) => ({
    ...kw,
    source: "twitter",
    platform: "twitter",
    title: undefined,
    snippet: t.text ?? "",
    url: t.id ? `https://twitter.com/i/web/status/${t.id}` : undefined,
    author: undefined,
    authorHandle: undefined,
    publishedAt: t.created_at ?? new Date().toISOString(),
  }));
}

async function fetchReddit(kw: PollKeyword): Promise<RawMention[]> {
  const q = encodeURIComponent(kw.keyword);
  const url = `https://www.reddit.com/search.json?q=${q}&sort=new&limit=25&t=day`;
  const res = await fetch(url, {
    headers: { "User-Agent": "SabujiMentionPoller/1.0" },
    signal: AbortSignal.timeout(25_000),
  });
  if (!res.ok) return [];
  const json = (await res.json()) as {
    data?: { children?: Array<{ data?: Record<string, unknown> }> };
  };
  const children = json.data?.children ?? [];
  const out: RawMention[] = [];
  for (const ch of children) {
    const d = ch.data ?? {};
    const title = typeof d.title === "string" ? d.title : "";
    const selftext = typeof d.selftext === "string" ? d.selftext : "";
    const author = typeof d.author === "string" ? d.author : "";
    const permalink = typeof d.permalink === "string" ? d.permalink : "";
    const created = typeof d.created_utc === "number" ? new Date(d.created_utc * 1000).toISOString() : new Date().toISOString();
    const snippet = `${title} ${selftext}`.trim() || title;
    out.push({
      ...kw,
      source: "reddit",
      platform: "reddit",
      title: title || undefined,
      snippet,
      url: permalink ? `https://www.reddit.com${permalink}` : undefined,
      author,
      authorHandle: author ? `u/${author}` : undefined,
      publishedAt: created,
    });
  }
  return out;
}

async function fetchNews(kw: PollKeyword): Promise<RawMention[]> {
  const key = (await resolveSetting("NEWS_API_KEY")) ?? process.env.NEWS_API_KEY?.trim() ?? "";
  if (!key) return [];

  const q = encodeURIComponent(kw.keyword);
  const url = `https://newsapi.org/v2/everything?q=${q}&sortBy=publishedAt&pageSize=20&apiKey=${encodeURIComponent(key)}`;
  const res = await fetch(url, { signal: AbortSignal.timeout(25_000) });
  if (!res.ok) return [];
  const json = (await res.json()) as {
    articles?: Array<{
      title?: string;
      description?: string;
      url?: string;
      author?: string;
      publishedAt?: string;
    }>;
  };
  const articles = json.articles ?? [];
  return articles.map((a) => ({
    ...kw,
    source: "news",
    platform: "news",
    title: a.title,
    snippet: `${a.title ?? ""} ${a.description ?? ""}`.trim(),
    url: a.url,
    author: a.author ?? undefined,
    publishedAt: a.publishedAt ?? new Date().toISOString(),
  }));
}

/**
 * Collect raw mentions for one keyword from all configured sources.
 */
export async function pollMentions(keywords: PollKeyword[]): Promise<RawMention[]> {
  const all: RawMention[] = [];
  for (const kw of keywords) {
    const [tw, rd, nw] = await Promise.all([fetchTwitter(kw), fetchReddit(kw), fetchNews(kw)]);
    all.push(...tw, ...rd, ...nw);
  }
  const seen = new Set<string>();
  return all.filter((m) => {
    const key = (m.url && m.url.length > 0 ? m.url : `${m.source}-${m.snippet}`).slice(0, 2000);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/**
 * Group by client, poll, classify with keyword lexicon, POST to clients ingest.
 */
export async function runMentionPoll(keywords: PollKeyword[]): Promise<{ processed: number; errors: string[] }> {
  const errors: string[] = [];
  if (keywords.length === 0) return { processed: 0, errors: [] };

  const byClient = new Map<string, PollKeyword[]>();
  for (const k of keywords) {
    if (!byClient.has(k.clientId)) byClient.set(k.clientId, []);
    byClient.get(k.clientId)!.push(k);
  }

  let processed = 0;
  const clientsUrl = getServiceUrl("CLIENTS_SERVICE_URL", "http://localhost:4003").replace(/\/$/, "");

  for (const [, group] of byClient) {
    try {
      const raw = await pollMentions(group);
      const mentions = raw.map((m) => {
        const text = `${m.title ?? ""} ${m.snippet}`;
        const { sentiment, sentimentScore } = classifyKeyword(text);
        return {
          clientId: m.clientId,
          agencyId: m.agencyId,
          source: m.source,
          platform: m.platform,
          query: m.keyword,
          title: m.title,
          snippet: m.snippet,
          url: m.url,
          author: m.author,
          authorHandle: m.authorHandle,
          publishedAt: m.publishedAt,
          sentiment,
          sentimentScore,
          metadata: { type: m.type },
        };
      });

      if (mentions.length === 0) continue;

      const res = await internalFetch(`${clientsUrl}/internal/mentions/ingest`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mentions }),
      });
      if (!res.ok) {
        const t = await res.text();
        errors.push(`ingest ${res.status}: ${t.slice(0, 200)}`);
        continue;
      }
      const j = (await res.json()) as { inserted?: number };
      processed += j.inserted ?? mentions.length;
    } catch (e) {
      errors.push(e instanceof Error ? e.message : String(e));
    }
  }

  return { processed, errors };
}
