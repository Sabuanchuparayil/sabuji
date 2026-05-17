import { Router } from "express";
import { CANONICAL_SITE_ORIGIN, svcLog, verifyTurnstile } from "@sabuji/shared";
import { prisma } from "../lib/db";
import { internalFetch } from "../lib/internal-fetch";
import { getServiceUrl } from "../lib/env";
import { resolveSetting } from "../lib/resolve-setting";

const PROSPECT_UA = `SabujiPulseProspect/1.0 (+${CANONICAL_SITE_ORIGIN})`;

async function checkTurnstile(token: string): Promise<boolean> {
  const secret = await resolveSetting("TURNSTILE_SECRET_KEY");
  return verifyTurnstile(token, secret);
}

const router = Router();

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

router.get("/pulse-badge/:clientId", async (req, res) => {
  const { clientId } = req.params;
  const clientsUrl = getServiceUrl("CLIENTS_SERVICE_URL", "http://localhost:4003");
  const dataRes = await internalFetch(`${clientsUrl}/internal/clients/${clientId}/pulse-badge-data`);
  if (!dataRes.ok) return res.status(404).send("Not found");
  const { score, agencyId } = (await dataRes.json()) as { score: number | null; agencyId: string };
  if (score == null) return res.status(404).send("No score");
  const agency = await prisma.agency.findUnique({
    where: { id: agencyId },
    select: { pulseBadgeEnabled: true },
  });
  if (!agency?.pulseBadgeEnabled) return res.status(404).send("Not found");

  const safeScore = Math.max(0, Math.min(100, Math.round(Number(score))));
  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="200" height="28" viewBox="0 0 200 28">
  <defs>
    <linearGradient id="g" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" style="stop-color:#6366f1"/>
      <stop offset="100%" style="stop-color:#8b5cf6"/>
    </linearGradient>
  </defs>
  <rect width="200" height="28" rx="6" fill="url(#g)"/>
  <text x="12" y="19" font-family="system-ui,Segoe UI,sans-serif" font-size="12" font-weight="600" fill="#fff">Pulse Score</text>
  <text x="188" y="19" font-family="system-ui,Segoe UI,sans-serif" font-size="13" font-weight="700" fill="#fff" text-anchor="end">${safeScore}</text>
</svg>`;
  res.setHeader("Content-Type", "image/svg+xml; charset=utf-8");
  res.setHeader("Cache-Control", "public, max-age=86400");
  return res.send(svg);
});

router.post("/prospect-scan", async (req, res) => {
  const { websiteUrl, email, turnstileToken } = req.body ?? {};
  const ts =
    typeof turnstileToken === "string" ? turnstileToken.trim() : "";
  if (!(await checkTurnstile(ts))) {
    return res.status(403).json({ error: "Captcha verification failed. Please try again." });
  }
  if (!websiteUrl || typeof websiteUrl !== "string") {
    return res.status(400).json({ error: "websiteUrl required" });
  }
  const ip =
    (req.headers["x-forwarded-for"] as string)?.split(",")[0]?.trim() ||
    req.socket.remoteAddress ||
    "unknown";
  const dayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const recent = await prisma.prospectScan.count({
    where: { ipAddress: ip, createdAt: { gte: dayAgo } },
  });
  if (recent >= 3) {
    return res.status(429).json({
      error:
        "Free scan limit reached (3 per 24 hours per IP). Try again tomorrow or sign up for unlimited scans.",
    });
  }
  const url = websiteUrl.trim().startsWith("http") ? websiteUrl.trim() : `https://${websiteUrl.trim()}`;

  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return res.status(400).json({ error: "Invalid URL" });
  }
  if (!["http:", "https:"].includes(parsed.protocol)) {
    return res.status(400).json({ error: "Only http/https URLs are allowed" });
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
    return res.status(400).json({ error: "Private/internal URLs are not allowed" });
  }

  const scan = await prisma.prospectScan.create({
    data: {
      websiteUrl: url,
      email: typeof email === "string" ? email : null,
      status: "scanning",
      ipAddress: ip,
    },
  });
  try {
    const pageRes = await fetch(url, {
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
    const breakdown = { seoScore: seo, socialCoverage, brandCompleteness: brand };
    await prisma.prospectScan.update({
      where: { id: scan.id },
      data: {
        pulseScore: composite,
        breakdown,
        status: "complete",
      },
    });
    if (email && typeof email === "string" && email.includes("@")) {
      const clientsUrl = getServiceUrl("CLIENTS_SERVICE_URL", "http://localhost:4003");
      await internalFetch(`${clientsUrl}/internal/pulse-leads/from-prospect-scan`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ websiteUrl: url, email, prospectScanId: scan.id }),
      }).catch(() => {});
    }
    return res.json({ id: scan.id, score: composite, breakdown, status: "complete" });
  } catch (e) {
    svcLog.error("[public/prospect-scan]", e);
    await prisma.prospectScan.update({
      where: { id: scan.id },
      data: { status: "failed" },
    });
    return res.status(500).json({ error: "Scan failed", id: scan.id, status: "failed" });
  }
});

router.get("/prospect-scan/:id", async (req, res) => {
  const row = await prisma.prospectScan.findUnique({ where: { id: req.params.id } });
  if (!row) return res.status(404).json({ error: "Not found" });
  return res.json({
    id: row.id,
    score: row.pulseScore,
    breakdown: row.breakdown,
    status: row.status,
    websiteUrl: row.websiteUrl,
  });
});

export { router as publicPulseRoutes };
