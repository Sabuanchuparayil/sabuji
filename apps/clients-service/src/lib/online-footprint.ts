/**
 * Optional “online footprint” signals for Pulse reports.
 * Uses Google Programmable Search (Custom Search JSON API) when keys are configured.
 */

export type FootprintChannel = {
  id: string;
  label: string;
  status: "ok" | "skipped" | "error" | "not_configured";
  count?: number;
  note?: string;
  topLinks?: Array<{ title: string; url: string }>;
};

const CSE_BASE = "https://www.googleapis.com/customsearch/v1";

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
    const res = await fetch(url.toString(), { signal: AbortSignal.timeout(10_000) });
    if (!res.ok) {
      const text = await res.text().catch(() => "");
      return { id, label, status: "error", note: `HTTP ${res.status}${text ? ` — ${text.slice(0, 120)}` : ""}` };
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
      count: total,
      note: "Approximate index size from Google Programmable Search (not exhaustive).",
      topLinks: items
        .slice(0, 5)
        .map((i) => ({ title: (i.title ?? "").slice(0, 200), url: i.link ?? "" }))
        .filter((x) => x.url.length > 0),
    };
  } catch (e) {
    return { id, label, status: "error", note: e instanceof Error ? e.message : "Request failed" };
  }
}

/**
 * Best-effort brand mention / presence signals across the open web and YouTube-oriented results.
 * Requires GOOGLE_CSE_API_KEY + GOOGLE_CSE_CX (Programmable Search Engine ID).
 */
export async function fetchOnlineFootprint(params: {
  businessName: string;
  industry?: string;
}): Promise<{ channels: FootprintChannel[] }> {
  const channels: FootprintChannel[] = [];
  const key = process.env.GOOGLE_CSE_API_KEY?.trim();
  const cx = process.env.GOOGLE_CSE_CX?.trim();

  if (!key || !cx) {
    channels.push({
      id: "google_custom_search",
      label: "Web & video mention index (Google)",
      status: "not_configured",
      note:
        "Optional: set GOOGLE_CSE_API_KEY and GOOGLE_CSE_CX to include approximate mention counts from Google Programmable Search.",
    });
    return { channels };
  }

  const safeName = params.businessName.trim().slice(0, 120);
  if (!safeName) {
    channels.push({
      id: "google_custom_search",
      label: "Web & video mention index (Google)",
      status: "skipped",
      note: "No business name — skipped mention scan.",
    });
    return { channels };
  }

  const industry = (params.industry ?? "").trim().slice(0, 40);
  const web = await runCseQuery(key, cx, `"${safeName}"`, "Open-web mentions", "web_mentions");
  channels.push(web);

  const newsQuery = industry ? `"${safeName}" ${industry} news` : `"${safeName}" news`;
  const news = await runCseQuery(
    key,
    cx,
    newsQuery.slice(0, 200),
    "News & editorial-style results",
    "news_style"
  );
  channels.push(news);

  const yt = await runCseQuery(
    key,
    cx,
    `"${safeName}" site:youtube.com`,
    "YouTube & video presence",
    "youtube_presence"
  );
  channels.push(yt);

  return { channels };
}
