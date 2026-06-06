import { svcLog, extendRequestTimeout } from "@sabuji/shared";
import { Router } from "express";
import { prisma } from "../lib/db";
import { canAccessClient, isAgencyUser, canEditAsAgency } from "../lib/access";
import { internalFetch } from "../lib/internal-fetch";
import { getServiceUrl } from "../lib/env";
import { createNotifications } from "../lib/notify-in-app";
import { scanCompetitorWebsite, type CompetitorChange, coercePageSnapshot } from "../lib/competitor-scanner";
import { validateExternalUrl } from "../lib/url-validator";
import { runWithAiFallback, AiConfigError } from "../lib/ai";
import { aiRateLimit } from "../middleware/ai-rate-limit";
import { getClientMarket } from "../lib/pulse-engine";
import { resolveSetting } from "../lib/platform-settings";

const router = Router({ mergeParams: true });

function getSocialServiceUrl(): string {
  return getServiceUrl("SOCIAL_SERVICE_URL", "http://localhost:4004");
}

async function ensureAgencyRead(req: any, res: any, next: () => void) {
  if (!isAgencyUser(req.user)) return res.status(403).json({ error: "Competitor monitoring is agency-only" });
  const allowed = await canAccessClient(req.user, req.params.clientId);
  if (!allowed) return res.status(404).json({ error: "Client not found" });
  next();
}

async function ensureAgencyWrite(req: any, res: any, next: () => void) {
  if (!canEditAsAgency(req.user)) return res.status(403).json({ error: "Restricted to agency editors" });
  const allowed = await canAccessClient(req.user, req.params.clientId);
  if (!allowed) return res.status(404).json({ error: "Client not found" });
  next();
}

/** GET /clients/:clientId/competitors — list tracked competitors with last-scan info */
router.get("/", ensureAgencyRead, async (req: any, res) => {
  const { clientId } = req.params;
  const client = await prisma.client.findUnique({
    where: { id: clientId },
    select: { competitorWebsites: true },
  });
  if (!client) return res.status(404).json({ error: "Client not found" });

  const competitors = await Promise.all(
    client.competitorWebsites.map(async (url) => {
      const lastAnalysis = await prisma.clientSiteAnalysis.findFirst({
        where: { clientId, url, type: "competitor" },
        orderBy: { crawledAt: "desc" },
        select: { id: true, crawledAt: true, seoScore: true },
      });
      const alertCount = await prisma.competitorAlert.count({
        where: { clientId, competitorUrl: url, readAt: null },
      });
      return { url, lastCrawledAt: lastAnalysis?.crawledAt ?? null, seoScore: lastAnalysis?.seoScore ?? null, unreadAlerts: alertCount };
    })
  );

  return res.json({ competitors, total: competitors.length });
});

/** POST /clients/:clientId/competitors — add a competitor to track */
router.post("/", ensureAgencyWrite, async (req: any, res) => {
  const { clientId } = req.params;
  const { url } = req.body ?? {};
  if (!url || typeof url !== "string") return res.status(400).json({ error: "url is required" });

  const normalized = url.trim().toLowerCase().replace(/\/+$/, "");
  if (!/^https?:\/\/.+/i.test(normalized)) return res.status(400).json({ error: "url must start with http:// or https://" });

  const urlValidation = validateExternalUrl(normalized);
  if (!urlValidation.valid) return res.status(400).json({ error: urlValidation.error });

  const client = await prisma.client.findUnique({ where: { id: clientId }, select: { competitorWebsites: true } });
  if (!client) return res.status(404).json({ error: "Client not found" });

  if (client.competitorWebsites.length >= 10) {
    return res.status(400).json({ error: "Maximum 10 competitors allowed" });
  }

  if (client.competitorWebsites.some((w) => w.toLowerCase() === normalized)) {
    return res.status(409).json({ error: "Competitor already tracked" });
  }

  await prisma.client.update({
    where: { id: clientId },
    data: { competitorWebsites: { push: normalized } },
  });

  return res.status(201).json({ added: normalized, total: client.competitorWebsites.length + 1 });
});

/** DELETE /clients/:clientId/competitors/:encodedUrl — remove a tracked competitor */
router.delete("/:encodedUrl", ensureAgencyWrite, async (req: any, res) => {
  const { clientId, encodedUrl } = req.params;
  const targetUrl = decodeURIComponent(encodedUrl).toLowerCase().replace(/\/+$/, "");

  const client = await prisma.client.findUnique({ where: { id: clientId }, select: { competitorWebsites: true } });
  if (!client) return res.status(404).json({ error: "Client not found" });

  const filtered = client.competitorWebsites.filter((w) => w.toLowerCase() !== targetUrl);
  if (filtered.length === client.competitorWebsites.length) {
    return res.status(404).json({ error: "Competitor not found" });
  }

  await prisma.client.update({ where: { id: clientId }, data: { competitorWebsites: filtered } });
  return res.json({ removed: targetUrl, remaining: filtered.length });
});

/** GET /clients/:clientId/competitors/alerts — list alerts */
router.get("/alerts", ensureAgencyRead, async (req: any, res) => {
  const { clientId } = req.params;
  const { type, unread, limit: limitQ, offset: offsetQ } = req.query;

  const where: Record<string, unknown> = { clientId };
  if (typeof type === "string") where.alertType = type;
  if (unread === "true") where.readAt = null;

  const limit = Math.min(Math.max(Number(limitQ) || 50, 1), 100);
  const offset = Math.max(Number(offsetQ) || 0, 0);

  const [alerts, total, unreadCount] = await Promise.all([
    prisma.competitorAlert.findMany({
      where: where as any,
      orderBy: { createdAt: "desc" },
      take: limit,
      skip: offset,
    }),
    prisma.competitorAlert.count({ where: where as any }),
    prisma.competitorAlert.count({ where: { clientId, readAt: null } }),
  ]);

  return res.json({ alerts, total, unreadCount });
});

/** PATCH /clients/:clientId/competitors/alerts/:alertId/read — mark alert as read */
router.patch("/alerts/:alertId/read", ensureAgencyRead, async (req: any, res) => {
  const { clientId, alertId } = req.params;

  const alert = await prisma.competitorAlert.findUnique({ where: { id: alertId } });
  if (!alert || alert.clientId !== clientId) return res.status(404).json({ error: "Alert not found" });

  if (alert.readAt) return res.json(alert);

  const updated = await prisma.competitorAlert.update({
    where: { id: alertId },
    data: { readAt: new Date() },
  });
  return res.json(updated);
});

/** PATCH /clients/:clientId/competitors/alerts/read-all — mark all alerts as read */
router.patch("/alerts/read-all", ensureAgencyRead, async (req: any, res) => {
  const { clientId } = req.params;
  const { count } = await prisma.competitorAlert.updateMany({
    where: { clientId, readAt: null },
    data: { readAt: new Date() },
  });
  return res.json({ markedRead: count });
});

/** GET /clients/:clientId/competitors/history — get historical snapshots for trend charts */
router.get("/history", ensureAgencyRead, async (req: any, res) => {
  const { clientId } = req.params;
  const { url, days } = req.query;

  const daysBack = Math.min(Math.max(Number(days) || 90, 7), 365);
  const since = new Date();
  since.setDate(since.getDate() - daysBack);

  const where: Record<string, unknown> = {
    clientId,
    scannedAt: { gte: since },
  };
  if (typeof url === "string" && url.trim()) {
    where.competitorUrl = url.trim().toLowerCase();
  }

  const snapshots = await prisma.competitorSnapshot.findMany({
    where: where as any,
    orderBy: { scannedAt: "asc" },
    select: {
      id: true,
      competitorUrl: true,
      host: true,
      seoScore: true,
      totalFollowers: true,
      estimatedContentCount: true,
      responseTimeMs: true,
      pageSizeKb: true,
      conversionSignalCount: true,
      techStackCount: true,
      scannedAt: true,
    },
  });

  // Group by competitor URL for easier charting
  const byCompetitor: Record<string, typeof snapshots> = {};
  for (const s of snapshots) {
    const key = s.competitorUrl;
    if (!byCompetitor[key]) byCompetitor[key] = [];
    byCompetitor[key].push(s);
  }

  return res.json({ snapshots, byCompetitor, totalSnapshots: snapshots.length });
});

/** GET /clients/:clientId/competitors/trends — aggregated trend data for quick visualization */
router.get("/trends", ensureAgencyRead, async (req: any, res) => {
  const { clientId } = req.params;

  // Get last 6 snapshots per competitor
  const recentSnapshots = await prisma.competitorSnapshot.findMany({
    where: { clientId },
    orderBy: { scannedAt: "desc" },
    take: 100,
    select: {
      host: true,
      seoScore: true,
      totalFollowers: true,
      scannedAt: true,
    },
  });

  // Calculate trends
  const byHost: Record<string, Array<{ seoScore: number | null; totalFollowers: number | null; scannedAt: Date }>> = {};
  for (const s of recentSnapshots) {
    if (!byHost[s.host]) byHost[s.host] = [];
    if (byHost[s.host].length < 6) {
      byHost[s.host].push({ seoScore: s.seoScore, totalFollowers: s.totalFollowers, scannedAt: s.scannedAt });
    }
  }

  const trends: Array<{
    host: string;
    latestSeo: number | null;
    seoChange: number | null;
    latestFollowers: number | null;
    followerChange: number | null;
    dataPoints: number;
  }> = [];

  for (const [host, data] of Object.entries(byHost)) {
    if (data.length === 0) continue;
    const sorted = data.sort((a, b) => b.scannedAt.getTime() - a.scannedAt.getTime());
    const latest = sorted[0];
    const oldest = sorted[sorted.length - 1];

    let seoChange: number | null = null;
    if (latest.seoScore != null && oldest.seoScore != null && sorted.length > 1) {
      seoChange = latest.seoScore - oldest.seoScore;
    }

    let followerChange: number | null = null;
    if (latest.totalFollowers != null && oldest.totalFollowers != null && sorted.length > 1) {
      followerChange = latest.totalFollowers - oldest.totalFollowers;
    }

    trends.push({
      host,
      latestSeo: latest.seoScore,
      seoChange,
      latestFollowers: latest.totalFollowers,
      followerChange,
      dataPoints: sorted.length,
    });
  }

  return res.json({ trends });
});

/** POST /clients/:clientId/competitors/swot — AI-powered SWOT analysis for a competitor */
router.post("/swot", ensureAgencyRead, aiRateLimit("strategy"), async (req: any, res) => {
  extendRequestTimeout(req, 180_000);
  const { clientId } = req.params;
  const { competitorUrl } = req.body ?? {};

  if (!competitorUrl || typeof competitorUrl !== "string") {
    return res.status(400).json({ error: "competitorUrl is required" });
  }

  const client = await prisma.client.findUnique({
    where: { id: clientId },
    select: {
      businessName: true,
      industry: true,
      businessDescription: true,
      targetAudience: true,
      competitorWebsites: true,
    },
  });
  if (!client) return res.status(404).json({ error: "Client not found" });

  const analysis = await prisma.clientSiteAnalysis.findFirst({
    where: { clientId, url: { contains: competitorUrl.replace(/^https?:\/\//, "").replace(/\/$/, "") }, type: "competitor" },
    orderBy: { crawledAt: "desc" },
  });

  const snapshot = await prisma.competitorSnapshot.findFirst({
    where: { clientId, competitorUrl: { contains: competitorUrl.replace(/^https?:\/\//, "").replace(/\/$/, "") } },
    orderBy: { scannedAt: "desc" },
  });

  const competitorData = {
    url: competitorUrl,
    host: snapshot?.host ?? competitorUrl.replace(/^https?:\/\//, "").split("/")[0],
    seoScore: analysis?.seoScore ?? snapshot?.seoScore ?? null,
    title: analysis?.title ?? null,
    totalFollowers: snapshot?.totalFollowers ?? null,
    estimatedContentCount: snapshot?.estimatedContentCount ?? null,
    techStackCount: snapshot?.techStackCount ?? null,
    conversionSignalCount: snapshot?.conversionSignalCount ?? null,
    responseTimeMs: snapshot?.responseTimeMs ?? null,
    snapshotData: snapshot?.snapshotData as Record<string, unknown> | null,
  };

  const prompt = `Analyze this competitor and generate a SWOT analysis comparing them to our brand.

OUR BRAND:
- Name: ${client.businessName}
- Industry: ${client.industry}
- Description: ${client.businessDescription}
- Target Audience: ${client.targetAudience}

COMPETITOR DATA:
- URL: ${competitorData.url}
- SEO Score: ${competitorData.seoScore ?? "Unknown"}/100
- Page Title: ${competitorData.title ?? "Unknown"}
- Total Social Followers: ${competitorData.totalFollowers ?? "Unknown"}
- Estimated Content Articles: ${competitorData.estimatedContentCount ?? "Unknown"}
- Tech Stack Items: ${competitorData.techStackCount ?? "Unknown"}
- Conversion Signals: ${competitorData.conversionSignalCount ?? "Unknown"}
- Page Response Time: ${competitorData.responseTimeMs ? `${competitorData.responseTimeMs}ms` : "Unknown"}
${competitorData.snapshotData ? `- Tech Stack: ${JSON.stringify((competitorData.snapshotData as any).techStack ?? [])}` : ""}
${competitorData.snapshotData ? `- Conversion Signals: ${JSON.stringify((competitorData.snapshotData as any).conversionSignals ?? [])}` : ""}

Generate a comprehensive SWOT analysis focusing on how this competitor compares to our brand. Be specific and actionable.

Return ONLY valid JSON with this structure:
{
  "strengths": ["Specific strength 1", "Specific strength 2", "Specific strength 3"],
  "weaknesses": ["Specific weakness 1", "Specific weakness 2"],
  "opportunities": ["Opportunity 1 for our brand", "Opportunity 2"],
  "threats": ["Threat 1 they pose", "Threat 2"],
  "summary": "One paragraph executive summary of competitive positioning",
  "recommendations": ["Actionable recommendation 1", "Actionable recommendation 2", "Actionable recommendation 3"]
}`;

  try {
    const swot = await runWithAiFallback(null, "strategy", async ({ client: aiClient, model }) => {
      const response = await aiClient.messages.create({
        model,
        max_tokens: 1500,
        messages: [{ role: "user", content: prompt }],
      });
      const text = response.content?.[0]?.type === "text" ? (response.content[0] as { text: string }).text : "";
      let jsonStr = text.trim();
      if (jsonStr.startsWith("```")) {
        jsonStr = jsonStr.replace(/^```(?:json)?\s*/i, "").replace(/\s*```\s*$/i, "").trim();
      }
      const jsonMatch = jsonStr.match(/\{[\s\S]*\}/);
      if (!jsonMatch) throw new Error("No JSON in AI response");
      return JSON.parse(jsonMatch[0]) as {
        strengths: string[];
        weaknesses: string[];
        opportunities: string[];
        threats: string[];
        summary: string;
        recommendations: string[];
      };
    });

    return res.json({
      competitorUrl,
      host: competitorData.host,
      swot,
      generatedAt: new Date().toISOString(),
    });
  } catch (e) {
    if (e instanceof AiConfigError) {
      return res.status(503).json({ error: "AI not configured. Set CLAUDE_API_KEY or configure AI in API Settings." });
    }
    svcLog.error("[competitors/swot]", e);
    return res.status(500).json({ error: "SWOT analysis generation failed" });
  }
});

/** POST /clients/:clientId/competitors/scan — trigger on-demand rescan */
router.post("/scan", ensureAgencyWrite, async (req: any, res) => {
  extendRequestTimeout(req, 300_000);
  const { clientId } = req.params;
  const { url } = req.body ?? {};

  const client = await prisma.client.findUnique({
    where: { id: clientId },
    select: { competitorWebsites: true, agencyId: true, industry: true, businessName: true, presenceScore: true },
  });
  if (!client) return res.status(404).json({ error: "Client not found" });

  if (url) {
    const validation = validateExternalUrl(url);
    if (!validation.valid) return res.status(400).json({ error: validation.error });
  }

  const targets = url ? [url] : client.competitorWebsites;
  if (targets.length === 0) return res.status(400).json({ error: "No competitors to scan" });

  // Respond immediately — run scans in the background
  res.json({ triggered: true, targets: targets.length });

  // Background: scan each competitor website and create alerts
  (async () => {
    const allAlerts: Array<{ competitorUrl: string; alertType: string; severity: string; title: string; description: string; data?: Record<string, unknown> }> = [];

    for (const targetUrl of targets) {
      try {
        const previousAnalysis = await prisma.clientSiteAnalysis.findFirst({
          where: { clientId, url: targetUrl, type: "competitor" },
          orderBy: { crawledAt: "desc" },
          select: { seoNotes: true },
        });

        const previousSnapshot = coercePageSnapshot(previousAnalysis?.seoNotes);
        const result = await scanCompetitorWebsite(targetUrl, previousSnapshot);

        const hasContent =
          result.fetchOk && (
            !!result.snapshot.title ||
            !!result.snapshot.metaDescription ||
            result.snapshot.headings.length > 0 ||
            !!result.snapshot.ogImage ||
            result.snapshot.techIndicators.length > 0
          );

        if (hasContent) {
          await prisma.clientSiteAnalysis.upsert({
            where: { clientId_url: { clientId, url: targetUrl } },
            create: {
              clientId,
              url: targetUrl,
              type: "competitor",
              title: result.snapshot.title,
              metaDescription: result.snapshot.metaDescription,
              ogImage: result.snapshot.ogImage,
              seoNotes: result.snapshot as any,
              crawledAt: new Date(),
            },
            update: {
              title: result.snapshot.title,
              metaDescription: result.snapshot.metaDescription,
              ogImage: result.snapshot.ogImage,
              seoNotes: result.snapshot as any,
              crawledAt: new Date(),
            },
          });
        }

        for (const change of result.changes) {
          allAlerts.push({
            competitorUrl: targetUrl,
            alertType: changeTypeToAlertType(change.type),
            severity: change.severity,
            title: change.title,
            description: change.description,
            data: change.data,
          });
        }
      } catch (err) {
        svcLog.error(`[competitor-scan] Failed to scan ${targetUrl}:`, (err as Error).message);
      }
    }

    if (allAlerts.length > 0) {
      await prisma.competitorAlert.createMany({
        data: allAlerts.map((a) => ({ clientId, ...a, data: a.data as any })),
      });
    }

    // Also trigger trend analysis via social-service for AI-enriched insights
    try {
      const socialUrl = getSocialServiceUrl();
      await internalFetch(`${socialUrl}/internal/trigger-competitor-scan`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ clientId, agencyId: client.agencyId, competitors: targets }),
      });
    } catch {
      // Non-fatal — scan will be picked up by next scheduled trend run
    }

    if (client.agencyId) {
      const { notifyCompetitorPulseCompleteEmails } = await import("../lib/send-action-email");
      await notifyCompetitorPulseCompleteEmails({
        clientId,
        agencyId: client.agencyId,
        businessName: client.businessName ?? "Brand",
        score: String(client.presenceScore ?? "—"),
        competitorCount: String(targets.length),
      }).catch(() => {});
    }
  })().catch((err) => {
    svcLog.error(`[competitor-scan] Background scan failed for client ${clientId}:`, err);
  });
});

function normalizeCompetitorUrl(u: string): string {
  return u.trim().toLowerCase().replace(/\/+$/, "");
}

async function verifySuggestionWithSerper(
  name: string,
  industry: string,
  location: string,
  websiteUrl: string
): Promise<boolean> {
  const serperKey = await resolveSetting("SERPER_API_KEY");
  if (!serperKey?.trim()) return false;
  let domain: string;
  try {
    domain = new URL(websiteUrl).hostname.replace(/^www\./i, "");
  } catch {
    return false;
  }
  const q = `"${name}" ${industry} ${location}`.slice(0, 200);
  try {
    const res = await fetch("https://google.serper.dev/search", {
      method: "POST",
      headers: {
        "X-API-KEY": serperKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ q, num: 8 }),
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return false;
    const data = (await res.json()) as { organic?: Array<{ link?: string }> };
    const items = data.organic ?? [];
    return items.some((it) => {
      const link = it.link ?? "";
      try {
        return new URL(link).hostname.replace(/^www\./i, "") === domain;
      } catch {
        return false;
      }
    });
  } catch {
    return false;
  }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
/** POST /clients/:clientId/competitors/suggest — AI geography-aware competitor suggestions */
router.post("/suggest", ensureAgencyWrite, aiRateLimit("competitor_suggest"), async (req: any, res) => {
  extendRequestTimeout(req, 180_000);
  const { clientId } = req.params;
  const client = await prisma.client.findUnique({
    where: { id: clientId },
    select: {
      agencyId: true,
      businessName: true,
      industry: true,
      businessLocation: true,
      targetGeographies: true,
      targetAudience: true,
      businessDescription: true,
      competitorWebsites: true,
    },
  });
  if (!client) return res.status(404).json({ error: "Client not found" });

  const market = getClientMarket({
    businessLocation: client.businessLocation,
    targetGeographies: client.targetGeographies,
  });
  const location = client.businessLocation?.trim() || market;
  const targetGeos = (client.targetGeographies ?? []).join(", ") || market;

  const existing = new Set((client.competitorWebsites ?? []).map(normalizeCompetitorUrl));

  const prompt = `You are a competitive intelligence analyst specializing in ${market} markets.

BRAND: ${client.businessName}
INDUSTRY: ${client.industry}
LOCATION: ${location}
TARGET MARKETS: ${targetGeos}
TARGET AUDIENCE: ${client.targetAudience ?? "—"}
DESCRIPTION: ${client.businessDescription?.slice(0, 1200) ?? "—"}

Identify 5–8 real, active competitors that operate in the SAME geographic market(s) as this brand.
Prioritize: (1) direct competitors in the same city/region, (2) same target audience in the same market, (3) regional players in the same industry across ${targetGeos}.
Do NOT suggest global brands unless they have a strong local presence in ${location}.
For each competitor return:
- name: exact business name
- websiteUrl: canonical https website URL (must look like a real business site)
- reasoning: one sentence why they compete
- market: which target market they primarily operate in (e.g. UAE, KSA)

Return ONLY valid JSON: { "competitors": [ { "name": string, "websiteUrl": string, "reasoning": string, "market": string } ] }`;

  try {
    const aiResponse = await runWithAiFallback(client.agencyId, "discovery", async ({ client: aiClient, model }) =>
      aiClient.messages.create({
        model,
        max_tokens: 2048,
        system: "You return ONLY valid JSON. No markdown fences or commentary.",
        messages: [{ role: "user", content: prompt }],
      })
    );
    const text =
      aiResponse.content?.[0]?.type === "text" ? (aiResponse.content[0] as { text: string }).text : "";
    
    let jsonStr = text.trim();
    if (jsonStr.startsWith("```")) {
      jsonStr = jsonStr.replace(/^```(?:json)?\s*/i, "").replace(/\s*```\s*$/i, "").trim();
    }
    const jsonMatch = jsonStr.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      svcLog.warn("[competitors/suggest] AI returned no JSON object in response");
      return res.json({ suggestions: [], error: "AI returned no valid competitor data. Try again." });
    }

    let parsed: { competitors?: Array<{ name?: string; websiteUrl?: string; reasoning?: string; market?: string }> };
    try {
      parsed = JSON.parse(jsonMatch[0]) as typeof parsed;
    } catch (parseErr) {
      svcLog.warn("[competitors/suggest] JSON parse failed:", parseErr instanceof Error ? parseErr.message : parseErr);
      return res.json({ suggestions: [], error: "AI returned invalid data format. Try again or switch model in API Interface." });
    }
    const rawList = Array.isArray(parsed.competitors) ? parsed.competitors : [];

    type SuggestionOut = { name: string; websiteUrl: string; reasoning: string; market: string; verified: boolean };
    const out: SuggestionOut[] = [];

    for (const row of rawList) {
      const name = typeof row.name === "string" ? row.name.trim() : "";
      let websiteUrl = typeof row.websiteUrl === "string" ? row.websiteUrl.trim() : "";
      if (!name || !websiteUrl) continue;
      if (!/^https?:\/\//i.test(websiteUrl)) websiteUrl = `https://${websiteUrl}`;
      const v = validateExternalUrl(websiteUrl);
      if (!v.valid) continue;
      const norm = normalizeCompetitorUrl(websiteUrl);
      if (existing.has(norm)) continue;

      const reasoning = typeof row.reasoning === "string" ? row.reasoning.trim() : "";
      const mkt = typeof row.market === "string" ? row.market.trim() : market;

      const serperKey = await resolveSetting("SERPER_API_KEY");
      let verified = false;
      if (serperKey?.trim()) {
        verified = await verifySuggestionWithSerper(name, client.industry, location, websiteUrl);
      }

      out.push({ name, websiteUrl: norm, reasoning, market: mkt, verified });
      if (out.length >= 8) break;
    }

    return res.json({ suggestions: out });
  } catch (e) {
    if (e instanceof AiConfigError) {
      return res.status(503).json({ suggestions: [], error: "AI not configured. Set CLAUDE_API_KEY or configure AI providers in API Settings.", code: "AI_NOT_CONFIGURED" });
    }
    const errMsg = e instanceof Error ? e.message : String(e);
    const errStatus = (e as any)?.status;
    svcLog.error("[competitors/suggest]", e);
    
    if (errMsg.includes("rate") || errMsg.includes("429") || errStatus === 429) {
      return res.status(503).json({ suggestions: [], error: "AI rate limit reached. Please try again in a moment.", code: "RATE_LIMIT" });
    }
    if (errStatus === 401 || errMsg.includes("authentication") || (errMsg.includes("invalid") && errMsg.includes("key"))) {
      return res.status(503).json({ suggestions: [], error: "AI API key is invalid or expired. Check your API configuration in API Settings.", code: "INVALID_KEY" });
    }
    if (errMsg.includes("quota") || errMsg.includes("billing") || errMsg.includes("credit balance") || errStatus === 402) {
      return res.status(503).json({ suggestions: [], error: "AI provider quota/billing issue. Check your AI provider account.", code: "AI_QUOTA" });
    }
    if (errMsg.includes("timeout") || errMsg.includes("ETIMEDOUT") || errMsg.includes("ECONNREFUSED") || errMsg.includes("aborted")) {
      return res.status(503).json({ suggestions: [], error: "AI service temporarily unavailable. Please try again.", code: "AI_UNAVAILABLE" });
    }
    return res.status(503).json({
      error: "Competitor suggestion failed. Please try again.",
      hint: errMsg ? errMsg.slice(0, 200) : undefined,
      suggestions: [],
      code: "SUGGEST_FAILED",
    });
  }
});

function changeTypeToAlertType(type: CompetitorChange["type"]): string {
  switch (type) {
    case "new_content": return "new_content";
    case "seo_change": return "rank_change";
    case "social_growth": return "social_spike";
    case "tech_change": return "strategy_shift";
    case "price_change": return "strategy_shift";
    default: return "strategy_shift";
  }
}

/**
 * Internal function: create competitor alerts from trend analysis results.
 * Called by the internal route when social-service pushes competitor intelligence.
 */
export async function processCompetitorIntelligence(
  clientId: string,
  competitorMoves: string[],
  competitors: string[]
): Promise<void> {
  if (!competitorMoves.length) return;

  const competitorHosts = competitors.map((c) => {
    try {
      return { url: c, host: new URL(c).hostname.toLowerCase() };
    } catch {
      return { url: c, host: c.toLowerCase() };
    }
  });

  const alertsToCreate = competitorMoves.map((move) => {
    const moveLower = move.toLowerCase();
    const matched = competitorHosts.find((c) => moveLower.includes(c.host));
    const matchedUrl = matched?.url ?? competitors[0] ?? "unknown";
    const severity = moveLower.includes("critical") || moveLower.includes("urgent") || moveLower.includes("breach")
      ? "critical"
      : moveLower.includes("significant") || moveLower.includes("major")
      ? "high"
      : moveLower.includes("minor") ? "low" : "medium";

    const alertType = moveLower.includes("content") ? "new_content"
      : moveLower.includes("rank") ? "rank_change"
      : moveLower.includes("social") || moveLower.includes("follower") ? "social_spike"
      : "strategy_shift";

    return {
      clientId,
      competitorUrl: matchedUrl,
      alertType,
      severity,
      title: move.length > 120 ? move.slice(0, 117) + "..." : move,
      description: move,
    };
  });

  await prisma.competitorAlert.createMany({ data: alertsToCreate });

  // Send in-app notification for high/critical alerts
  const highAlerts = alertsToCreate.filter((a) => a.severity === "high" || a.severity === "critical");
  if (highAlerts.length > 0) {
    const stakeholders = await prisma.clientStakeholder.findMany({
      where: { clientId },
      select: { userId: true },
    });
    if (stakeholders.length > 0) {
      const client = await prisma.client.findUnique({ where: { id: clientId }, select: { businessName: true } });
      createNotifications({
        userIds: stakeholders.map((s) => s.userId),
        type: "competitor_alert",
        title: `Competitor alert for ${client?.businessName ?? "your brand"}`,
        body: `${highAlerts.length} new competitor intelligence alert${highAlerts.length > 1 ? "s" : ""} detected.`,
        link: `/dashboard/${clientId}?tab=analysis`,
        metadata: { clientId, alertCount: highAlerts.length },
      }).catch(() => {});
    }
  }
}

export { router as competitorRoutes };
