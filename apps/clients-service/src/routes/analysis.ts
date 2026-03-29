import { Router } from "express";
import type { Prisma } from "../generated/clients-client/client";
import { prisma } from "../lib/db";
import { canAccessClient, isAgencyUser, canEditAsAgency } from "../lib/access";
import dns from "dns/promises";
import net from "net";

const router = Router({ mergeParams: true });

function isPrivateIp(ip: string): boolean {
  if (net.isIPv4(ip)) {
    const parts = ip.split(".").map(Number);
    if (parts[0] === 10) return true;
    if (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) return true;
    if (parts[0] === 192 && parts[1] === 168) return true;
    if (parts[0] === 127) return true;
    if (parts[0] === 169 && parts[1] === 254) return true;
    if (parts[0] === 0) return true;
    return false;
  }
  if (net.isIPv6(ip)) {
    const lower = ip.toLowerCase().replace(/\s/g, "");
    if (lower === "::1" || lower === "::") return true;
    if (lower.startsWith("fe80:")) return true;
    if (lower.startsWith("fc") || lower.startsWith("fd")) return true;
    if (lower.startsWith("::ffff:")) {
      const mapped = lower.slice(7);
      if (net.isIPv4(mapped)) return isPrivateIp(mapped);
    }
    if (lower.startsWith("100:") && lower.includes("::")) return true;
    return false;
  }
  return true;
}

async function isSafeUrl(url: string): Promise<boolean> {
  try {
    const parsed = new URL(url);
    if (!["http:", "https:"].includes(parsed.protocol)) return false;
    const hostname = parsed.hostname;
    if (net.isIP(hostname)) return !isPrivateIp(hostname);
    const results = await dns.lookup(hostname, { all: true });
    if (results.length === 0) return false;
    return results.every((r) => !isPrivateIp(r.address));
  } catch {
    return false;
  }
}

function normalizeUrl(url: string): string {
  let u = url.trim();
  if (!/^https?:\/\//i.test(u)) u = "https://" + u;
  try {
    const parsed = new URL(u);
    return parsed.origin + (parsed.pathname === "/" ? "" : parsed.pathname);
  } catch {
    return u;
  }
}

/** Simple HTML meta extraction (no cheerio dependency) */
function extractMeta(html: string): { title?: string; metaDescription?: string; ogImage?: string } {
  const result: { title?: string; metaDescription?: string; ogImage?: string } = {};
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  if (titleMatch) result.title = titleMatch[1].replace(/<[^>]+>/g, "").trim().slice(0, 500);
  const metaDesc = html.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']*)["']/i) || html.match(/<meta[^>]+content=["']([^"']*)["'][^>]+name=["']description["']/i);
  if (metaDesc) result.metaDescription = metaDesc[1].trim().slice(0, 1000);
  const ogImage = html.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']*)["']/i) || html.match(/<meta[^>]+content=["']([^"']*)["'][^>]+property=["']og:image["']/i);
  if (ogImage) result.ogImage = ogImage[1].trim().slice(0, 2048);
  return result;
}

function computeSeoScore(meta: { title?: string; metaDescription?: string; ogImage?: string }): { score: number; notes: Record<string, unknown> } {
  const notes: Record<string, unknown> = {
    hasTitle: !!meta.title,
    hasMetaDesc: !!meta.metaDescription,
    titleLength: meta.title?.length ?? 0,
    metaLength: meta.metaDescription?.length ?? 0,
    hasOgImage: !!meta.ogImage,
  };
  let score = 0;
  if (notes.hasTitle) score += 25;
  if (notes.hasMetaDesc) score += 25;
  if ((notes.titleLength as number) >= 30 && (notes.titleLength as number) <= 60) score += 15;
  else if (notes.hasTitle) score += 5;
  if ((notes.metaLength as number) >= 120 && (notes.metaLength as number) <= 160) score += 20;
  else if (notes.hasMetaDesc) score += 5;
  if (notes.hasOgImage) score += 15;
  return { score: Math.min(100, score), notes };
}

async function ensureAgencyRead(req: any, res: any, next: () => void) {
  if (!isAgencyUser(req.user)) return res.status(403).json({ error: "Analysis is agency-only" });
  const allowed = await canAccessClient(req.user, req.params.clientId);
  if (!allowed) return res.status(404).json({ error: "Client not found" });
  next();
}

async function ensureAgencyWrite(req: any, res: any, next: () => void) {
  if (!canEditAsAgency(req.user)) return res.status(403).json({ error: "Analysis write is restricted to agency editors" });
  const allowed = await canAccessClient(req.user, req.params.clientId);
  if (!allowed) return res.status(404).json({ error: "Client not found" });
  next();
}

/** GET /clients/:clientId/analysis — list site analyses (all agency members including viewer) */
router.get("/", ensureAgencyRead, async (req: any, res) => {
  const list = await prisma.clientSiteAnalysis.findMany({
    where: { clientId: req.params.clientId },
    orderBy: { crawledAt: "desc" },
  });
  return res.json(list);
});

/** POST /clients/:clientId/analysis/crawl — crawl a URL and store/update analysis (agency only) */
router.post("/crawl", ensureAgencyWrite, async (req: any, res) => {
  const body = req.body ?? {};
  const rawUrl = typeof body.url === "string" ? body.url : "";
  const type = (body.type === "competitor" ? "competitor" : "client") as "client" | "competitor";
  if (!rawUrl.trim()) return res.status(400).json({ error: "url is required" });

  const url = normalizeUrl(rawUrl);

  if (!(await isSafeUrl(url))) {
    return res.status(400).json({ error: "URL points to a private or disallowed network address" });
  }

  let statusCode: number | null = null;
  let title: string | null = null;
  let metaDescription: string | null = null;
  let ogImage: string | null = null;

  try {
    const response = await fetch(url, {
      method: "GET",
      headers: { "User-Agent": "SabujiBot/1.0 (Discovery)" },
      redirect: "follow",
      signal: AbortSignal.timeout(15000),
    });
    statusCode = response.status;
    if (!response.ok) {
      const existing = await prisma.clientSiteAnalysis.findUnique({
        where: { clientId_url: { clientId: req.params.clientId, url } },
      });
      if (existing) {
        const updated = await prisma.clientSiteAnalysis.update({
          where: { id: existing.id },
          data: { statusCode },
        });
        return res.json(updated);
      }
      return res.status(502).json({ error: "Site returned " + statusCode, statusCode });
    }
    const html = await response.text();
    const meta = extractMeta(html);
    title = meta.title ?? null;
    metaDescription = meta.metaDescription ?? null;
    ogImage = meta.ogImage ?? null;
  } catch (e: any) {
    console.error("Crawl error:", e?.message || e);
    return res.status(502).json({ error: "Could not fetch URL" });
  }

  const { score, notes } = computeSeoScore({ title: title ?? undefined, metaDescription: metaDescription ?? undefined, ogImage: ogImage ?? undefined });

  const upserted = await prisma.clientSiteAnalysis.upsert({
    where: { clientId_url: { clientId: req.params.clientId, url } },
    create: {
      clientId: req.params.clientId,
      url,
      type,
      title,
      metaDescription,
      ogImage,
      statusCode,
      seoScore: score,
      seoNotes: notes as Prisma.InputJsonValue,
    },
    update: {
      type,
      title,
      metaDescription,
      ogImage,
      statusCode,
      seoScore: score,
      seoNotes: notes as Prisma.InputJsonValue,
      crawledAt: new Date(),
    },
  });
  return res.status(201).json(upserted);
});

export { router as analysisRoutes };
