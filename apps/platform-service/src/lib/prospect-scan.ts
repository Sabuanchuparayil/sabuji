import { CANONICAL_SITE_ORIGIN, svcLog } from "@sabuji/shared";
import { safeFetch } from "@sabuji/shared/safe-fetch";
import { prisma } from "./db";
import { internalFetch } from "./internal-fetch";
import { getServiceUrl } from "./env";
import { buildProspectFindings, type ProspectFindings } from "./prospect-findings";

const PROSPECT_UA = `SabujiPulseProspect/1.0 (+${CANONICAL_SITE_ORIGIN})`;

export type ProspectScanBreakdown = {
  seoScore: number;
  socialCoverage: number;
  brandCompleteness: number;
} & ProspectFindings;

export type ProspectScanResult =
  | { ok: true; id: string; score: number; breakdown: ProspectScanBreakdown; websiteUrl: string }
  | { ok: false; error: string; id?: string; status?: string };

function extractMeta(html: string): { title?: string; metaDescription?: string; ogImage?: string } {
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = titleMatch ? titleMatch[1].replace(/<[^>]+>/g, "").trim().slice(0, 500) : undefined;
  const metaDesc =
    html.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']*)["']/i) ||
    html.match(/<meta[^>]+content=["']([^"']*)["'][^>]+name=["']description["']/i);
  const metaDescription = metaDesc ? metaDesc[1].trim().slice(0, 1000) : undefined;
  const ogImage =
    html.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']*)["']/i) ||
    html.match(/<meta[^>]+content=["']([^"']*)["'][^>]+property=["']og:image["']/i);
  const ogImageVal = ogImage ? ogImage[1].trim().slice(0, 2048) : undefined;
  return { title, metaDescription, ogImage: ogImageVal };
}

function computeSeoScore(meta: { title?: string; metaDescription?: string; ogImage?: string }): number {
  let score = 0;
  if (meta.title) {
    score += 25;
    if (meta.title.length >= 30 && meta.title.length <= 60) score += 15;
    else score += 5;
  }
  if (meta.metaDescription) {
    score += 25;
    if (meta.metaDescription.length >= 120 && meta.metaDescription.length <= 160) score += 20;
    else score += 5;
  }
  if (meta.ogImage) score += 15;
  return Math.min(100, score);
}

function countSocialHandles(html: string): number {
  const patterns = [
    /https?:\/\/(?:www\.)?instagram\.com\/[a-zA-Z0-9_.]+/gi,
    /https?:\/\/(?:www\.)?facebook\.com\/[a-zA-Z0-9_.]+/gi,
    /https?:\/\/(?:www\.)?linkedin\.com\/(?:company|in)\/[a-zA-Z0-9_-]+/gi,
    /https?:\/\/(?:www\.)?(?:twitter|x)\.com\/[a-zA-Z0-9_]+/gi,
    /https?:\/\/(?:www\.)?tiktok\.com\/@[a-zA-Z0-9_.]+/gi,
    /https?:\/\/(?:www\.)?youtube\.com\/(?:@|channel\/|c\/)[a-zA-Z0-9_-]+/gi,
  ];
  const seen = new Set<string>();
  for (const pat of patterns) {
    const matches = html.match(pat) || [];
    for (const m of matches) {
      const lower = m.toLowerCase();
      if (!seen.has(lower)) seen.add(lower);
    }
  }
  return seen.size;
}

function brandCompleteness(meta: { title?: string; metaDescription?: string; ogImage?: string }): number {
  let pts = 0;
  if (meta.title) pts += 40;
  if (meta.metaDescription) pts += 35;
  if (meta.ogImage) pts += 25;
  return Math.min(100, pts);
}

export function normalizeProspectWebsiteUrl(raw: string): { ok: true; url: string } | { ok: false; error: string } {
  const url = raw.trim().startsWith("http") ? raw.trim() : `https://${raw.trim()}`;
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return { ok: false, error: "Invalid URL" };
  }
  if (!["http:", "https:"].includes(parsed.protocol)) {
    return { ok: false, error: "Only http/https URLs are allowed" };
  }
  const hostname = parsed.hostname.toLowerCase();
  if (
    hostname === "localhost" ||
    hostname.endsWith(".local") ||
    hostname.endsWith(".internal") ||
    /^(10\.|172\.(1[6-9]|2\d|3[01])\.|192\.168\.|127\.|0\.|169\.254\.)/.test(hostname) ||
    hostname === "[::1]" ||
    hostname.startsWith("[::ffff:") ||
    hostname.startsWith("[fc") ||
    hostname.startsWith("[fd") ||
    hostname.startsWith("[fe80:")
  ) {
    return { ok: false, error: "Private/internal URLs are not allowed" };
  }
  return { ok: true, url };
}

/** Run a prospect scan (no IP rate limit — caller must enforce its own limits). */
export async function runProspectScan(opts: {
  websiteUrl: string;
  email?: string | null;
  ipAddress?: string | null;
  linkLeadEmail?: boolean;
}): Promise<ProspectScanResult> {
  const normalized = normalizeProspectWebsiteUrl(opts.websiteUrl);
  if (!normalized.ok) {
    return { ok: false as const, error: normalized.error };
  }

  const scan = await prisma.prospectScan.create({
    data: {
      websiteUrl: normalized.url,
      email: opts.email && opts.email.includes("@") ? opts.email : null,
      status: "scanning",
      ipAddress: opts.ipAddress ?? "internal",
    },
  });

  try {
    const pageRes = await safeFetch(normalized.url, {
      signal: AbortSignal.timeout(15000),
      headers: { "User-Agent": PROSPECT_UA },
    });
    const html = await pageRes.text();
    const meta = extractMeta(html);
    const seo = computeSeoScore(meta);
    const social = countSocialHandles(html);
    const socialCoverage = Math.min(100, Math.round((social / 6) * 100));
    const brand = brandCompleteness(meta);
    const composite = Math.round(seo * 0.4 + socialCoverage * 0.3 + brand * 0.3);
    const finalUrl = pageRes.url || normalized.url;
    const breakdown: ProspectScanBreakdown = {
      seoScore: seo,
      socialCoverage,
      brandCompleteness: brand,
      ...buildProspectFindings(html, finalUrl, meta),
    };
    await prisma.prospectScan.update({
      where: { id: scan.id },
      data: {
        pulseScore: composite,
        breakdown,
        status: "complete",
      },
    });

    if (opts.linkLeadEmail && opts.email && opts.email.includes("@")) {
      const clientsUrl = getServiceUrl("CLIENTS_SERVICE_URL", "http://localhost:4003");
      await internalFetch(`${clientsUrl}/internal/pulse-leads/from-prospect-scan`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          websiteUrl: normalized.url,
          email: opts.email,
          prospectScanId: scan.id,
        }),
      }).catch(() => {});
    }

    return {
      ok: true,
      id: scan.id,
      score: composite,
      breakdown,
      websiteUrl: normalized.url,
    };
  } catch (e) {
    svcLog.error("[prospect-scan]", e);
    await prisma.prospectScan.update({
      where: { id: scan.id },
      data: { status: "failed" },
    });
    return { ok: false, error: "Scan failed", id: scan.id, status: "failed" };
  }
}
