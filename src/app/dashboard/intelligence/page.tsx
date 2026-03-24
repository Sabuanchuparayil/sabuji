"use client";

import { useCallback, useEffect, useState } from "react";
import { useDashboardFetch } from "@/app/dashboard/DashboardTokenProvider";
import { toast } from "sonner";

const MARKETS = ["UAE", "KSA", "INDIA", "PAKISTAN", "BANGLADESH", "UK", "US"] as const;

export default function IntelligenceDashboardPage() {
  const apiFetch = useDashboardFetch();
  const [market, setMarket] = useState<string>("UAE");
  const [industry, setIndustry] = useState("general");
  const [marketData, setMarketData] = useState<Record<string, unknown> | null>(null);
  const [benchmark, setBenchmark] = useState<Record<string, unknown> | null>(null);
  const [calendar, setCalendar] = useState<{ entries?: unknown[] } | null>(null);
  const [trends, setTrends] = useState<Record<string, unknown> | null>(null);
  const [analysis, setAnalysis] = useState<Record<string, unknown> | null>(null);
  const [loading, setLoading] = useState(true);
  const [analyzing, setAnalyzing] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [mRes, bRes, cRes, tRes] = await Promise.all([
        apiFetch(`/api/intelligence/market/${encodeURIComponent(market)}`),
        apiFetch(`/api/intelligence/benchmarks?market=${encodeURIComponent(market)}&industry=${encodeURIComponent(industry)}`),
        apiFetch(`/api/intelligence/calendar?market=${encodeURIComponent(market)}`),
        apiFetch(`/api/intelligence/live-trends/${encodeURIComponent(market)}`),
      ]);
      if (mRes.ok) setMarketData(await mRes.json());
      else setMarketData(null);
      if (bRes.ok) setBenchmark(await bRes.json());
      else setBenchmark(null);
      if (cRes.ok) setCalendar(await cRes.json());
      else setCalendar(null);
      if (tRes.ok) setTrends(await tRes.json());
      else setTrends(null);
    } catch {
      toast.error("Could not load intelligence data");
    } finally {
      setLoading(false);
    }
  }, [apiFetch, market, industry]);

  useEffect(() => {
    load();
  }, [load]);

  const runAnalysis = async () => {
    setAnalyzing(true);
    setAnalysis(null);
    try {
      const res = await apiFetch("/api/intelligence/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ market, industry }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(typeof data.error === "string" ? data.error : "Analysis failed");
        return;
      }
      setAnalysis(data);
    } catch {
      toast.error("Network error");
    } finally {
      setAnalyzing(false);
    }
  };

  const entries = Array.isArray(calendar?.entries) ? calendar!.entries as { name?: string; date?: string }[] : [];

  return (
    <div className="p-4 md:p-8 max-w-6xl mx-auto space-y-8">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Market intelligence</h1>
        <p className="text-sm text-slate-500 mt-1">
          Regional benchmarks, calendars, live trend context, and AI analysis for planning.
        </p>
      </div>

      <div className="flex flex-wrap gap-3 items-end bg-white rounded-xl border border-slate-200 p-4">
        <div>
          <label className="block text-xs font-medium text-slate-500 mb-1">Market</label>
          <select
            value={market}
            onChange={(e) => setMarket(e.target.value)}
            className="border border-slate-200 rounded-lg px-3 py-2 text-sm"
          >
            {MARKETS.map((m) => (
              <option key={m} value={m}>{m}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-500 mb-1">Industry (benchmarks)</label>
          <input
            value={industry}
            onChange={(e) => setIndustry(e.target.value)}
            className="border border-slate-200 rounded-lg px-3 py-2 text-sm w-40"
            placeholder="general"
          />
        </div>
        <button
          type="button"
          onClick={load}
          disabled={loading}
          className="px-4 py-2 rounded-lg bg-slate-100 text-slate-700 text-sm font-medium hover:bg-slate-200 disabled:opacity-50"
        >
          {loading ? "Loading…" : "Refresh"}
        </button>
      </div>

      {loading && <p className="text-slate-500 text-sm">Loading…</p>}

      <div className="grid md:grid-cols-2 gap-6">
        <section className="bg-white rounded-xl border border-slate-200 p-5">
          <h2 className="text-sm font-semibold text-slate-800 mb-3">Market overview</h2>
          {marketData ? (
            <pre className="text-xs text-slate-600 overflow-auto max-h-64 whitespace-pre-wrap">
              {JSON.stringify(marketData, null, 2)}
            </pre>
          ) : (
            <p className="text-sm text-slate-400">No data for this market.</p>
          )}
        </section>

        <section className="bg-white rounded-xl border border-slate-200 p-5">
          <h2 className="text-sm font-semibold text-slate-800 mb-3">Benchmarks</h2>
          {benchmark ? (
            <pre className="text-xs text-slate-600 overflow-auto max-h-64 whitespace-pre-wrap">
              {JSON.stringify(benchmark, null, 2)}
            </pre>
          ) : (
            <p className="text-sm text-slate-400">No benchmark data.</p>
          )}
        </section>
      </div>

      <section className="bg-white rounded-xl border border-slate-200 p-5">
        <h2 className="text-sm font-semibold text-slate-800 mb-3">Calendar highlights</h2>
        {entries.length > 0 ? (
          <ul className="text-sm text-slate-600 space-y-2 max-h-56 overflow-y-auto">
            {entries.slice(0, 12).map((e, i) => (
              <li key={i} className="flex justify-between gap-4 border-b border-slate-100 pb-2">
                <span>{e.name ?? "Event"}</span>
                <span className="text-slate-400 shrink-0">{e.date ?? ""}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-slate-400">No calendar entries.</p>
        )}
      </section>

      <section className="bg-white rounded-xl border border-slate-200 p-5">
        <h2 className="text-sm font-semibold text-slate-800 mb-3">Live trends bundle</h2>
        {trends ? (
          <pre className="text-xs text-slate-600 overflow-auto max-h-72 whitespace-pre-wrap">
            {JSON.stringify(trends.trends ?? trends, null, 2)}
          </pre>
        ) : (
          <p className="text-sm text-slate-400">No trend data.</p>
        )}
      </section>

      <section className="bg-white rounded-xl border border-slate-200 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <h2 className="text-sm font-semibold text-slate-800">AI analysis</h2>
          <button
            type="button"
            onClick={runAnalysis}
            disabled={analyzing}
            className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700 disabled:opacity-50"
          >
            {analyzing ? "Running…" : "Run analysis"}
          </button>
        </div>
        {analysis ? (
          <div className="space-y-3 text-sm text-slate-700">
            {typeof analysis.analysis === "string" && (
              <p className="whitespace-pre-wrap leading-relaxed">{analysis.analysis}</p>
            )}
            {Array.isArray(analysis.opportunities) && (
              <div>
                <p className="font-medium text-slate-800 mb-1">Opportunities</p>
                <ul className="list-disc pl-5 space-y-1">
                  {(analysis.opportunities as string[]).map((o, i) => (
                    <li key={i}>{o}</li>
                  ))}
                </ul>
              </div>
            )}
            {Array.isArray(analysis.recommendations) && (
              <div>
                <p className="font-medium text-slate-800 mb-1">Recommendations</p>
                <ul className="list-disc pl-5 space-y-1">
                  {(analysis.recommendations as string[]).map((o, i) => (
                    <li key={i}>{o}</li>
                  ))}
                </ul>
              </div>
            )}
            {Array.isArray(analysis.threats) && (analysis.threats as string[]).length > 0 && (
              <div>
                <p className="font-medium text-slate-800 mb-1">Threats &amp; risks</p>
                <ul className="list-disc pl-5 space-y-1">
                  {(analysis.threats as string[]).map((t, i) => (
                    <li key={i}>{t}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        ) : (
          <p className="text-sm text-slate-400">Run analysis to generate strategic notes (requires Claude API key).</p>
        )}
      </section>
    </div>
  );
}
