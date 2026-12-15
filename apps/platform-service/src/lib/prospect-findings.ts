export type PageMeta = { title?: string; metaDescription?: string; ogImage?: string };

export type ProspectFindings = {
  /** Highest-impact fixes first, each naming what was actually found on this page. */
  quickWins: string[];
  strengths: string[];
  socialPlatforms: string[];
};

const SOCIAL_PLATFORMS: ReadonlyArray<{ name: string; pattern: RegExp }> = [
  { name: "Instagram", pattern: /https?:\/\/(?:www\.)?instagram\.com\/(?!p\/|reel\/|explore\/)[a-zA-Z0-9_.]+/i },
  { name: "Facebook", pattern: /https?:\/\/(?:www\.)?facebook\.com\/(?!sharer|share|dialog|tr\b|plugins)[a-zA-Z0-9_.]+/i },
  { name: "LinkedIn", pattern: /https?:\/\/(?:www\.)?linkedin\.com\/(?:company|in)\/[a-zA-Z0-9_-]+/i },
  { name: "X", pattern: /https?:\/\/(?:www\.)?(?:twitter|x)\.com\/(?!intent|share|home)[a-zA-Z0-9_]+/i },
  { name: "TikTok", pattern: /https?:\/\/(?:www\.)?tiktok\.com\/@[a-zA-Z0-9_.]+/i },
  { name: "YouTube", pattern: /https?:\/\/(?:www\.)?youtube\.com\/(?:@|channel\/|c\/)[a-zA-Z0-9_-]+/i },
];

const MAX_QUICK_WINS = 5;
const MAX_STRENGTHS = 4;

const ENTITIES: Record<string, string> = { amp: "&", quot: '"', apos: "'", lt: "<", gt: ">", nbsp: " " };

const MAX_CODE_POINT = 0x10ffff;

export const decodeEntities = (text: string): string =>
  text.replace(/&(#\d+|#x[0-9a-f]+|[a-z]+);/gi, (match, code: string) => {
    if (!code.startsWith("#")) return ENTITIES[code.toLowerCase()] ?? match;
    const isHex = code[1] === "x" || code[1] === "X";
    const point = isHex ? parseInt(code.slice(2), 16) : Number(code.slice(1));
    if (!Number.isInteger(point) || point < 0 || point > MAX_CODE_POINT) return match;
    return String.fromCodePoint(point);
  });

const quote = (raw: string, max = 70): string => {
  const text = decodeEntities(raw);
  return `“${text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text}”`;
};

const visibleTextLength = (html: string): number =>
  html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&[a-z#0-9]+;/gi, " ")
    .replace(/\s+/g, " ")
    .trim().length;

export function detectSocialPlatforms(html: string): string[] {
  return SOCIAL_PLATFORMS.filter((p) => p.pattern.test(html)).map((p) => p.name);
}

/**
 * Site-specific findings for the public Pulse Check. Every quick win quotes or
 * counts something from the scanned page so two sites never get the same tip
 * unless they genuinely share the same gap.
 */
export function buildProspectFindings(html: string, pageUrl: string, meta: PageMeta): ProspectFindings {
  let host = pageUrl;
  let isHttps = false;
  try {
    const parsed = new URL(pageUrl);
    host = parsed.hostname.replace(/^www\./, "");
    isHttps = parsed.protocol === "https:";
  } catch {
    // keep raw URL as the display host
  }

  const wins: Array<{ weight: number; text: string }> = [];
  const strengths: string[] = [];
  const socialPlatforms = detectSocialPlatforms(html);

  if (!isHttps) {
    wins.push({ weight: 100, text: `${host} loads over plain http — browsers flag it as “Not secure”. Serve it over https and redirect http traffic.` });
  }

  const title = meta.title ? decodeEntities(meta.title).trim() : undefined;
  if (!title) {
    wins.push({ weight: 95, text: `${host} has no <title> tag, so search results and browser tabs show a bare URL. Add a 30–60 character title naming what you offer.` });
  } else if (title.length < 30 || title.length > 60) {
    wins.push({
      weight: 60,
      text: `Your page title ${quote(title)} is ${title.length} characters. Aim for 30–60 so Google shows it in full${title.length < 30 ? " and it says what you offer" : ""}.`,
    });
  } else {
    strengths.push(`Page title is a search-friendly ${title.length} characters: ${quote(title)}.`);
  }

  const description = meta.metaDescription ? decodeEntities(meta.metaDescription).trim() : undefined;
  if (!description) {
    wins.push({ weight: 85, text: `${host} has no meta description, so Google writes its own snippet. Add a 120–160 character summary with a clear reason to click.` });
  } else if (description.length < 120 || description.length > 160) {
    wins.push({
      weight: 50,
      text: `Your meta description is ${description.length} characters (${quote(description, 60)}). ${description.length < 120 ? "Expand it" : "Trim it"} to 120–160 so search results show a complete pitch.`,
    });
  } else {
    strengths.push(`Meta description is a well-sized ${description.length} characters.`);
  }

  if (!meta.ogImage) {
    wins.push({ weight: 70, text: `Links to ${host} shared on LinkedIn, WhatsApp or X show no preview image. Add an og:image (1200×630) so shares look clickable.` });
  } else {
    strengths.push("Social share preview image (og:image) is set.");
  }

  const missingSocial = SOCIAL_PLATFORMS.map((p) => p.name).filter((n) => !socialPlatforms.includes(n));
  if (socialPlatforms.length === 0) {
    wins.push({ weight: 80, text: `No social profile links were found on ${host}. Link the profiles you actively run so customers and search engines can connect them to your brand.` });
  } else {
    strengths.push(`Links to ${socialPlatforms.join(", ")} found on your homepage.`);
    if (socialPlatforms.length < 3) {
      wins.push({
        weight: 40,
        text: `Only ${socialPlatforms.join(" and ")} ${socialPlatforms.length === 1 ? "is" : "are"} linked from ${host}. If you're active on ${missingSocial.slice(0, 3).join(", ")}, link those too.`,
      });
    }
  }

  const h1Count = (html.match(/<h1[\s>]/gi) ?? []).length;
  if (h1Count === 0) {
    wins.push({ weight: 65, text: `Your homepage has no <h1> heading. Add one that states what ${host} does — it's the strongest on-page signal for search and AI assistants.` });
  } else if (h1Count > 1) {
    wins.push({ weight: 30, text: `Your homepage has ${h1Count} <h1> headings. Keep one main heading and turn the rest into <h2>s so the page topic is clear.` });
  }

  if (!/<meta[^>]+name=["']viewport["']/i.test(html)) {
    wins.push({ weight: 75, text: `No mobile viewport tag was found, so ${host} may render zoomed-out on phones. Add <meta name="viewport" content="width=device-width, initial-scale=1">.` });
  }

  if (!/application\/ld\+json/i.test(html)) {
    wins.push({ weight: 45, text: `${host} has no structured data. Add Organization or LocalBusiness schema (JSON-LD) so Google and AI search can show your name, logo and contact details.` });
  } else {
    strengths.push("Structured data (JSON-LD) is present.");
  }

  if (!/<link[^>]+rel=["']canonical["']/i.test(html)) {
    wins.push({ weight: 25, text: `No canonical link tag on ${host}. Add one so search engines don't split ranking across duplicate URLs.` });
  }

  const images = html.match(/<img\b[^>]*>/gi) ?? [];
  const missingAlt = images.filter((tag) => !/\salt=["'][^"']+["']/i.test(tag)).length;
  if (missingAlt > 0) {
    wins.push({
      weight: 20 + Math.min(20, missingAlt),
      text: `${missingAlt} of ${images.length} images on your homepage have no alt text. Describe them for accessibility and image search.`,
    });
  }

  if (visibleTextLength(html) < 250) {
    wins.push({ weight: 55, text: `Your homepage serves almost no readable text before JavaScript runs. Search engines and AI assistants may see an empty page — render key copy in the HTML.` });
  }

  return {
    quickWins: wins
      .sort((a, b) => b.weight - a.weight)
      .slice(0, MAX_QUICK_WINS)
      .map((w) => w.text),
    strengths: strengths.slice(0, MAX_STRENGTHS),
    socialPlatforms,
  };
}
