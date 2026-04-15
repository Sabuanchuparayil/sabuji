import { svcLog} from "@sabuji/shared";
import { Router, type Response } from "express";
import { prisma } from "../lib/db";
import { canAccessClient, isAgencyUser, canEditAsAgency } from "../lib/access";
import { runWithAiFallback, AiConfigError } from "../lib/ai";
import { aiRateLimit } from "../middleware/ai-rate-limit";
import { checkAddonEnabled, checkCreditsAndDeduct, refundCredits, recordUsage, incrementClientSpent } from "../lib/plan-limits-check";
import { resolveSetting } from "../lib/platform-settings";

const router = Router({ mergeParams: true });

async function ensureRead(req: any, res: any, next: () => void) {
  if (!isAgencyUser(req.user)) return res.status(403).json({ error: "Agency membership required" });
  const allowed = await canAccessClient(req.user, req.params.clientId);
  if (!allowed) return res.status(404).json({ error: "Client not found" });
  next();
}

async function ensureWrite(req: any, res: any, next: () => void) {
  if (!canEditAsAgency(req.user)) return res.status(403).json({ error: "Editors only" });
  const allowed = await canAccessClient(req.user, req.params.clientId);
  if (!allowed) return res.status(404).json({ error: "Client not found" });
  next();
}

async function requireSeoAddon(req: any, res: any, next: () => void) {
  const agencyId = req.user?.agencyId;
  if (!agencyId) return res.status(403).json({ error: "Agency required" });
  const enabled = await checkAddonEnabled(agencyId, "seo_tools");
  if (!enabled) return res.status(403).json({ error: "SEO Tools add-on required. Upgrade your plan or purchase the add-on.", code: "ADDON_REQUIRED" });
  next();
}

const SEO_CREDIT_COST = 5;

function logSeoCreditDenial(endpoint: string, agencyId: string | undefined, reason?: string) {
  svcLog.warn(`[seo-tools] ${endpoint} credit denial`, { agencyId, reason: reason?.slice(0, 160) });
}

const PSI_API = "https://www.googleapis.com/pagespeedonline/v5/runPagespeed";

router.post("/site-speed", ensureWrite, async (req: any, res) => {
  const { clientId } = req.params;
  const rawUrl = typeof req.body?.url === "string" ? req.body.url.trim() : "";
  if (!rawUrl) return res.status(400).json({ error: "url is required" });

  const strategy = req.body.strategy === "desktop" ? "desktop" : "mobile";
  const apiKey = (await resolveSetting("GOOGLE_PSI_API_KEY")) || "";
  const keyParam = apiKey ? `&key=${apiKey}` : "";

  try {
    const psiUrl = `${PSI_API}?url=${encodeURIComponent(rawUrl)}&strategy=${strategy}&category=performance&category=accessibility&category=best-practices&category=seo${keyParam}`;
    const psiRes = await fetch(psiUrl, { signal: AbortSignal.timeout(60000) });
    if (!psiRes.ok) {
      const errBody = await psiRes.text().catch(() => "");
      return res.status(502).json({ error: `PageSpeed API error (${psiRes.status})`, detail: errBody.slice(0, 500) });
    }
    const psiData = await psiRes.json() as any;

    const lhr = psiData.lighthouseResult;
    if (!lhr) return res.status(502).json({ error: "No Lighthouse result returned" });

    const categories = lhr.categories ?? {};
    const audits = lhr.audits ?? {};

    const cwv = {
      lcp: audits["largest-contentful-paint"]?.numericValue ?? null,
      fid: audits["max-potential-fid"]?.numericValue ?? null,
      cls: audits["cumulative-layout-shift"]?.numericValue ?? null,
      fcp: audits["first-contentful-paint"]?.numericValue ?? null,
      tbt: audits["total-blocking-time"]?.numericValue ?? null,
      si: audits["speed-index"]?.numericValue ?? null,
      tti: audits["interactive"]?.numericValue ?? null,
    };

    const scores = {
      performance: Math.round((categories.performance?.score ?? 0) * 100),
      accessibility: Math.round((categories.accessibility?.score ?? 0) * 100),
      bestPractices: Math.round((categories["best-practices"]?.score ?? 0) * 100),
      seo: Math.round((categories.seo?.score ?? 0) * 100),
    };

    const opportunities = Object.values(audits)
      .filter((a: any) => a.details?.type === "opportunity" && a.score !== null && a.score < 1)
      .map((a: any) => ({
        id: a.id,
        title: a.title,
        description: a.description,
        savings: a.details?.overallSavingsMs ?? 0,
      }))
      .sort((a: any, b: any) => b.savings - a.savings)
      .slice(0, 10);

    const diagnostics = Object.values(audits)
      .filter((a: any) => a.details?.type === "table" && a.score !== null && a.score < 1)
      .map((a: any) => ({ id: a.id, title: a.title, displayValue: a.displayValue ?? null }))
      .slice(0, 10);

    const result = { url: rawUrl, strategy, scores, cwv, opportunities, diagnostics, fetchedAt: new Date().toISOString() };

    await prisma.clientSiteAnalysis.upsert({
      where: { clientId_url: { clientId, url: rawUrl } },
      create: {
        clientId,
        url: rawUrl,
        type: "client",
        title: audits["document-title"]?.details?.items?.[0]?.title ?? null,
        metaDescription: null,
        ogImage: null,
        statusCode: 200,
        seoScore: scores.seo,
        seoNotes: { psi: result } as any,
        crawledAt: new Date(),
      },
      update: {
        seoScore: scores.seo,
        seoNotes: { psi: result } as any,
        crawledAt: new Date(),
      },
    });

    return res.json(result);
  } catch (e) {
    svcLog.error("[site-speed] PSI error:", e instanceof Error ? e.message : e);
    return res.status(500).json({ error: "Failed to run PageSpeed analysis" });
  }
});

router.post("/backlinks", ensureWrite, requireSeoAddon, async (req: any, res: Response) => {
  const apiKey = await resolveSetting("DATAFORSEO_LOGIN");
  const apiPass = await resolveSetting("DATAFORSEO_PASSWORD");
  if (!apiKey || !apiPass) return res.status(503).json({ error: "Backlink analysis not configured. DataForSEO credentials required.", code: "SEO_NOT_CONFIGURED" });

  const target = typeof req.body?.target === "string" ? req.body.target.trim() : "";
  if (!target) return res.status(400).json({ error: "target domain is required" });

  const creditCheck = await checkCreditsAndDeduct(req.user.agencyId, SEO_CREDIT_COST);
  if (!creditCheck.allowed) {
    logSeoCreditDenial("backlinks", req.user.agencyId, creditCheck.reason);
    return res.status(402).json({ error: creditCheck.reason, code: "INSUFFICIENT_CREDITS" });
  }
  const limit = Math.min(100, Math.max(10, parseInt(req.body?.limit) || 50));

  try {
    const auth = Buffer.from(`${apiKey}:${apiPass}`).toString("base64");
    const dfsRes = await fetch("https://api.dataforseo.com/v3/backlinks/backlinks/live", {
      method: "POST",
      headers: { "Authorization": `Basic ${auth}`, "Content-Type": "application/json" },
      body: JSON.stringify([{ target, limit, order_by: ["rank.desc"], filters: ["is_lost", "=", false] }]),
      signal: AbortSignal.timeout(30000),
    });
    const agencyId: string | null = req.user.agencyId ?? null;
    if (!dfsRes.ok) {
      if (agencyId) refundCredits(agencyId, SEO_CREDIT_COST).catch(() => {});
      return res.status(502).json({ error: `DataForSEO error (${dfsRes.status})` });
    }
    const dfsData = await dfsRes.json() as any;
    const task = dfsData.tasks?.[0];
    if (!task || task.status_code !== 20000) {
      if (agencyId) refundCredits(agencyId, SEO_CREDIT_COST).catch(() => {});
      return res.status(502).json({ error: task?.status_message ?? "DataForSEO request failed" });
    }

    const items = task.result?.[0]?.items ?? [];
    const summary = {
      totalBacklinks: task.result?.[0]?.total_count ?? 0,
      items: items.map((i: any) => ({
        sourceUrl: i.url_from,
        sourceDomain: i.domain_from,
        targetUrl: i.url_to,
        anchor: i.anchor,
        rank: i.rank,
        domainRank: i.domain_from_rank,
        isDofollow: !i.is_nofollow,
        firstSeen: i.first_seen,
      })),
    };
    recordUsage(req.user.agencyId, "seo_analysis");
    incrementClientSpent(req.params.clientId, SEO_CREDIT_COST);
    return res.json(summary);
  } catch (e) {
    if (req.user.agencyId) refundCredits(req.user.agencyId, SEO_CREDIT_COST).catch(() => {});
    svcLog.error("[backlinks] error:", e instanceof Error ? e.message : e);
    return res.status(500).json({ error: "Failed to fetch backlink data" });
  }
});

router.post("/keywords", ensureWrite, requireSeoAddon, async (req: any, res: Response) => {
  const apiKey = await resolveSetting("DATAFORSEO_LOGIN");
  const apiPass = await resolveSetting("DATAFORSEO_PASSWORD");
  if (!apiKey || !apiPass) return res.status(503).json({ error: "Keyword research not configured.", code: "SEO_NOT_CONFIGURED" });

  const keywords = Array.isArray(req.body?.keywords) ? req.body.keywords.filter((k: unknown) => typeof k === "string").slice(0, 10) : [];
  if (keywords.length === 0) return res.status(400).json({ error: "keywords array is required (max 10)" });

  const creditCheck = await checkCreditsAndDeduct(req.user.agencyId, SEO_CREDIT_COST);
  if (!creditCheck.allowed) {
    logSeoCreditDenial("keywords", req.user.agencyId, creditCheck.reason);
    return res.status(402).json({ error: creditCheck.reason, code: "INSUFFICIENT_CREDITS" });
  }

  const location = typeof req.body?.location === "string" ? req.body.location : "United States";
  const language = typeof req.body?.language === "string" ? req.body.language : "English";

  try {
    const auth = Buffer.from(`${apiKey}:${apiPass}`).toString("base64");
    const dfsRes = await fetch("https://api.dataforseo.com/v3/keywords_data/google_ads/search_volume/live", {
      method: "POST",
      headers: { "Authorization": `Basic ${auth}`, "Content-Type": "application/json" },
      body: JSON.stringify([{ keywords, location_name: location, language_name: language }]),
      signal: AbortSignal.timeout(30000),
    });
    const agencyId: string | null = req.user.agencyId ?? null;
    if (!dfsRes.ok) {
      if (agencyId) refundCredits(agencyId, SEO_CREDIT_COST).catch(() => {});
      return res.status(502).json({ error: `DataForSEO error (${dfsRes.status})` });
    }
    const dfsData = await dfsRes.json() as any;
    const task = dfsData.tasks?.[0];
    if (!task || task.status_code !== 20000) {
      if (agencyId) refundCredits(agencyId, SEO_CREDIT_COST).catch(() => {});
      return res.status(502).json({ error: task?.status_message ?? "Request failed" });
    }

    const items = task.result ?? [];
    const results = items.map((i: any) => ({
      keyword: i.keyword,
      searchVolume: i.search_volume,
      competition: i.competition,
      competitionIndex: i.competition_index,
      cpcLow: i.low_top_of_page_bid,
      cpcHigh: i.high_top_of_page_bid,
      monthlySearches: i.monthly_searches,
    }));
    recordUsage(req.user.agencyId, "seo_analysis");
    incrementClientSpent(req.params.clientId, SEO_CREDIT_COST);
    return res.json({ keywords: results });
  } catch (e) {
    if (req.user.agencyId) refundCredits(req.user.agencyId, SEO_CREDIT_COST).catch(() => {});
    svcLog.error("[keywords] error:", e instanceof Error ? e.message : e);
    return res.status(500).json({ error: "Failed to fetch keyword data" });
  }
});

router.post("/keyword-gap", ensureWrite, requireSeoAddon, aiRateLimit("strategy"), async (req: any, res: Response) => {
  const { clientId } = req.params;
  const client = await prisma.client.findUnique({
    where: { id: clientId },
    select: { businessName: true, websiteUrl: true, competitorWebsites: true, industry: true, targetAudience: true },
  });
  if (!client) return res.status(404).json({ error: "Client not found" });
  if (!client.websiteUrl) return res.status(400).json({ error: "Client website URL not set" });
  if (client.competitorWebsites.length === 0) return res.status(400).json({ error: "No competitor websites configured" });

  const analyses = await prisma.clientSiteAnalysis.findMany({
    where: { clientId },
    select: { url: true, title: true, metaDescription: true, seoNotes: true, type: true },
    take: 100,
  });

  const prompt = `You are an SEO keyword gap analyst.

BRAND: ${client.businessName}
WEBSITE: ${client.websiteUrl}
INDUSTRY: ${client.industry}
AUDIENCE: ${client.targetAudience}
COMPETITORS: ${client.competitorWebsites.join(", ")}

SITE ANALYSIS DATA:
${JSON.stringify(analyses.slice(0, 10).map((a) => ({ url: a.url, title: a.title, meta: a.metaDescription, type: a.type })), null, 2)}

Identify keyword gaps: keywords competitors likely rank for that this brand is missing.

Return ONLY valid JSON:
{
  "gaps": [
    { "keyword": "...", "estimatedVolume": "high|medium|low", "difficulty": "high|medium|low", "opportunity": "Description", "competitors": ["competitor1.com"] }
  ],
  "quickWins": [
    { "keyword": "...", "action": "What to do", "page": "Which page to optimize" }
  ],
  "longTermTargets": [
    { "keyword": "...", "strategy": "How to approach this" }
  ]
}`;

  try {
    const result = await runWithAiFallback(req.user.agencyId, "strategy", async (ctx) => {
      const response = await ctx.client.messages.create({ model: ctx.model, max_tokens: 3000, messages: [{ role: "user", content: prompt }] });
      const text = response.content.filter((b: any) => b.type === "text").map((b: any) => b.text).join("");
      const jsonMatch = text.match(/\{[\s\S]*\}/);
      if (!jsonMatch) throw new Error("No JSON");
      return JSON.parse(jsonMatch[0]);
    });
    return res.json(result);
  } catch (e) {
    if (e instanceof AiConfigError) return res.status(503).json({ error: "AI not configured", code: "AI_NOT_CONFIGURED" });
    return res.status(500).json({ error: "Failed to analyze keyword gaps" });
  }
});

router.post("/seo-benchmark", ensureRead, requireSeoAddon, aiRateLimit("strategy"), async (req: any, res: Response) => {
  const { clientId } = req.params;
  const client = await prisma.client.findUnique({
    where: { id: clientId },
    select: { businessName: true, websiteUrl: true, competitorWebsites: true, industry: true },
  });
  if (!client) return res.status(404).json({ error: "Client not found" });

  const analyses = await prisma.clientSiteAnalysis.findMany({
    where: { clientId },
    select: { url: true, title: true, metaDescription: true, seoScore: true, seoNotes: true, type: true },
    take: 200,
  });

  const clientAnalyses = analyses.filter((a) => a.type === "client");
  const competitorAnalyses = analyses.filter((a) => a.type === "competitor");

  const prompt = `You are a competitive SEO analyst.

BRAND: ${client.businessName} (${client.websiteUrl ?? "no URL"})
INDUSTRY: ${client.industry}
COMPETITORS: ${client.competitorWebsites.join(", ")}

CLIENT SEO DATA:
${JSON.stringify(clientAnalyses.slice(0, 5).map((a) => ({ url: a.url, score: a.seoScore, notes: a.seoNotes })), null, 2)}

COMPETITOR SEO DATA:
${JSON.stringify(competitorAnalyses.slice(0, 10).map((a) => ({ url: a.url, score: a.seoScore, notes: a.seoNotes })), null, 2)}

Compare the brand's SEO against competitors and provide actionable benchmarks.

Return ONLY valid JSON:
{
  "overallRanking": 1,
  "totalCompared": 3,
  "comparison": [
    { "domain": "...", "seoScore": 72, "strengths": ["..."], "weaknesses": ["..."] }
  ],
  "clientAdvantages": ["..."],
  "clientDisadvantages": ["..."],
  "actionPlan": [
    { "priority": 1, "action": "...", "expectedImpact": "high|medium|low", "effort": "high|medium|low" }
  ]
}`;

  try {
    const result = await runWithAiFallback(req.user.agencyId, "strategy", async (ctx) => {
      const response = await ctx.client.messages.create({ model: ctx.model, max_tokens: 3000, messages: [{ role: "user", content: prompt }] });
      const text = response.content.filter((b: any) => b.type === "text").map((b: any) => b.text).join("");
      const jsonMatch = text.match(/\{[\s\S]*\}/);
      if (!jsonMatch) throw new Error("No JSON");
      return JSON.parse(jsonMatch[0]);
    });
    return res.json(result);
  } catch (e) {
    if (e instanceof AiConfigError) return res.status(503).json({ error: "AI not configured", code: "AI_NOT_CONFIGURED" });
    return res.status(500).json({ error: "Failed to generate SEO benchmark" });
  }
});

router.post("/seo-roadmap", ensureWrite, requireSeoAddon, aiRateLimit("strategy"), async (req: any, res: Response) => {
  const { clientId } = req.params;
  const client = await prisma.client.findUnique({
    where: { id: clientId },
    select: {
      businessName: true, businessDescription: true, websiteUrl: true,
      competitorWebsites: true, industry: true, targetAudience: true,
      marketingGoals: true, budget: true,
    },
  });
  if (!client) return res.status(404).json({ error: "Client not found" });

  const analyses = await prisma.clientSiteAnalysis.findMany({
    where: { clientId, type: "client" },
    select: { url: true, seoScore: true, seoNotes: true },
    take: 10,
  });

  const timeframe = typeof req.body?.timeframe === "string" ? req.body.timeframe : "6_months";

  const prompt = `You are an SEO strategist building a comprehensive roadmap.

BRAND: ${client.businessName}
WEBSITE: ${client.websiteUrl ?? "not set"}
INDUSTRY: ${client.industry}
DESCRIPTION: ${client.businessDescription}
AUDIENCE: ${client.targetAudience}
GOALS: ${client.marketingGoals.join(", ")}
COMPETITORS: ${client.competitorWebsites.join(", ")}
TIMEFRAME: ${timeframe.replace(/_/g, " ")}

CURRENT SEO DATA:
${JSON.stringify(analyses.map((a) => ({ url: a.url, score: a.seoScore, notes: a.seoNotes })), null, 2)}

Build a phased SEO roadmap with milestones, tasks, and expected outcomes.

Return ONLY valid JSON:
{
  "roadmap": {
    "summary": "Overall SEO strategy summary",
    "phases": [
      {
        "name": "Phase 1: Foundation",
        "duration": "Month 1-2",
        "tasks": [
          { "task": "...", "priority": "critical|high|medium|low", "effort": "hours estimate", "impact": "description" }
        ],
        "milestone": "What success looks like",
        "expectedOutcome": "Score improvement or traffic change"
      }
    ],
    "keyMetrics": [
      { "metric": "Organic Traffic", "current": "baseline", "target3m": "3-month target", "target6m": "6-month target" }
    ],
    "quickWins": ["..."],
    "toolsNeeded": ["..."]
  }
}`;

  try {
    const result = await runWithAiFallback(req.user.agencyId, "strategy", async (ctx) => {
      const response = await ctx.client.messages.create({ model: ctx.model, max_tokens: 4000, messages: [{ role: "user", content: prompt }] });
      const text = response.content.filter((b: any) => b.type === "text").map((b: any) => b.text).join("");
      const jsonMatch = text.match(/\{[\s\S]*\}/);
      if (!jsonMatch) throw new Error("No JSON");
      return JSON.parse(jsonMatch[0]);
    });
    return res.json(result);
  } catch (e) {
    if (e instanceof AiConfigError) return res.status(503).json({ error: "AI not configured", code: "AI_NOT_CONFIGURED" });
    return res.status(500).json({ error: "Failed to generate SEO roadmap" });
  }
});

export { router as seoToolsRoutes };
