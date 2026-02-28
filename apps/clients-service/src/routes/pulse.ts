import { Router } from "express";
import type { Prisma } from "../generated/clients-client/client";
import { prisma } from "../lib/db";
import { canAccessClient, canEditAsAgency } from "../lib/access";

const router = Router({ mergeParams: true });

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

function extractMeta(html: string): { title?: string; metaDescription?: string; ogImage?: string; themeColor?: string; favicon?: string; socialLinks: string[] } {
  const result: { title?: string; metaDescription?: string; ogImage?: string; themeColor?: string; favicon?: string; socialLinks: string[] } = { socialLinks: [] };

  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  if (titleMatch) result.title = titleMatch[1].replace(/<[^>]+>/g, "").trim().slice(0, 500);

  const metaDesc = html.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']*)["']/i) || html.match(/<meta[^>]+content=["']([^"']*)["'][^>]+name=["']description["']/i);
  if (metaDesc) result.metaDescription = metaDesc[1].trim().slice(0, 1000);

  const ogImage = html.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']*)["']/i) || html.match(/<meta[^>]+content=["']([^"']*)["'][^>]+property=["']og:image["']/i);
  if (ogImage) result.ogImage = ogImage[1].trim().slice(0, 2048);

  const theme = html.match(/<meta[^>]+name=["']theme-color["'][^>]+content=["']([^"']*)["']/i);
  if (theme) result.themeColor = theme[1].trim().slice(0, 32);

  const fav = html.match(/<link[^>]+rel=["'](?:icon|shortcut icon)["'][^>]+href=["']([^"']*)["']/i);
  if (fav) result.favicon = fav[1].trim().slice(0, 2048);

  const socialPatterns = [
    /https?:\/\/(?:www\.)?instagram\.com\/[a-zA-Z0-9_.]+/gi,
    /https?:\/\/(?:www\.)?facebook\.com\/[a-zA-Z0-9_.]+/gi,
    /https?:\/\/(?:www\.)?linkedin\.com\/(?:company|in)\/[a-zA-Z0-9_-]+/gi,
    /https?:\/\/(?:www\.)?(?:twitter|x)\.com\/[a-zA-Z0-9_]+/gi,
    /https?:\/\/(?:www\.)?tiktok\.com\/@[a-zA-Z0-9_.]+/gi,
    /https?:\/\/(?:www\.)?youtube\.com\/(?:@|channel\/|c\/)[a-zA-Z0-9_-]+/gi,
  ];
  const seen = new Set<string>();
  for (const pat of socialPatterns) {
    const matches = html.match(pat) || [];
    for (const m of matches) {
      const lower = m.toLowerCase();
      if (!seen.has(lower)) {
        seen.add(lower);
        result.socialLinks.push(m);
      }
    }
  }

  return result;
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

function computePresenceScore(websiteScore: number, socialScore: number, brandScore: number): { total: number; breakdown: Record<string, number> } {
  const weights = { website: 0.35, social: 0.40, brand: 0.25 };
  const total = Math.round(websiteScore * weights.website + socialScore * weights.social + brandScore * weights.brand);
  return { total: Math.min(100, Math.max(0, total)), breakdown: { website: websiteScore, social: socialScore, brand: brandScore } };
}

function platformFromUrl(url: string): string | null {
  const lower = url.toLowerCase();
  if (lower.includes("instagram.com")) return "instagram";
  if (lower.includes("facebook.com")) return "facebook";
  if (lower.includes("linkedin.com")) return "linkedin";
  if (lower.includes("twitter.com") || lower.includes("x.com")) return "twitter";
  if (lower.includes("tiktok.com")) return "tiktok";
  if (lower.includes("youtube.com")) return "youtube";
  return null;
}

function handleFromUrl(url: string): string | null {
  const match = url.match(/(?:instagram|facebook|tiktok)\.com\/(@?[a-zA-Z0-9_.]+)/i) ||
    url.match(/(?:twitter|x)\.com\/(@?[a-zA-Z0-9_]+)/i) ||
    url.match(/linkedin\.com\/(?:company|in)\/([a-zA-Z0-9_-]+)/i) ||
    url.match(/youtube\.com\/(?:@|channel\/|c\/)([a-zA-Z0-9_-]+)/i);
  return match ? match[1] : null;
}

/** POST /clients/:clientId/pulse — run a Pulse Check (crawl website, analyze social presence, compute presence score) */
router.post("/", async (req: any, res) => {
  if (!canEditAsAgency(req.user)) return res.status(403).json({ error: "Only agency editors can run pulse checks" });
  const { clientId } = req.params;
  const allowed = await canAccessClient(req.user, clientId);
  if (!allowed) return res.status(404).json({ error: "Client not found" });

  const client = await prisma.client.findUnique({
    where: { id: clientId },
    include: { socialHandles: true, brandAssets: true, siteAnalyses: true },
  });
  if (!client) return res.status(404).json({ error: "Client not found" });

  await prisma.client.update({ where: { id: clientId }, data: { onboardingStatus: "scanning" } });

  const insights: { insightType: string; title: string; description: string; platform: string; confidence: number }[] = [];
  let websiteScore = 0;
  let socialScore = 0;
  let brandScore = 0;

  // --- Website crawl ---
  if (client.websiteUrl) {
    const url = normalizeUrl(client.websiteUrl);
    try {
      const response = await fetch(url, {
        method: "GET",
        headers: { "User-Agent": "SabujiBot/2.0 (PulseCheck)" },
        redirect: "follow",
        signal: AbortSignal.timeout(15000),
      });
      if (response.ok) {
        const html = await response.text();
        const meta = extractMeta(html);
        websiteScore = computeSeoScore(meta);

        await prisma.clientSiteAnalysis.upsert({
          where: { clientId_url: { clientId, url } },
          create: { clientId, url, type: "client", title: meta.title ?? null, metaDescription: meta.metaDescription ?? null, ogImage: meta.ogImage ?? null, statusCode: response.status, seoScore: websiteScore, seoNotes: { hasTitle: !!meta.title, hasMetaDesc: !!meta.metaDescription, hasOgImage: !!meta.ogImage, titleLength: meta.title?.length ?? 0, metaLength: meta.metaDescription?.length ?? 0 } as Prisma.InputJsonValue },
          update: { title: meta.title ?? null, metaDescription: meta.metaDescription ?? null, ogImage: meta.ogImage ?? null, statusCode: response.status, seoScore: websiteScore, seoNotes: { hasTitle: !!meta.title, hasMetaDesc: !!meta.metaDescription, hasOgImage: !!meta.ogImage, titleLength: meta.title?.length ?? 0, metaLength: meta.metaDescription?.length ?? 0 } as Prisma.InputJsonValue, crawledAt: new Date() },
        });

        // Extract brand assets
        if (meta.favicon) {
          const faviconUrl = meta.favicon.startsWith("http") ? meta.favicon : new URL(meta.favicon, url).toString();
          await prisma.clientBrandAsset.upsert({
            where: { id: (await prisma.clientBrandAsset.findFirst({ where: { clientId, type: "logo", notes: "auto-extracted" } }))?.id ?? "nonexistent" },
            create: { clientId, type: "logo", name: "Website favicon", url: faviconUrl, notes: "auto-extracted" },
            update: { url: faviconUrl },
          }).catch(() => {
            prisma.clientBrandAsset.create({ data: { clientId, type: "logo", name: "Website favicon", url: faviconUrl, notes: "auto-extracted" } }).catch(() => {});
          });
        }

        if (meta.themeColor) {
          await prisma.client.update({
            where: { id: clientId },
            data: { brandKit: { ...(typeof client.brandKit === "object" && client.brandKit ? client.brandKit as Record<string, unknown> : {}), primaryColor: meta.themeColor, source: "auto-extracted" } },
          });
          insights.push({ insightType: "brand_asset_found", title: "Brand color detected", description: `Primary brand color ${meta.themeColor} extracted from website.`, platform: "website", confidence: 0.8 });
        }

        // Cross-reference social links
        for (const socialUrl of meta.socialLinks) {
          const platform = platformFromUrl(socialUrl);
          const handle = handleFromUrl(socialUrl);
          if (platform && handle) {
            const exists = client.socialHandles.some((h) => h.platform === platform);
            if (!exists) {
              await prisma.clientSocialHandle.create({
                data: { clientId, platform, handle, profileUrl: socialUrl, notes: "auto-discovered from website" },
              }).catch(() => {});
              insights.push({ insightType: "social_discovered", title: `${platform} found on website`, description: `Social profile @${handle} discovered from website links.`, platform, confidence: 0.9 });
            }
          }
        }

        if (!meta.title) insights.push({ insightType: "seo_gap", title: "Missing page title", description: "Your website has no <title> tag. This hurts search visibility.", platform: "website", confidence: 1.0 });
        if (!meta.metaDescription) insights.push({ insightType: "seo_gap", title: "Missing meta description", description: "No meta description found. Search engines will generate one from your page content.", platform: "website", confidence: 1.0 });
        if (!meta.ogImage) insights.push({ insightType: "seo_gap", title: "No Open Graph image", description: "When shared on social media, your link will appear without an image preview.", platform: "website", confidence: 1.0 });
        if (meta.title && (meta.title.length < 30 || meta.title.length > 60)) insights.push({ insightType: "seo_gap", title: "Title length not ideal", description: `Title is ${meta.title.length} characters. Ideal range is 30–60 for search results.`, platform: "website", confidence: 0.7 });

      } else {
        websiteScore = 10;
        insights.push({ insightType: "seo_gap", title: "Website returned error", description: `Website returned HTTP ${response.status}. This may affect search indexing.`, platform: "website", confidence: 1.0 });
      }
    } catch (e) {
      websiteScore = 0;
      insights.push({ insightType: "seo_gap", title: "Website unreachable", description: "Could not connect to website. Check the URL is correct.", platform: "website", confidence: 1.0 });
    }
  } else {
    insights.push({ insightType: "social_gap", title: "No website URL", description: "Add your website URL to get a full presence analysis.", platform: "website", confidence: 1.0 });
  }

  // --- Social presence score ---
  const allHandles = await prisma.clientSocialHandle.findMany({ where: { clientId } });
  const majorPlatforms = ["instagram", "facebook", "linkedin", "twitter", "tiktok", "youtube"];
  const coveredPlatforms = new Set(allHandles.map((h) => h.platform.toLowerCase()));
  const coverage = coveredPlatforms.size / majorPlatforms.length;
  socialScore = Math.round(coverage * 100);

  for (const p of majorPlatforms) {
    if (!coveredPlatforms.has(p)) {
      insights.push({ insightType: "social_gap", title: `No ${p} presence`, description: `Consider creating a ${p} presence to reach more of your audience.`, platform: p, confidence: 0.6 });
    }
  }

  // --- Brand completeness score ---
  const brandAssetCount = await prisma.clientBrandAsset.count({ where: { clientId } });
  const hasBrandKit = client.brandKit && typeof client.brandKit === "object" && Object.keys(client.brandKit as object).length > 0;
  let brandPoints = 0;
  if (brandAssetCount >= 1) brandPoints += 30;
  if (brandAssetCount >= 3) brandPoints += 20;
  if (hasBrandKit) brandPoints += 25;
  if (client.businessDescription && client.businessDescription.length > 50) brandPoints += 25;
  brandScore = Math.min(100, brandPoints);

  if (brandAssetCount === 0) insights.push({ insightType: "brand_gap", title: "No brand assets", description: "Upload your logo, brand guidelines, or other visual assets to the Brand Vault.", platform: "brand", confidence: 1.0 });

  // --- Compute composite score ---
  const { total, breakdown } = computePresenceScore(websiteScore, socialScore, brandScore);

  let scoreLabel = "Critical";
  if (total >= 90) scoreLabel = "Excellent";
  else if (total >= 70) scoreLabel = "Strong";
  else if (total >= 50) scoreLabel = "Needs work";

  insights.unshift({ insightType: "presence_score", title: `Presence Score: ${total}/100`, description: `Overall digital presence is "${scoreLabel}". Website: ${websiteScore}, Social: ${socialScore}, Brand: ${brandScore}.`, platform: "overall", confidence: 1.0 });

  // --- Persist insights ---
  await prisma.clientInsight.deleteMany({ where: { clientId, insightType: { in: ["presence_score", "seo_gap", "social_gap", "social_discovered", "brand_gap", "brand_asset_found"] } } });
  if (insights.length > 0) {
    await prisma.clientInsight.createMany({ data: insights.map((i) => ({ clientId, ...i })) });
  }

  // --- Update client ---
  const updated = await prisma.client.update({
    where: { id: clientId },
    data: {
      presenceScore: total,
      presenceBreakdown: breakdown as Prisma.InputJsonValue,
      pulseGeneratedAt: new Date(),
      onboardingStatus: "pulse_ready",
    },
    include: { insights: { orderBy: { createdAt: "desc" }, take: 30 }, socialHandles: true, siteAnalyses: { orderBy: { crawledAt: "desc" } } },
  });

  return res.json(updated);
});

/** GET /clients/:clientId/pulse — get current pulse data */
router.get("/", async (req: any, res) => {
  const { clientId } = req.params;
  const allowed = await canAccessClient(req.user, clientId);
  if (!allowed) return res.status(404).json({ error: "Client not found" });

  const client = await prisma.client.findUnique({
    where: { id: clientId },
    select: {
      id: true, presenceScore: true, presenceBreakdown: true, pulseGeneratedAt: true, onboardingStatus: true,
      insights: { orderBy: { createdAt: "desc" }, take: 30 },
      siteAnalyses: { orderBy: { crawledAt: "desc" } },
      socialHandles: true,
      _count: { select: { brandAssets: true } },
    },
  });
  if (!client) return res.status(404).json({ error: "Client not found" });

  return res.json(client);
});

export { router as pulseRoutes };
