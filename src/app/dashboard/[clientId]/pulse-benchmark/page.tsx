"use client";

import { useParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Breadcrumb } from "@/components/navigation/Breadcrumb";
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { notify } from "@/lib/notify";
import { CANONICAL_SITE_ORIGIN } from "@sabuji/shared";
import { useDashboardFetch } from "@/app/dashboard/DashboardTokenProvider";
import { inferMarketFromClient, primaryIndustryForBenchmarks } from "@/lib/client-market";
import { PULSE_DIMENSION_ORDER, labelForPulseDimension } from "@/lib/presence-dimension-copy";
import {
  getDimensionIndustryBenchmarks,
  dimensionGapLabel,
} from "@sabuji/regional-data";

interface ClientPayload {
  id: string;
  businessName: string;
  industry: string;
  presenceScore?: number | null;
  presenceBreakdown?: Record<string, number> | null;
  businessLocation?: string | null;
  targetGeographies?: string[] | null;
}

interface BenchmarkPayload {
  percentile25?: number;
  percentile50?: number;
  percentile75?: number;
  median?: number;
  source?: string;
}

export default function PulseBenchmarkPage() {
  const params = useParams();
  const clientId = params.clientId as string;
  const apiFetch = useDashboardFetch();
  const [client, setClient] = useState<ClientPayload | null>(null);
  const [benchmark, setBenchmark] = useState<BenchmarkPayload | null>(null);
  const [badgeEnabled, setBadgeEnabled] = useState(false);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const cRes = await apiFetch(`/api/clients/${clientId}`);
      if (!cRes.ok) {
        notify.error("Could not load brand");
        return;
      }
      const c = (await cRes.json()) as ClientPayload;
      setClient(c);
      const market = inferMarketFromClient(c);
      const industryQ = primaryIndustryForBenchmarks(c.industry);
      const [bRes2, meRes] = await Promise.all([
        apiFetch(`/api/admin/benchmarks?industry=${encodeURIComponent(industryQ)}&market=${encodeURIComponent(market)}`),
        apiFetch("/api/agency/me"),
      ]);
      if (bRes2.ok) {
        const b = (await bRes2.json()) as BenchmarkPayload & { noData?: boolean };
        setBenchmark(b?.noData ? null : b);
      } else {
        setBenchmark(null);
      }
      if (meRes.ok) {
        const me = await meRes.json();
        const agency = me.agency as { pulseBadgeEnabled?: boolean } | null;
        setBadgeEnabled(!!agency?.pulseBadgeEnabled);
      }
    } catch {
      notify.error("Failed to load benchmark data");
    } finally {
      setLoading(false);
    }
  }, [apiFetch, clientId]);

  useEffect(() => {
    load();
  }, [load]);

  const yourScore = client?.presenceScore ?? null;
  const p25 = benchmark?.percentile25 ?? benchmark?.median ?? null;
  const med = typeof benchmark?.median === "number" ? benchmark.median : benchmark?.percentile50 ?? null;
  const p75 = benchmark?.percentile75 ?? med;

  const distributionBars = useMemo(() => {
    if (p25 == null && med == null && p75 == null) return [];
    return [
      { name: "p25", val: p25 ?? 0, fill: "#94a3b8" },
      { name: "Median", val: med ?? 0, fill: "#6366f1" },
      { name: "p75", val: p75 ?? 0, fill: "#a5b4fc" },
    ];
  }, [p25, med, p75]);

  const dimensionRows = useMemo(() => {
    if (!client) return [];
    const b = client.presenceBreakdown ?? {};
    const ref = typeof med === "number" ? med : 58;
    const industryRefs = getDimensionIndustryBenchmarks(primaryIndustryForBenchmarks(client.industry), ref);
    return PULSE_DIMENSION_ORDER.map((key) => {
      const yours = typeof b[key] === "number" ? Math.round(b[key] as number) : 0;
      const industry = industryRefs[key] ?? Math.round(ref);
      return {
        key,
        label: labelForPulseDimension(key),
        yours,
        industry,
        gap: dimensionGapLabel(yours, industry),
      };
    });
  }, [client, med]);

  const badgeUrl = `${CANONICAL_SITE_ORIGIN}/api/public/pulse-badge/${clientId}`;
  const embedCode = `<img src="${badgeUrl}" alt="Pulse Score" width="200" height="28" />`;

  const copyEmbed = async () => {
    try {
      await navigator.clipboard.writeText(embedCode);
      notify.success("Copied to clipboard");
    } catch {
      notify.error("Could not copy");
    }
  };

  if (loading || !client) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-12 text-slate-500 text-sm">
        {loading ? "Loading…" : "Brand not found"}
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 py-8 space-y-8">
      <div className="space-y-3">
        <Breadcrumb items={[{ label: 'Dashboard', href: '/dashboard' }, { label: 'Brands', href: '/dashboard/clients' }, { label: client.businessName, href: `/dashboard/${clientId}` }, { label: 'Benchmark' }]} />
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-500 text-white shadow-md shadow-indigo-500/25 shrink-0 mt-0.5">
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" /></svg>
          </span>
          <div>
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Pulse Benchmark</h1>
            <p className="text-sm text-slate-500 mt-0.5">{client.businessName} — {client.industry}</p>
          </div>
        </div>
      </div>

      {yourScore != null && (
        <div className="grid sm:grid-cols-3 gap-4">
          {[
            { label: "Your Score", val: yourScore, color: "from-indigo-600 to-violet-600", textColor: "text-indigo-600" },
            { label: "Industry Median", val: med != null ? Math.round(med) : "—", color: "from-slate-400 to-slate-500", textColor: "text-slate-700" },
            { label: "Top 25%", val: p75 != null ? Math.round(p75) : "—", color: "from-emerald-500 to-teal-500", textColor: "text-emerald-700" },
          ].map((card) => (
            <div key={card.label} className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm text-center hover:shadow-md transition-shadow">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-2">{card.label}</p>
              <p className={`text-4xl font-extrabold tabular-nums ${card.textColor}`}>{card.val}</p>
              <div className={`mt-3 h-1 w-12 mx-auto rounded-full bg-gradient-to-r ${card.color}`} />
            </div>
          ))}
        </div>
      )}

      <section className="rounded-2xl border border-slate-200/80 bg-white shadow-sm overflow-hidden">
        <div className="p-6">
        <div className="flex items-start gap-3 mb-6">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600 shrink-0 mt-0.5">
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" /></svg>
          </span>
          <div>
            <h2 className="text-base font-semibold text-slate-900">Your score vs industry</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Benchmarks use aggregated sabujipro.com data for your industry and region{benchmark?.source === "seed" ? " (seed data until live aggregates populate)" : ""}.
            </p>
          </div>
        </div>
        {yourScore != null && distributionBars.length > 0 ? (
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={distributionBars} layout="vertical" margin={{ left: 16, right: 40 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis type="number" domain={[0, 100]} tick={{ fontSize: 11, fill: '#94a3b8' }} />
                <YAxis type="category" dataKey="name" width={56} tick={{ fontSize: 11, fill: '#64748b' }} />
                <Tooltip contentStyle={{ borderRadius: 12, border: '1px solid #e2e8f0', fontSize: 12 }} />
                <Bar dataKey="val" radius={[0, 6, 6, 0]}>
                  {distributionBars.map((e, i) => (
                    <Cell key={i} fill={e.fill} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
            <div className="mt-4 flex items-center gap-3 text-sm bg-indigo-50/60 rounded-xl px-4 py-2.5 border border-indigo-100/80 w-fit">
              <span className="inline-block h-3 w-3 rounded-full bg-gradient-to-br from-indigo-500 to-violet-500 ring-2 ring-indigo-200" title="You" />
              <span className="text-slate-600">Your score:</span>
              <span className="font-extrabold text-indigo-600 tabular-nums text-lg">{yourScore}</span>
            </div>
          </div>
        ) : (
          <p className="text-sm text-slate-500 py-4">Run Pulse or wait for benchmark data to appear.</p>
        )}
        </div>
      </section>

      <section className="rounded-2xl border border-slate-200/80 bg-white shadow-sm overflow-hidden">
        <div className="p-6">
        <div className="flex items-start gap-3 mb-6">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-violet-50 text-violet-600 shrink-0 mt-0.5">
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h7" /></svg>
          </span>
          <div>
            <h2 className="text-base font-semibold text-slate-900">Dimension comparison</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Industry reference varies by dimension for your category
              {benchmark?.source === "seed" ? " (seed benchmarks until live aggregates populate)" : ""}.
            </p>
          </div>
        </div>
        <div className="h-[420px]">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={dimensionRows} margin={{ bottom: 80, left: 8, right: 8 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
              <XAxis dataKey="label" tick={{ fontSize: 10, fill: '#64748b' }} angle={-35} textAnchor="end" height={90} interval={0} />
              <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#94a3b8' }} />
              <Tooltip contentStyle={{ borderRadius: 12, border: '1px solid #e2e8f0', fontSize: 12 }} />
              <Bar dataKey="yours" fill="#4f46e5" name="Your score" radius={[4, 4, 0, 0]} />
              <Bar dataKey="industry" fill="#cbd5e1" name="Industry ref." radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
        </div>
      </section>

      {badgeEnabled && (
        <section className="rounded-2xl border border-slate-200/80 bg-white shadow-sm overflow-hidden">
          <div className="h-1 bg-gradient-to-r from-indigo-500 via-violet-500 to-fuchsia-500" aria-hidden />
          <div className="p-6 space-y-5">
          <div className="flex items-start gap-3">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-fuchsia-50 text-fuchsia-600 shrink-0 mt-0.5">
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M10 20l4-16m4 4l4 4-4 4M6 16l-4-4 4-4" /></svg>
            </span>
            <div>
              <h2 className="text-base font-semibold text-slate-900">Embed Pulse Badge</h2>
              <p className="text-sm text-slate-500 mt-0.5">Preview and copy an HTML snippet for your site.</p>
            </div>
          </div>
          <div className="rounded-xl border border-slate-100 bg-slate-50/80 p-5 inline-block">
            <img src={badgeUrl} alt="Pulse Score badge" width={200} height={28} className="max-w-full h-auto" />
          </div>
          <textarea
            readOnly
            className="w-full min-h-[80px] rounded-xl border border-slate-200 bg-slate-50/80 px-4 py-3 text-xs font-mono text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            value={embedCode}
          />
          <button
            type="button"
            onClick={copyEmbed}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-5 py-2.5 text-sm font-semibold text-white hover:from-indigo-700 hover:to-violet-700 transition-all shadow-md shadow-indigo-500/20"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M8 5H6a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2v-1M8 5a2 2 0 002 2h2a2 2 0 002-2M8 5a2 2 0 012-2h2a2 2 0 012 2m0 0h2a2 2 0 012 2v3m2 4H10m0 0l3-3m-3 3l3 3" /></svg>
            Copy to clipboard
          </button>
          </div>
        </section>
      )}
    </div>
  );
}
