import { svcLog} from "@sabuji/shared";
import { Router } from "express";
import { createAiClient } from "../lib/ai-client";
import { resolveIntelligenceAi } from "../lib/platform-ai";
import {
  getCalendarEntries,
  getUpcomingCalendarEntries,
  buildCulturalCalendarForYear,
  getMarketData,
  getIndustryBenchmark,
  getDimensionIndustryBenchmarks,
  getLanguageConfig,
  getLanguagesForMarket,
  LANGUAGES,
  MARKETS,
  type MarketCode,
} from "@sabuji/regional-data";

const router = Router();

interface CachedTrend {
  data: unknown;
  cachedAt: number;
}

const trendCache = new Map<string, CachedTrend>();
const TREND_TTL_MS = 60 * 60 * 1000; // 1 hour

router.get("/market/:market", (req, res) => {
  const market = req.params.market ?? "";
  const data = getMarketData(market);
  if (!data) {
    return res.status(404).json({ error: `Unknown market: ${market}` });
  }
  return res.json(data);
});

router.get("/calendar", (req, res) => {
  const market = typeof req.query.market === "string" ? req.query.market : undefined;
  const year = typeof req.query.year === "string" ? Number(req.query.year) : undefined;
  const month = typeof req.query.month === "string" ? Number(req.query.month) : undefined;

  const entries = getCalendarEntries({
    market,
    year: Number.isFinite(year as number) ? year : undefined,
    month: Number.isFinite(month as number) ? month : undefined,
  });

  return res.json({ entries, count: entries.length });
});

router.get("/calendar/upcoming", (req, res) => {
  const market = typeof req.query.market === "string" ? req.query.market : undefined;
  const withinDays =
    typeof req.query.withinDays === "string" && Number.isFinite(Number(req.query.withinDays))
      ? Number(req.query.withinDays)
      : 90;

  const entries = getUpcomingCalendarEntries({ market, withinDays });
  return res.json({ entries, count: entries.length });
});

router.get("/benchmarks", (req, res) => {
  const market = typeof req.query.market === "string" ? req.query.market : "UAE";
  const industry = typeof req.query.industry === "string" ? req.query.industry : "general";
  const benchmark = getIndustryBenchmark(market, industry);
  return res.json({
    ...benchmark,
    source: "seed",
  });
});

router.get("/compliance/:market", (req, res) => {
  const market = (req.params.market ?? "").toUpperCase();
  if (!market) {
    return res.status(400).json({ error: "market is required" });
  }
  const data = getMarketData(market);
  if (data) {
    return res.json({
      market,
      ...data.regulatory,
    });
  }
  return res.json({
    market,
    paidPartnershipDisclosureRequired: true,
    notes: ["Review local advertising and platform policy requirements."],
  });
});

router.get("/languages", (_req, res) => {
  const codes = Object.keys(LANGUAGES);
  return res.json({ languages: codes.map((code) => LANGUAGES[code]), count: codes.length });
});

router.get("/languages/market/:market", (req, res) => {
  const languages = getLanguagesForMarket(req.params.market ?? "");
  return res.json({ market: (req.params.market ?? "").toUpperCase(), languages, count: languages.length });
});

router.get("/languages/:code", (req, res) => {
  const config = getLanguageConfig(req.params.code ?? "");
  if (!config) return res.status(404).json({ error: `Unknown language: ${req.params.code}` });
  return res.json(config);
});

/** GET /intelligence/live-trends/:market — market trend bundle (calendar, benchmarks, platform penetration); path kept for backward compatibility */
router.get("/live-trends/:market", (req, res) => {
  const market = (req.params.market ?? "").toUpperCase();
  const marketData = getMarketData(market);
  if (!marketData) {
    return res.status(404).json({ error: `Unknown market: ${market}` });
  }

  const cacheKey = `trends_${market}`;
  const cached = trendCache.get(cacheKey);
  const now = Date.now();

  if (cached) {
    const age = now - cached.cachedAt;
    return res.json({
      market,
      trends: cached.data,
      cachedAt: new Date(cached.cachedAt).toISOString(),
      stale: age > TREND_TTL_MS,
      ageMs: age,
    });
  }

  const calendarEntries = getCalendarEntries({ market });
  const benchmark = getIndustryBenchmark(market, "general");

  const trendData = {
    upcomingEvents: calendarEntries.slice(0, 10),
    platforms: marketData.platforms,
    socialMediaPenetration: marketData.socialMediaPenetration,
    avgDailySocialUsageHours: marketData.avgDailySocialUsageHours,
    benchmark,
    generatedAt: new Date().toISOString(),
  };

  trendCache.set(cacheKey, { data: trendData, cachedAt: now });

  return res.json({
    market,
    trends: trendData,
    cachedAt: new Date(now).toISOString(),
    stale: false,
    ageMs: 0,
  });
});

/** GET /intelligence/industry-report/:market/:industry — comprehensive industry report */
router.get("/industry-report/:market/:industry", (req, res) => {
  const market = (req.params.market ?? "").toUpperCase();
  const industry = (req.params.industry ?? "").toLowerCase();
  const marketData = getMarketData(market);

  if (!marketData) {
    return res.status(404).json({ error: `Unknown market: ${market}` });
  }

  const benchmark = getIndustryBenchmark(market, industry);
  const calendarEntries = getCalendarEntries({ market });

  const report = {
    market,
    industry,
    marketOverview: {
      name: marketData.name,
      currency: marketData.currency,
      primaryLanguage: marketData.primaryLanguage,
      languages: marketData.languages,
      socialMediaPenetration: marketData.socialMediaPenetration,
      internetPenetration: marketData.internetPenetration,
      mobileOnlyPercent: marketData.mobileOnlyPercent,
      avgDailySocialUsageHours: marketData.avgDailySocialUsageHours,
      notes: marketData.notes,
    },
    platformPenetration: marketData.platforms,
    benchmark,
    upcomingEvents: calendarEntries,
    regulatory: marketData.regulatory,
    generatedAt: new Date().toISOString(),
  };

  return res.json(report);
});

/** POST /intelligence/analyze — AI-powered market analysis */
router.post("/analyze", async (req: any, res) => {
  const agencyId: string | null = req.user?.agencyId ?? null;
  const ai = await resolveIntelligenceAi(agencyId, "intelligence");
  if (!ai) {
    return res.status(503).json({
      error:
        "AI not configured. Add API keys under Dashboard → API Interface (or set CLAUDE_API_KEY on the server).",
      code: "AI_NOT_CONFIGURED",
    });
  }

  const { market, industry, competitors, currentMetrics, brandContext } = req.body ?? {};
  if (!market || !industry) {
    return res.status(400).json({ error: "market and industry are required" });
  }

  const marketData = getMarketData(market);
  const benchmark = getIndustryBenchmark(market, industry);
  const calendarEntries = getCalendarEntries({ market });

  const competitorList = Array.isArray(competitors) ? competitors.slice(0, 10) : [];
  const bc =
    brandContext && typeof brandContext === "object" && !Array.isArray(brandContext)
      ? (brandContext as Record<string, unknown>)
      : null;
  if (bc) {
    const fromBrand = Array.isArray(bc.competitors) ? bc.competitors.map(String).filter(Boolean).slice(0, 10) : [];
    for (const c of fromBrand) {
      if (!competitorList.includes(c)) competitorList.push(c);
      if (competitorList.length >= 10) break;
    }
  }

  const brandBlock =
    bc && typeof bc.brandName === "string"
      ? `
Brand context (specific client):
- Brand name: ${String(bc.brandName)}
- Brand industry: ${typeof bc.industry === "string" ? bc.industry : industry}
- Target audience: ${typeof bc.audience === "string" ? bc.audience : "(not provided)"}
- Marketing goals: ${Array.isArray(bc.goals) ? bc.goals.map(String).join(", ") : "(not provided)"}
`
      : "";

  const prompt = `You are an expert social media market analyst. Analyze the following market position and provide strategic insights.

Market: ${market}${marketData ? ` (${marketData.name})` : ""}
Industry: ${industry}
${competitorList.length > 0 ? `Competitors: ${competitorList.join(", ")}` : ""}
${currentMetrics ? `Current Metrics: ${JSON.stringify(currentMetrics)}` : ""}
${brandBlock}

Market Context:
${marketData ? `- Social media penetration: ${marketData.socialMediaPenetration}%` : ""}
${marketData ? `- Primary platforms: ${Object.entries(marketData.platforms).sort((a, b) => a[1].priority - b[1].priority).slice(0, 5).map(([p, d]) => `${p} (${d.penetration}%)`).join(", ")}` : ""}
- Industry benchmark engagement rate: ${benchmark.avgEngagementRate}%
- Recommended posting frequency: ${benchmark.recommendedPostingFrequency}
- Upcoming events: ${calendarEntries.slice(0, 5).map((e) => e.name).join(", ")}

Provide a JSON response with EXACTLY this structure:
{
  "analysis": "2-3 paragraph market analysis",
  "opportunities": ["opportunity 1", "opportunity 2", ...],
  "threats": ["threat 1", "threat 2", ...],
  "recommendations": ["recommendation 1", "recommendation 2", ...]
}`;

  try {
    const client = createAiClient(ai.apiKey, ai.provider);
    const response = await client.messages.create({
      model: ai.model,
      max_tokens: 2000,
      messages: [{ role: "user", content: prompt }],
    });

    const text =
      response.content?.[0]?.type === "text" ? (response.content[0].text ?? "") : "";
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      return res.status(502).json({ error: "Failed to parse AI response" });
    }

    const result = JSON.parse(jsonMatch[0]);

    return res.json({
      market,
      industry,
      ...result,
      generatedAt: new Date().toISOString(),
    });
  } catch (err: any) {
    svcLog.error("Intelligence analyze error:", err?.message ?? err);
    return res.status(503).json({ error: "AI analysis failed" });
  }
});

// ---------------------------------------------------------------------------
// Internal cron routes (no JWT — guarded by requireInternalToken at mount)
// ---------------------------------------------------------------------------

const internalRouter = Router();

/**
 * POST /internal/cron/intelligence-refresh
 *
 * Bi-weekly (every 15 days) job that pre-computes and caches intelligence
 * bundles so dashboard reads are fast and always populated:
 *   1. Trend bundles per market (calendar + benchmark + platform data)
 *   2. Per-dimension industry benchmark refs for every known industry
 *   3. Upcoming cultural events (next 90 days) per market
 *
 * Idempotent — safe to call at any time.
 */
internalRouter.post("/cron/intelligence-refresh", (_req, res) => {
  try {
    const now = Date.now();
    const year = new Date().getUTCFullYear();
    const marketCodes = Object.keys(MARKETS) as MarketCode[];
    const industries = [
      "restaurant",
      "fashion",
      "retail",
      "ecommerce",
      "healthcare",
      "technology",
      "general",
    ];

    // 1. Rebuild trend cache for every market
    let trendsCached = 0;
    for (const market of marketCodes) {
      const marketData = getMarketData(market);
      if (!marketData) continue;

      const calendarEntries = getCalendarEntries({ market });
      const benchmark = getIndustryBenchmark(market, "general");

      const trendData = {
        upcomingEvents: calendarEntries.slice(0, 10),
        platforms: marketData.platforms,
        socialMediaPenetration: marketData.socialMediaPenetration,
        avgDailySocialUsageHours: marketData.avgDailySocialUsageHours,
        benchmark,
        generatedAt: new Date().toISOString(),
      };

      trendCache.set(`trends_${market}`, { data: trendData, cachedAt: now });
      trendsCached++;
    }

    // 2. Pre-warm cultural calendar for current + next year
    const calendarEntries = buildCulturalCalendarForYear(year);
    const calendarEntriesNext = buildCulturalCalendarForYear(year + 1);

    // 3. Pre-compute upcoming events per market (next 90 days)
    const upcomingByMarket: Record<string, number> = {};
    for (const market of marketCodes) {
      const upcoming = getUpcomingCalendarEntries({ market, withinDays: 90 });
      upcomingByMarket[market] = upcoming.length;
    }

    // 4. Pre-compute per-dimension benchmark refs for all industries
    const dimensionRefsCount: Record<string, number> = {};
    for (const industry of industries) {
      const overallMedian = getIndustryBenchmark("UAE", industry).medianPresenceScore;
      const refs = getDimensionIndustryBenchmarks(industry, overallMedian);
      dimensionRefsCount[industry] = Object.keys(refs).length;
    }

    return res.json({
      ok: true,
      refreshedAt: new Date(now).toISOString(),
      trendsCached,
      calendarEntries: calendarEntries.length,
      calendarEntriesNextYear: calendarEntriesNext.length,
      upcomingByMarket,
      dimensionRefsComputed: dimensionRefsCount,
    });
  } catch (e) {
    svcLog.error("[cron/intelligence-refresh]", e);
    return res
      .status(500)
      .json({ ok: false, error: "intelligence-refresh cron failed" });
  }
});

/** GET /internal/health — lightweight health for monitoring */
internalRouter.get("/health", (_req, res) => {
  res.json({ status: "ok", service: "intelligence-internal" });
});

export { router as intelligenceRoutes, internalRouter as intelligenceInternalRoutes };
