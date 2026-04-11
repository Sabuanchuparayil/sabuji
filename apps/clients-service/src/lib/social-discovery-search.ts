/**
 * Fallback social profile discovery when the brand website HTML has no discoverable social URLs
 * (e.g. SPAs, links only in JS). Uses Serper or Google Programmable Search when configured.
 */

import { extractSocialLinksFromHtml } from "./competitor-scanner";
import { resolveSetting } from "./platform-settings";

const CSE_BASE = "https://www.googleapis.com/customsearch/v1";

function safeBrandQuery(name: string): string {
  return name.trim().replace(/["<>]/g, "").slice(0, 80);
}

async function fetchSerperLinks(apiKey: string, q: string): Promise<string[]> {
  try {
    const res = await fetch("https://google.serper.dev/search", {
      method: "POST",
      headers: {
        "X-API-KEY": apiKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ q, num: 8 }),
      signal: AbortSignal.timeout(12_000),
    });
    if (!res.ok) return [];
    const data = (await res.json()) as { organic?: Array<{ link?: string }> };
    const organic = data.organic ?? [];
    return organic.map((o) => o.link).filter((u): u is string => typeof u === "string" && u.length > 0);
  } catch {
    return [];
  }
}

async function fetchCseLinks(apiKey: string, cx: string, q: string): Promise<string[]> {
  try {
    const url = new URL(CSE_BASE);
    url.searchParams.set("key", apiKey);
    url.searchParams.set("cx", cx);
    url.searchParams.set("q", q);
    url.searchParams.set("num", "8");
    const res = await fetch(url.toString(), {
      cache: "no-store",
      signal: AbortSignal.timeout(12_000),
    });
    if (!res.ok) return [];
    const data = (await res.json()) as { items?: Array<{ link?: string }> };
    const items = data.items ?? [];
    return items.map((i) => i.link).filter((u): u is string => typeof u === "string" && u.length > 0);
  } catch {
    return [];
  }
}

/**
 * Returns canonical-looking profile URLs found via web search for the brand name.
 */
export async function discoverSocialProfilesViaWebSearch(businessName: string): Promise<string[]> {
  const safe = safeBrandQuery(businessName);
  if (!safe) return [];

  const [serperKey, cseKey, cseCx] = await Promise.all([
    resolveSetting("SERPER_API_KEY"),
    resolveSetting("GOOGLE_CSE_API_KEY"),
    resolveSetting("GOOGLE_CSE_CX"),
  ]);

  const queries = [
    `"${safe}" site:instagram.com`,
    `"${safe}" site:facebook.com`,
    `"${safe}" site:linkedin.com`,
    `"${safe}" (site:x.com OR site:twitter.com)`,
    `"${safe}" site:tiktok.com`,
    `"${safe}" site:youtube.com`,
  ];

  let rawLinks: string[] = [];

  if (serperKey) {
    const batches = await Promise.all(queries.map((q) => fetchSerperLinks(serperKey, q)));
    rawLinks = batches.flat();
  } else if (cseKey && cseCx) {
    const batches = await Promise.all(queries.map((q) => fetchCseLinks(cseKey, cseCx, q)));
    rawLinks = batches.flat();
  } else {
    return [];
  }

  // Reuse the same URL patterns as HTML extraction
  const htmlBlob = rawLinks.join("\n");
  const extracted = extractSocialLinksFromHtml(htmlBlob);
  const seen = new Set<string>();
  const out: string[] = [];
  for (const u of extracted) {
    const lower = u.toLowerCase();
    if (!seen.has(lower)) {
      seen.add(lower);
      out.push(u);
    }
  }
  return out.slice(0, 12);
}
