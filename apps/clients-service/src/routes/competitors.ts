import { svcLog} from "@sabuji/shared";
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

/** POST /clients/:clientId/competitors/scan — trigger on-demand rescan */
router.post("/scan", ensureAgencyWrite, async (req: any, res) => {
  const { clientId } = req.params;
  const { url } = req.body ?? {};

  const client = await prisma.client.findUnique({
    where: { id: clientId },
    select: { competitorWebsites: true, agencyId: true, industry: true },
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
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    const parsed = jsonMatch
      ? (JSON.parse(jsonMatch[0]) as { competitors?: Array<{ name?: string; websiteUrl?: string; reasoning?: string; market?: string }> })
      : { competitors: [] };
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
      return res.status(503).json({ suggestions: [], error: "AI not configured. Set CLAUDE_API_KEY or configure AI providers in API Settings." });
    }
    svcLog.error("[competitors/suggest]", e);
    return res.status(500).json({ error: "Suggest failed", suggestions: [] });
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
