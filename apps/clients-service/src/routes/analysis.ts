import { svcLog} from "@sabuji/shared";
import { safeFetch } from "@sabuji/shared/dist/safe-fetch";
import { Router } from "express";
import type { Prisma } from "../generated/clients-client/client";
import { prisma } from "../lib/db";
import { canAccessClient, isAgencyUser, canEditAsAgency } from "../lib/access";
import { runWithAiFallback, AiConfigError } from "../lib/ai";
import { CRAWL_UA } from "../lib/crawl-ua";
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

interface DeepMeta {
  title?: string;
  metaDescription?: string;
  ogImage?: string;
  headings: { h1: string[]; h2: string[]; h3: string[] };
  hasMultipleH1: boolean;
  images: { total: number; withAlt: number; withoutAlt: number };
  links: { internal: number; external: number };
  hasCanonical: boolean;
  hasViewport: boolean;
  hasRobotsMeta: boolean;
  hasSchemaOrg: boolean;
  wordCount: number;
  ogTags: { title: boolean; description: boolean; image: boolean; type: boolean; url: boolean };
  twitterCard: boolean;
}

function extractDeepMeta(html: string, pageUrl: string): DeepMeta {
  const basic = extractMeta(html);

  const extractAll = (tag: string) => {
    const re = new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, "gi");
    const results: string[] = [];
    let m: RegExpExecArray | null;
    while ((m = re.exec(html)) !== null) {
      const text = m[1].replace(/<[^>]+>/g, "").trim();
      if (text) results.push(text.slice(0, 200));
    }
    return results;
  };
  const headings = { h1: extractAll("h1"), h2: extractAll("h2"), h3: extractAll("h3") };

  const imgRe = /<img\s[^>]*>/gi;
  let imgMatch: RegExpExecArray | null;
  let imgTotal = 0, imgWithAlt = 0;
  while ((imgMatch = imgRe.exec(html)) !== null) {
    imgTotal++;
    if (/\balt\s*=\s*["'][^"']+["']/i.test(imgMatch[0])) imgWithAlt++;
  }

  let parsedOrigin: string;
  try { parsedOrigin = new URL(pageUrl).origin; } catch { parsedOrigin = ""; }
  const linkRe = /<a\s[^>]*href\s*=\s*["']([^"'#]+)["'][^>]*>/gi;
  let linkMatch: RegExpExecArray | null;
  let internal = 0, external = 0;
  while ((linkMatch = linkRe.exec(html)) !== null) {
    const href = linkMatch[1].trim();
    if (!href || href.startsWith("javascript:") || href.startsWith("mailto:")) continue;
    try {
      const resolved = new URL(href, pageUrl);
      if (resolved.origin === parsedOrigin) internal++;
      else external++;
    } catch {
      internal++;
    }
  }

  const metaContent = (name: string, attr = "name") => {
    const re1 = new RegExp(`<meta[^>]+${attr}=["']${name}["'][^>]+content=["']([^"']*)["']`, "i");
    const re2 = new RegExp(`<meta[^>]+content=["']([^"']*)["'][^>]+${attr}=["']${name}["']`, "i");
    return re1.test(html) || re2.test(html);
  };
  const ogProp = (prop: string) => metaContent(`og:${prop}`, "property");

  const hasCanonical = /<link[^>]+rel=["']canonical["'][^>]*>/i.test(html);
  const hasViewport = metaContent("viewport");
  const hasRobotsMeta = metaContent("robots");
  const hasSchemaOrg = /application\/ld\+json/i.test(html) || /itemscope/i.test(html) || /schema\.org/i.test(html);

  const textOnly = html
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&[a-z]+;/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
  const wordCount = textOnly ? textOnly.split(/\s+/).length : 0;

  return {
    ...basic,
    headings,
    hasMultipleH1: headings.h1.length > 1,
    images: { total: imgTotal, withAlt: imgWithAlt, withoutAlt: imgTotal - imgWithAlt },
    links: { internal, external },
    hasCanonical,
    hasViewport,
    hasRobotsMeta,
    hasSchemaOrg,
    wordCount,
    ogTags: {
      title: ogProp("title"),
      description: ogProp("description"),
      image: ogProp("image"),
      type: ogProp("type"),
      url: ogProp("url"),
    },
    twitterCard: metaContent("twitter:card"),
  };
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

function computeDeepSeoScore(meta: DeepMeta): { score: number; notes: Record<string, unknown> } {
  let score = 0;
  const maxScore = 100;

  // Title (12 pts)
  if (meta.title) {
    score += 6;
    const len = meta.title.length;
    if (len >= 30 && len <= 60) score += 6;
    else if (len > 0) score += 2;
  }

  // Meta description (12 pts)
  if (meta.metaDescription) {
    score += 6;
    const len = meta.metaDescription.length;
    if (len >= 120 && len <= 160) score += 6;
    else if (len > 0) score += 2;
  }

  // Headings (10 pts)
  if (meta.headings.h1.length === 1) score += 6;
  else if (meta.headings.h1.length > 1) score += 2;
  if (meta.headings.h2.length > 0) score += 4;

  // Images (8 pts)
  if (meta.images.total > 0) {
    const altRatio = meta.images.withAlt / meta.images.total;
    score += Math.round(altRatio * 8);
  } else {
    score += 4;
  }

  // Technical SEO (28 pts)
  if (meta.hasCanonical) score += 6;
  if (meta.hasViewport) score += 5;
  if (meta.hasRobotsMeta) score += 4;
  if (meta.hasSchemaOrg) score += 6;
  if (meta.ogImage) score += 3;
  if (meta.twitterCard) score += 4;

  // OG completeness (12 pts)
  const ogCount = Object.values(meta.ogTags).filter(Boolean).length;
  score += Math.round((ogCount / 5) * 12);

  // Content (8 pts)
  if (meta.wordCount >= 300) score += 8;
  else if (meta.wordCount >= 100) score += 4;
  else if (meta.wordCount > 0) score += 2;

  // Links (10 pts)
  if (meta.links.internal > 0) score += 5;
  if (meta.links.external > 0) score += 5;

  const notes: Record<string, unknown> = {
    hasTitle: !!meta.title,
    hasMetaDesc: !!meta.metaDescription,
    titleLength: meta.title?.length ?? 0,
    metaLength: meta.metaDescription?.length ?? 0,
    hasOgImage: !!meta.ogImage,
    headings: meta.headings,
    hasMultipleH1: meta.hasMultipleH1,
    images: meta.images,
    links: meta.links,
    hasCanonical: meta.hasCanonical,
    hasViewport: meta.hasViewport,
    hasRobotsMeta: meta.hasRobotsMeta,
    hasSchemaOrg: meta.hasSchemaOrg,
    wordCount: meta.wordCount,
    ogTags: meta.ogTags,
    twitterCard: meta.twitterCard,
  };

  return { score: Math.min(maxScore, score), notes };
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
    take: 200,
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
    const response = await safeFetch(url, {
      method: "GET",
      headers: { "User-Agent": CRAWL_UA },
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
    svcLog.error("Crawl error:", e?.message || e);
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

router.post("/meta-rewrites", ensureAgencyRead, async (req: any, res) => {
  const rawUrl = typeof req.body?.url === "string" ? req.body.url : "";
  if (!rawUrl.trim()) return res.status(400).json({ error: "url is required" });

  const url = normalizeUrl(rawUrl);

  const analysis = await prisma.clientSiteAnalysis.findUnique({
    where: { clientId_url: { clientId: req.params.clientId, url } },
  });
  if (!analysis) {
    return res.status(404).json({ error: "No analysis found for this URL. Crawl it first." });
  }

  const client = await prisma.client.findUnique({
    where: { id: req.params.clientId },
    select: { businessName: true, businessDescription: true, targetAudience: true },
  });

  const businessContext = [
    client?.businessName ? `Business: ${client.businessName}` : null,
    client?.businessDescription ? `Description: ${client.businessDescription}` : null,
    client?.targetAudience ? `Target audience: ${client.targetAudience}` : null,
  ].filter(Boolean).join(". ");

  const prompt = `You are an SEO specialist. Analyze this webpage and suggest 3 improved meta title + description pairs.

Current URL: ${url}
Current title: ${analysis.title ?? "(none)"}
Current meta description: ${analysis.metaDescription ?? "(none)"}
${businessContext ? `\n${businessContext}` : ""}

Requirements for each suggestion:
- Title must be under 60 characters
- Description must be under 160 characters
- Include relevant keywords naturally
- Be compelling and click-worthy
- Each suggestion should take a different angle or emphasis

Return ONLY valid JSON in this exact format:
{ "suggestions": [{ "title": "...", "description": "...", "reasoning": "..." }, { "title": "...", "description": "...", "reasoning": "..." }, { "title": "...", "description": "...", "reasoning": "..." }] }`;

  try {
    const result = await runWithAiFallback(
      req.user.agencyId ?? null,
      "content",
      async ({ client: aiClient, model }) => {
        const response = await aiClient.messages.create({
          model,
          max_tokens: 1500,
          messages: [{ role: "user", content: prompt }],
        });
        const text = response.content?.[0]?.type === "text" ? (response.content[0].text ?? "") : "";
        const m = text.match(/\{[\s\S]*\}/);
        if (!m) throw new Error("No JSON in AI response");
        const parsed = JSON.parse(m[0]) as { suggestions: { title: string; description: string; reasoning: string }[] };
        if (!Array.isArray(parsed.suggestions) || parsed.suggestions.length === 0) {
          throw new Error("Invalid suggestions format");
        }
        return {
          suggestions: parsed.suggestions.slice(0, 3).map((s) => ({
            title: typeof s.title === "string" ? s.title.slice(0, 100) : "",
            description: typeof s.description === "string" ? s.description.slice(0, 200) : "",
            reasoning: typeof s.reasoning === "string" ? s.reasoning.slice(0, 300) : "",
          })),
        };
      }
    );
    return res.json(result);
  } catch (e) {
    if (e instanceof AiConfigError) {
      return res.status(503).json({ error: "AI not configured. Set up AI in API Settings.", code: "AI_NOT_CONFIGURED" });
    }
    svcLog.error("[meta-rewrites] AI error:", e instanceof Error ? e.message : e);
    return res.status(500).json({ error: "Failed to generate meta rewrite suggestions" });
  }
});

async function fetchAndAuditPage(
  url: string,
  clientId: string,
  type: "client" | "competitor",
): Promise<{ upserted: any; score: number; title: string | null; issues: string[] }> {
  const response = await fetch(url, {
    method: "GET",
    headers: { "User-Agent": CRAWL_UA },
    redirect: "follow",
    signal: AbortSignal.timeout(15000),
  });

  const issues: string[] = [];
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }

  const html = await response.text();
  const deep = extractDeepMeta(html, url);
  const { score, notes } = computeDeepSeoScore(deep);

  if (!deep.title) issues.push(`${url}: Missing <title>`);
  if (!deep.metaDescription) issues.push(`${url}: Missing meta description`);
  if (deep.hasMultipleH1) issues.push(`${url}: Multiple <h1> tags (${deep.headings.h1.length})`);
  if (deep.headings.h1.length === 0) issues.push(`${url}: No <h1> tag`);
  if (!deep.hasCanonical) issues.push(`${url}: Missing canonical URL`);
  if (!deep.hasViewport) issues.push(`${url}: Missing viewport meta`);
  if (!deep.hasSchemaOrg) issues.push(`${url}: No schema.org markup`);
  if (deep.images.withoutAlt > 0) issues.push(`${url}: ${deep.images.withoutAlt} image(s) missing alt text`);
  if (deep.wordCount < 100) issues.push(`${url}: Thin content (${deep.wordCount} words)`);
  if (!deep.twitterCard) issues.push(`${url}: Missing Twitter card`);

  const ogMissing = Object.entries(deep.ogTags).filter(([, v]) => !v).map(([k]) => k);
  if (ogMissing.length > 0) issues.push(`${url}: Missing OG tags: ${ogMissing.join(", ")}`);

  const upserted = await prisma.clientSiteAnalysis.upsert({
    where: { clientId_url: { clientId, url } },
    create: {
      clientId,
      url,
      type,
      title: deep.title ?? null,
      metaDescription: deep.metaDescription ?? null,
      ogImage: deep.ogImage ?? null,
      statusCode: response.status,
      seoScore: score,
      seoNotes: notes as Prisma.InputJsonValue,
    },
    update: {
      type,
      title: deep.title ?? null,
      metaDescription: deep.metaDescription ?? null,
      ogImage: deep.ogImage ?? null,
      statusCode: response.status,
      seoScore: score,
      seoNotes: notes as Prisma.InputJsonValue,
      crawledAt: new Date(),
    },
  });

  return { upserted, score, title: deep.title ?? null, issues };
}

router.post("/deep-crawl", ensureAgencyWrite, async (req: any, res) => {
  const body = req.body ?? {};
  const rawUrl = typeof body.url === "string" ? body.url : "";
  const type = (body.type === "competitor" ? "competitor" : "client") as "client" | "competitor";
  if (!rawUrl.trim()) return res.status(400).json({ error: "url is required" });

  const url = normalizeUrl(rawUrl);
  if (!(await isSafeUrl(url))) {
    return res.status(400).json({ error: "URL points to a private or disallowed network address" });
  }

  try {
    const { upserted } = await fetchAndAuditPage(url, req.params.clientId, type);
    return res.status(201).json(upserted);
  } catch (e: any) {
    svcLog.error("Deep crawl error:", e?.message || e);
    return res.status(502).json({ error: "Could not fetch URL" });
  }
});

function extractInternalLinks(html: string, baseUrl: string): string[] {
  let origin: string;
  try { origin = new URL(baseUrl).origin; } catch { return []; }
  const linkRe = /<a\s[^>]*href\s*=\s*["']([^"'#]+)["'][^>]*>/gi;
  const seen = new Set<string>();
  let m: RegExpExecArray | null;
  while ((m = linkRe.exec(html)) !== null) {
    const href = m[1].trim();
    if (!href || href.startsWith("javascript:") || href.startsWith("mailto:")) continue;
    try {
      const resolved = new URL(href, baseUrl);
      if (resolved.origin === origin) {
        const normalized = resolved.origin + resolved.pathname.replace(/\/$/, "");
        seen.add(normalized);
      }
    } catch { /* skip malformed */ }
  }
  return Array.from(seen);
}

router.post("/site-crawl", ensureAgencyWrite, async (req: any, res) => {
  const body = req.body ?? {};
  const rawUrl = typeof body.url === "string" ? body.url : "";
  const maxPages = Math.min(Math.max(1, Number(body.maxPages) || 5), 10);
  if (!rawUrl.trim()) return res.status(400).json({ error: "url is required" });

  const entryUrl = normalizeUrl(rawUrl);
  if (!(await isSafeUrl(entryUrl))) {
    return res.status(400).json({ error: "URL points to a private or disallowed network address" });
  }

  const clientId = req.params.clientId;
  const crawled = new Set<string>();
  const queue = [entryUrl];
  const allIssues: string[] = [];
  const pages: Array<{ url: string; seoScore: number; title: string | null }> = [];
  let totalScore = 0;

  while (queue.length > 0 && crawled.size < maxPages) {
    const url = queue.shift()!;
    if (crawled.has(url)) continue;
    crawled.add(url);

    try {
      if (url !== entryUrl && !(await isSafeUrl(url))) continue;

      const response = await fetch(url, {
        method: "GET",
        headers: { "User-Agent": CRAWL_UA },
        redirect: "follow",
        signal: AbortSignal.timeout(15000),
      });

      if (!response.ok) {
        allIssues.push(`${url}: HTTP ${response.status}`);
        continue;
      }

      const html = await response.text();

      if (crawled.size <= 1) {
        const discovered = extractInternalLinks(html, url);
        for (const link of discovered) {
          if (!crawled.has(link) && !queue.includes(link)) queue.push(link);
        }
      }

      const deep = extractDeepMeta(html, url);
      const { score, notes } = computeDeepSeoScore(deep);

      await prisma.clientSiteAnalysis.upsert({
        where: { clientId_url: { clientId, url } },
        create: {
          clientId,
          url,
          type: "client",
          title: deep.title ?? null,
          metaDescription: deep.metaDescription ?? null,
          ogImage: deep.ogImage ?? null,
          statusCode: response.status,
          seoScore: score,
          seoNotes: notes as Prisma.InputJsonValue,
        },
        update: {
          title: deep.title ?? null,
          metaDescription: deep.metaDescription ?? null,
          ogImage: deep.ogImage ?? null,
          statusCode: response.status,
          seoScore: score,
          seoNotes: notes as Prisma.InputJsonValue,
          crawledAt: new Date(),
        },
      });

      totalScore += score;
      pages.push({ url, seoScore: score, title: deep.title ?? null });

      if (!deep.title) allIssues.push(`${url}: Missing <title>`);
      if (!deep.metaDescription) allIssues.push(`${url}: Missing meta description`);
      if (deep.hasMultipleH1) allIssues.push(`${url}: Multiple <h1> tags`);
      if (deep.headings.h1.length === 0) allIssues.push(`${url}: No <h1> tag`);
      if (!deep.hasCanonical) allIssues.push(`${url}: Missing canonical URL`);
      if (!deep.hasSchemaOrg) allIssues.push(`${url}: No schema.org markup`);
      if (deep.images.withoutAlt > 0) allIssues.push(`${url}: ${deep.images.withoutAlt} image(s) missing alt text`);
    } catch (e: any) {
      allIssues.push(`${url}: Fetch failed — ${e?.message || "unknown error"}`);
    }
  }

  return res.json({
    pagesAudited: pages.length,
    averageSeoScore: pages.length > 0 ? Math.round(totalScore / pages.length) : 0,
    issues: allIssues,
    pages,
  });
});

export { router as analysisRoutes };
