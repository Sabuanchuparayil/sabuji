import { svcLog} from "@sabuji/shared";
import { Router } from "express";
import { prisma } from "../lib/db";
import { canAccessClient, canEditAsAgency } from "../lib/access";

const router = Router({ mergeParams: true });

const KEYWORD_TYPES = new Set(["brand", "hashtag", "competitor", "custom"]);
const MAX_ACTIVE_KEYWORDS = 20;

function hostKey(url: string): string {
  try {
    const u = url.startsWith("http") ? url : `https://${url}`;
    return new URL(u).hostname.replace(/^www\./i, "").toLowerCase();
  } catch {
    return url.toLowerCase().replace(/^www\./, "");
  }
}

async function ensureRead(req: any, res: any, next: () => void) {
  const allowed = await canAccessClient(req.user, req.params.clientId);
  if (!allowed) return res.status(404).json({ error: "Client not found" });
  next();
}

async function ensureWrite(req: any, res: any, next: () => void) {
  if (!canEditAsAgency(req.user)) return res.status(403).json({ error: "Only agency editors can modify listening settings" });
  const allowed = await canAccessClient(req.user, req.params.clientId);
  if (!allowed) return res.status(404).json({ error: "Client not found" });
  next();
}

/** GET /keywords */
router.get("/keywords", ensureRead, async (req: any, res) => {
  try {
    const { clientId } = req.params;
    const rows = await prisma.listeningKeyword.findMany({
      where: { clientId, isActive: true },
      orderBy: { createdAt: "desc" },
      take: 200,
    });
    return res.json(rows);
  } catch (e: unknown) {
    svcLog.error("[listening/keywords]", e instanceof Error ? e.message : e);
    return res.status(500).json({ error: "Failed to load keywords" });
  }
});

/** POST /keywords */
router.post("/keywords", ensureWrite, async (req: any, res) => {
  try {
    const { clientId } = req.params;
    const keyword = typeof req.body?.keyword === "string" ? req.body.keyword.trim() : "";
    const type = typeof req.body?.type === "string" ? req.body.type.trim().toLowerCase() : "";
    if (!keyword) return res.status(400).json({ error: "keyword required" });
    if (!KEYWORD_TYPES.has(type)) {
      return res.status(400).json({ error: "type must be brand, hashtag, competitor, or custom" });
    }
    const activeCount = await prisma.listeningKeyword.count({
      where: { clientId, isActive: true },
    });
    if (activeCount >= MAX_ACTIVE_KEYWORDS) {
      return res.status(400).json({ error: `Maximum ${MAX_ACTIVE_KEYWORDS} active keywords per brand` });
    }
    const created = await prisma.listeningKeyword.create({
      data: { clientId, keyword, type, isActive: true },
    });
    return res.status(201).json(created);
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : "";
    if (msg.includes("Unique constraint")) {
      return res.status(400).json({ error: "This keyword is already tracked for this brand" });
    }
    svcLog.error("[listening/keywords POST]", msg);
    return res.status(500).json({ error: "Failed to add keyword" });
  }
});

/** DELETE /keywords/:id */
router.delete("/keywords/:id", ensureWrite, async (req: any, res) => {
  try {
    const { clientId, id } = req.params;
    const row = await prisma.listeningKeyword.findFirst({
      where: { id, clientId },
    });
    if (!row) return res.status(404).json({ error: "Keyword not found" });
    await prisma.listeningKeyword.update({
      where: { id },
      data: { isActive: false },
    });
    return res.json({ ok: true });
  } catch (e: unknown) {
    svcLog.error("[listening/keywords DELETE]", e instanceof Error ? e.message : e);
    return res.status(500).json({ error: "Failed to remove keyword" });
  }
});

/** GET /mentions/stats */
router.get("/mentions/stats", ensureRead, async (req: any, res) => {
  try {
    const { clientId } = req.params;
    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const whereBase = { clientId, publishedAt: { gte: thirtyDaysAgo } };

    const [totalMentions, sentimentGroups, sourceGroups, rowsForDaily, avgRow] = await Promise.all([
      prisma.brandMention.count({ where: whereBase }),
      prisma.brandMention.groupBy({
        by: ["sentiment"],
        where: whereBase,
        _count: { _all: true },
      }),
      prisma.brandMention.groupBy({
        by: ["source"],
        where: whereBase,
        _count: { _all: true },
      }),
      prisma.brandMention.findMany({
        where: whereBase,
        select: { publishedAt: true },
      }),
      prisma.brandMention.aggregate({
        where: whereBase,
        _avg: { sentimentScore: true },
      }),
    ]);

    const sentimentBreakdown = { positive: 0, neutral: 0, negative: 0 };
    for (const g of sentimentGroups) {
      const c = g._count?._all ?? 0;
      if (g.sentiment === "positive") sentimentBreakdown.positive = c;
      else if (g.sentiment === "negative") sentimentBreakdown.negative = c;
      else sentimentBreakdown.neutral += c;
    }

    const sourceBreakdown: Record<string, number> = { twitter: 0, reddit: 0, news: 0, web: 0 };
    for (const g of sourceGroups) {
      const c = g._count?._all ?? 0;
      const k = g.source in sourceBreakdown ? g.source : "web";
      sourceBreakdown[k] = (sourceBreakdown[k] ?? 0) + c;
    }

    const dailyMap = new Map<string, number>();
    for (const r of rowsForDaily) {
      const d = r.publishedAt.toISOString().slice(0, 10);
      dailyMap.set(d, (dailyMap.get(d) ?? 0) + 1);
    }
    const dailyMentions = [...dailyMap.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, count]) => ({ date, count }));

    const averageSentiment =
      avgRow._avg.sentimentScore != null && Number.isFinite(avgRow._avg.sentimentScore)
        ? avgRow._avg.sentimentScore
        : 0;

    return res.json({ totalMentions, sentimentBreakdown, sourceBreakdown, dailyMentions, averageSentiment });
  } catch (e: unknown) {
    svcLog.error("[listening/mentions/stats]", e instanceof Error ? e.message : e);
    return res.status(500).json({ error: "Failed to load mention stats" });
  }
});

/** GET /mentions/velocity — hourly buckets last 24h */
router.get("/mentions/velocity", ensureRead, async (req: any, res) => {
  try {
    const { clientId } = req.params;
    const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const rows = await prisma.brandMention.findMany({
      where: { clientId, publishedAt: { gte: since } },
      select: { publishedAt: true, sentiment: true },
    });

    const slot = (d: Date) => {
      const x = new Date(d);
      x.setMinutes(0, 0, 0);
      x.setSeconds(0, 0);
      x.setMilliseconds(0);
      return x.getTime();
    };

    const start = new Date();
    start.setMinutes(0, 0, 0);
    start.setSeconds(0, 0);
    start.setMilliseconds(0);
    start.setHours(start.getHours() - 23);

    const bucketMap = new Map<number, { total: number; negative: number }>();
    for (let i = 0; i < 24; i++) {
      const t = new Date(start);
      t.setHours(start.getHours() + i);
      bucketMap.set(t.getTime(), { total: 0, negative: 0 });
    }

    for (const r of rows) {
      const k = slot(r.publishedAt);
      if (!bucketMap.has(k)) {
        bucketMap.set(k, { total: 0, negative: 0 });
      }
      const b = bucketMap.get(k)!;
      b.total++;
      if (r.sentiment === "negative") b.negative++;
    }

    const hours = [...bucketMap.entries()]
      .sort(([a], [b]) => a - b)
      .map(([ts, { total, negative }]) => ({
        hour: new Date(ts).toISOString(),
        total,
        negative,
      }));

    return res.json(hours);
  } catch (e: unknown) {
    svcLog.error("[listening/mentions/velocity]", e instanceof Error ? e.message : e);
    return res.status(500).json({ error: "Failed to load mention velocity" });
  }
});

/** GET /mentions */
router.get("/mentions", ensureRead, async (req: any, res) => {
  try {
    const { clientId } = req.params;
    const page = Math.max(1, parseInt(String(req.query.page ?? "1"), 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(String(req.query.limit ?? "50"), 10) || 50));
    const skip = (page - 1) * limit;

    const source = typeof req.query.source === "string" ? req.query.source.trim() : "";
    const sentiment = typeof req.query.sentiment === "string" ? req.query.sentiment.trim() : "";
    const keyword = typeof req.query.keyword === "string" ? req.query.keyword.trim() : "";
    const dateFrom = req.query.dateFrom ? new Date(String(req.query.dateFrom)) : null;
    const dateTo = req.query.dateTo ? new Date(String(req.query.dateTo)) : null;

    const where: Record<string, unknown> = { clientId };
    if (source) where.source = source;
    if (sentiment) where.sentiment = sentiment;
    if (keyword) {
      where.OR = [
        { query: { contains: keyword, mode: "insensitive" } },
        { title: { contains: keyword, mode: "insensitive" } },
        { snippet: { contains: keyword, mode: "insensitive" } },
        { author: { contains: keyword, mode: "insensitive" } },
        { authorHandle: { contains: keyword, mode: "insensitive" } },
      ];
    }
    const pubRange: { gte?: Date; lte?: Date } = {};
    if (dateFrom && !isNaN(dateFrom.getTime())) pubRange.gte = dateFrom;
    if (dateTo && !isNaN(dateTo.getTime())) pubRange.lte = dateTo;
    if (Object.keys(pubRange).length > 0) where.publishedAt = pubRange;

    const [items, total] = await Promise.all([
      prisma.brandMention.findMany({
        where: where as any,
        orderBy: { publishedAt: "desc" },
        skip,
        take: limit,
      }),
      prisma.brandMention.count({ where: where as any }),
    ]);

    return res.json({ items, total, page, limit });
  } catch (e: unknown) {
    svcLog.error("[listening/mentions]", e instanceof Error ? e.message : e);
    return res.status(500).json({ error: "Failed to load mentions" });
  }
});

/** GET /crisis-alerts */
router.get("/crisis-alerts", ensureRead, async (req: any, res) => {
  try {
    const { clientId } = req.params;
    const rows = await prisma.crisisAlert.findMany({
      where: { clientId },
      orderBy: { createdAt: "desc" },
      take: 50,
    });
    return res.json(rows);
  } catch (e: unknown) {
    svcLog.error("[listening/crisis-alerts]", e instanceof Error ? e.message : e);
    return res.status(500).json({ error: "Failed to load crisis alerts" });
  }
});

/** PATCH /crisis-alerts/:id */
router.patch("/crisis-alerts/:id", ensureWrite, async (req: any, res) => {
  try {
    const { clientId, id } = req.params;
    const row = await prisma.crisisAlert.findFirst({
      where: { id, clientId },
    });
    if (!row) return res.status(404).json({ error: "Alert not found" });
    const updated = await prisma.crisisAlert.update({
      where: { id },
      data: { resolvedAt: new Date() },
    });
    return res.json(updated);
  } catch (e: unknown) {
    svcLog.error("[listening/crisis-alerts PATCH]", e instanceof Error ? e.message : e);
    return res.status(500).json({ error: "Failed to resolve alert" });
  }
});

/** GET /competitive */
router.get("/competitive", ensureRead, async (req: any, res) => {
  try {
    const { clientId } = req.params;
    const client = await prisma.client.findUnique({
      where: { id: clientId },
      select: { businessName: true, competitorWebsites: true },
    });
    if (!client) return res.status(404).json({ error: "Client not found" });

    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const whereTime = { clientId, publishedAt: { gte: thirtyDaysAgo } };

    const brandName = (client.businessName ?? "").trim();
    const brandTokens = brandName.split(/\s+/).filter((t) => t.length > 2).slice(0, 5);

    let clientMentionCount = 0;
    if (brandTokens.length > 0) {
      clientMentionCount = await prisma.brandMention.count({
        where: {
          ...whereTime,
          OR: brandTokens.flatMap((t) => [
            { query: { contains: t, mode: "insensitive" as const } },
            { snippet: { contains: t, mode: "insensitive" as const } },
          ]),
        },
      });
    }

    const comps = client.competitorWebsites.slice(0, 5);
    const out = [];
    for (const url of comps) {
      const host = hostKey(url);
      const name = host.split(".")[0] || host;
      const mentionCount = await prisma.brandMention.count({
        where: {
          ...whereTime,
          OR: [
            { query: { contains: host, mode: "insensitive" } },
            { snippet: { contains: host, mode: "insensitive" } },
            { title: { contains: name, mode: "insensitive" } },
          ],
        },
      });
      out.push({ name: host, mentionCount, clientMentionCount });
    }

    return res.json(out);
  } catch (e: unknown) {
    svcLog.error("[listening/competitive]", e instanceof Error ? e.message : e);
    return res.status(500).json({ error: "Failed to load competitive data" });
  }
});

export { router as listeningRoutes };
