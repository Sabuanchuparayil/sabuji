/**
 * Public marketing / lead flows — normalize URLs similarly to prospect-scan backend.
 */

function isBlockedPublicWebsiteHostname(hostname: string): boolean {
  const h = hostname.toLowerCase();
  if (h === "localhost" || h.endsWith(".local") || h.endsWith(".internal")) return true;
  if (
    /^(10\.|172\.(1[6-9]|2\d|3[01])\.|192\.168\.|127\.|0\.|169\.254\.)/.test(h) ||
    h === "[::1]" ||
    h.startsWith("[::ffff:") ||
    h.startsWith("[fc") ||
    h.startsWith("[fd") ||
    h.startsWith("[fe80:")
  ) {
    return true;
  }
  return false;
}

export type UrlNormalizeResult =
  | { ok: true; url: string; hostname: string }
  | { ok: false; error: string };

/** Website URL for Pulse scan / chatbot — http(s) only, no private IPs. */
export function normalizeMarketingWebsiteUrl(raw: string): UrlNormalizeResult {
  const trimmed = raw.trim();
  if (!trimmed) return { ok: false, error: "Enter a URL." };
  if (trimmed.length > 2048) return { ok: false, error: "URL is too long." };
  const withProto = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  let parsed: URL;
  try {
    parsed = new URL(withProto);
  } catch {
    return { ok: false, error: "That doesn’t look like a valid URL." };
  }
  if (!["http:", "https:"].includes(parsed.protocol)) {
    return { ok: false, error: "Only http or https links are supported." };
  }
  if (isBlockedPublicWebsiteHostname(parsed.hostname)) {
    return { ok: false, error: "Private or internal URLs are not accepted." };
  }
  return { ok: true, url: parsed.toString(), hostname: parsed.hostname.toLowerCase() };
}

const SOCIAL_HOST_RE =
  /^(?:www\.)?(?:instagram\.com|facebook\.com|fb\.com|linkedin\.com|(?:twitter|x)\.com|tiktok\.com|youtube\.com)$/i;

/** Required when skipping website — public https profile link on a supported host. */
export function normalizeMarketingSocialProfileUrl(raw: string): UrlNormalizeResult {
  const trimmed = raw.trim();
  if (!trimmed) return { ok: false, error: "Enter a profile link." };
  if (trimmed.length > 2048) return { ok: false, error: "URL is too long." };
  const withProto = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  let parsed: URL;
  try {
    parsed = new URL(withProto);
  } catch {
    return { ok: false, error: "That doesn’t look like a valid URL." };
  }
  if (parsed.protocol !== "https:") {
    return { ok: false, error: "Use an https profile link." };
  }
  if (!SOCIAL_HOST_RE.test(parsed.hostname.toLowerCase())) {
    return { ok: false, error: "Use Instagram, Facebook, LinkedIn, X, TikTok, or YouTube profile URL." };
  }
  if (isBlockedPublicWebsiteHostname(parsed.hostname)) {
    return { ok: false, error: "This URL isn’t accepted." };
  }
  return { ok: true, url: parsed.toString(), hostname: parsed.hostname.toLowerCase() };
}
