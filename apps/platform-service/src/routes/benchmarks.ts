import { Router } from "express";
import { prisma } from "../lib/db";

/** Public benchmark stats (no auth). */
export const benchmarksPublicRouter = Router();

/**
 * Brands often store multiple industries in one string ("E-commerce, SaaS, ...").
 * PulseBenchmark rows use a single label; match using the first segment.
 */
function normalizeIndustryForBenchmarkQuery(raw: string): string {
  const s = raw.trim();
  if (!s) return s;
  const first = s.split(/[,;]/)[0]?.trim() ?? s;
  return first || s;
}

/** When no aggregate rows exist yet, return 200 so BFF/clients don’t surface HTTP 404 in the console. */
function noBenchmarkPayload(industry: string, market: string | undefined) {
  return {
    noData: true as const,
    industry,
    market: market ?? null,
    snapshotMonth: null as string | null,
    median: null as number | null,
    percentile25: null as number | null,
    percentile50: null as number | null,
    percentile75: null as number | null,
    avgScore: null as number | null,
    sampleSize: 0,
  };
}

/** Internal ingest only — mounted at /internal/benchmarks */
export const benchmarksInternalRouter = Router();

function percentileFromSorted(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = Math.floor((p / 100) * (sorted.length - 1));
  return sorted[Math.max(0, Math.min(sorted.length - 1, idx))];
}

benchmarksInternalRouter.post("/ingest", async (req, res) => {
  const { entries } = req.body ?? {};
  if (!Array.isArray(entries)) {
    return res.status(400).json({ error: "entries array required" });
  }
  const now = new Date();
  const snapshotMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  const groups = new Map<string, { industry: string; market: string; scores: number[] }>();
  for (const e of entries) {
    if (!e || typeof e.industry !== "string" || typeof e.market !== "string" || typeof e.score !== "number") {
      continue;
    }
    const key = `${e.industry}\x1f${e.market}`;
    if (!groups.has(key)) {
      groups.set(key, { industry: e.industry, market: e.market, scores: [] });
    }
    groups.get(key)!.scores.push(e.score);
  }
  let processed = 0;
  for (const { industry, market, scores } of groups.values()) {
    const sorted = [...scores].sort((a, b) => a - b);
    const mean = sorted.reduce((a, b) => a + b, 0) / sorted.length;
    const p25 = percentileFromSorted(sorted, 25);
    const median = percentileFromSorted(sorted, 50);
    const p75 = percentileFromSorted(sorted, 75);
    await prisma.pulseBenchmark.upsert({
      where: {
        industry_market_snapshotMonth: { industry, market, snapshotMonth },
      },
      create: {
        industry,
        market,
        snapshotMonth,
        avgScore: mean,
        percentile25: p25,
        percentile50: median,
        percentile75: p75,
        sampleSize: sorted.length,
      },
      update: {
        avgScore: mean,
        percentile25: p25,
        percentile50: median,
        percentile75: p75,
        sampleSize: sorted.length,
      },
    });
    processed += 1;
  }
  return res.json({ processed });
});

benchmarksPublicRouter.get("/", async (req, res) => {
  const rawIndustry = req.query.industry as string | undefined;
  if (!rawIndustry?.trim()) return res.status(400).json({ error: "industry required" });
  const industry = normalizeIndustryForBenchmarkQuery(rawIndustry);
  const market = req.query.market as string | undefined;

  const latestMonthRow = await prisma.pulseBenchmark.findFirst({
    where: { industry },
    orderBy: { snapshotMonth: "desc" },
    select: { snapshotMonth: true },
  });
  if (!latestMonthRow?.snapshotMonth) {
    return res.json(noBenchmarkPayload(industry, market));
  }
  const snap = latestMonthRow.snapshotMonth;
  const candidates = await prisma.pulseBenchmark.findMany({
    where: { industry, snapshotMonth: snap },
  });
  if (market) {
    const exact = candidates.find((c) => c.market === market);
    if (exact) {
      return res.json({
        ...exact,
        median: exact.percentile50,
      });
    }
    const globalRow = candidates.find((c) => c.market === "global");
    if (globalRow) {
      return res.json({
        ...globalRow,
        median: globalRow.percentile50,
      });
    }
    return res.json(noBenchmarkPayload(industry, market));
  }
  const ordered = [...candidates].sort((a, b) => a.market.localeCompare(b.market));
  const row = ordered[0];
  if (!row) return res.json(noBenchmarkPayload(industry, market));
  return res.json({
    ...row,
    median: row.percentile50,
  });
});

benchmarksPublicRouter.get("/industries", async (_req, res) => {
  const industries = await prisma.pulseBenchmark.groupBy({
    by: ["industry"],
    _max: { snapshotMonth: true },
  });
  const out: Array<{ industry: string; sampleSize: number; latestMonth: string }> = [];
  for (const g of industries) {
    const month = g._max.snapshotMonth;
    if (!month) continue;
    const row = await prisma.pulseBenchmark.findFirst({
      where: { industry: g.industry, snapshotMonth: month },
      orderBy: { sampleSize: "desc" },
    });
    if (row) {
      out.push({
        industry: row.industry,
        sampleSize: row.sampleSize,
        latestMonth: row.snapshotMonth,
      });
    }
  }
  out.sort((a, b) => b.sampleSize - a.sampleSize);
  return res.json(out);
});
