import { getCreditWeight } from "./credit-weights";

/** Canonical calendar / campaign content shapes (aligned with CampaignRequirementsTab). */
export const CANONICAL_FORMATS = [
  "image_post",
  "reel",
  "carousel",
  "story",
  "text_post",
  "video",
  "post",
] as const;

export type CalendarContentFormat = (typeof CANONICAL_FORMATS)[number];

/**
 * Default weighted mix per platform (percent-like weights; summed per platform).
 * Used when marketing strategy does not specify contentTypes for that platform.
 */
export const PLATFORM_CONTENT_MIX: Record<string, Record<string, number>> = {
  instagram: { image_post: 60, reel: 25, carousel: 10, story: 5 },
  facebook: { image_post: 50, video: 30, text_post: 15, carousel: 5 },
  tiktok: { video: 90, image_post: 10 },
  youtube: { video: 95, image_post: 5 },
  linkedin: { text_post: 50, image_post: 30, carousel: 15, video: 5 },
  twitter: { text_post: 40, image_post: 40, video: 15, carousel: 5 },
  default: { image_post: 50, text_post: 25, video: 15, carousel: 10 },
};

const FORMAT_ALIASES: Record<string, CalendarContentFormat> = {
  image_post: "image_post",
  image: "image_post",
  reel: "reel",
  reels: "reel",
  carousel: "carousel",
  carousels: "carousel",
  story: "story",
  stories: "story",
  text_post: "text_post",
  text: "text_post",
  video: "video",
  videos: "video",
  shorts: "video",
  post: "post",
};

/** Normalize user/strategy strings to a canonical format key. */
export function normalizeContentFormat(raw: string): CalendarContentFormat {
  const x = raw
    .toLowerCase()
    .trim()
    .replace(/\s+/g, "_")
    .replace(/-/g, "_");
  const mapped = FORMAT_ALIASES[x];
  if (mapped) return mapped;
  if (x === "short_form_video") return "video";
  return "image_post";
}

/** Map internal keys to canonical format for storage. */
export function formatForStorage(format: string): string {
  const f = normalizeContentFormat(format);
  return f === "post" ? "image_post" : f;
}

/**
 * Pick a format for one calendar slot.
 * Strategy override: if platform has contentTypes[], pick uniformly at random among normalized types.
 * Otherwise: weighted random from PLATFORM_CONTENT_MIX for the platform (or default).
 */
export function assignContentFormat(
  platform: string,
  strategyContentTypes?: string[],
): string {
  const p = platform.toLowerCase();
  if (strategyContentTypes && strategyContentTypes.length > 0) {
    const normalized = strategyContentTypes
      .map((t) => normalizeContentFormat(t))
      .filter((f) => f !== "post");
    const pool = normalized.length > 0 ? normalized : ["image_post"];
    return pool[Math.floor(Math.random() * pool.length)] ?? "image_post";
  }

  const mix = PLATFORM_CONTENT_MIX[p] ?? PLATFORM_CONTENT_MIX.default;
  const entries = Object.entries(mix).filter(([, w]) => w > 0);
  if (entries.length === 0) return "image_post";
  const total = entries.reduce((s, [, w]) => s + w, 0);
  let r = Math.random() * total;
  for (const [fmt, w] of entries) {
    r -= w;
    if (r <= 0) return fmt;
  }
  return entries[entries.length - 1][0];
}

/** Credits charged per format when auto-generating media (matches creatives_generate / video_generate weights). */
export function mediaCreditsForFormat(format: string): number {
  const f = normalizeContentFormat(format);
  if (f === "video" || f === "reel") return getCreditWeight("video_generate");
  if (f === "image_post" || f === "carousel") return getCreditWeight("creatives_generate");
  return 0;
}

export function estimateBatchMediaCredits(
  slots: { contentFormat: string }[],
): { imageSlots: number; videoSlots: number; totalCredits: number } {
  let imageSlots = 0;
  let videoSlots = 0;
  let totalCredits = 0;
  for (const s of slots) {
    const c = mediaCreditsForFormat(s.contentFormat);
    totalCredits += c;
    const f = normalizeContentFormat(s.contentFormat);
    if (f === "video" || f === "reel") videoSlots += 1;
    else if (f === "image_post" || f === "carousel") imageSlots += 1;
  }
  return { imageSlots, videoSlots, totalCredits };
}
