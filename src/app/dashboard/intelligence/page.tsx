"use client";

import Link from "next/link";
import { Breadcrumb } from "@/components/navigation/Breadcrumb";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useDashboardFetch } from "@/app/dashboard/DashboardTokenProvider";
import { useFeatures } from "@/app/dashboard/FeaturesProvider";
import { hintForIntelligenceProxyFailure } from "@/lib/service-proxy-hints";
import { notify } from "@/lib/notify";
import { INTELLIGENCE_INDUSTRY_OPTIONS } from "@/lib/industry-options";

const MARKETS = ["UAE", "KSA", "INDIA", "PAKISTAN", "BANGLADESH", "UK", "US"] as const;

const INDUSTRIES = INTELLIGENCE_INDUSTRY_OPTIONS;

interface ClientRow {
  id: string;
  businessName: string;
  industry?: string;
  businessLocation?: string | null;
  targetGeographies?: string[] | null;
  targetAudience?: string;
  competitorWebsites?: string[];
  marketingGoals?: string[];
}

function inferMarketFromClient(c: ClientRow | undefined): string {
  if (!c) return "UAE";
  const geo = (c.targetGeographies ?? []).map((g) => g.toUpperCase());
  for (const m of MARKETS) {
    if (geo.some((g) => g.includes(m) || m.includes(g))) return m;
  }
  const loc = `${c.businessLocation ?? ""}`.toLowerCase();
  if (/dubai|abu dhabi|sharjah|uae|emirates|الإمارات/.test(loc)) return "UAE";
  if (/riyadh|jeddah|saudi|ksa|السعودية/.test(loc)) return "KSA";
  if (/mumbai|delhi|bangalore|bengaluru|india|chennai|hyderabad|kolkata|pune|ahmedabad/.test(loc)) return "INDIA";
  if (/karachi|lahore|pakistan|islamabad/.test(loc)) return "PAKISTAN";
  if (/dhaka|bangladesh|chittagong/.test(loc)) return "BANGLADESH";
  if (/london|manchester|uk|england|scotland|wales|britain/.test(loc)) return "UK";
  if (/new york|california|texas|usa|united states|america|florida/.test(loc)) return "US";
  return "UAE";
}

function normalizeIndustryForSelect(raw: string | undefined): string {
  if (!raw?.trim()) return "general";
  const t = raw.trim();
  const hit = INDUSTRIES.find((i) => i.toLowerCase() === t.toLowerCase());
  if (hit) return hit;
  return t;
}

type PlatformEntry = { penetration?: number; priority?: number; notes?: string };

function commercialOpportunityClass(v: string | undefined): string {
  switch (v) {
    case "very_high":
      return "bg-emerald-100 text-emerald-800 ring-emerald-200";
    case "high":
      return "bg-sky-100 text-sky-800 ring-sky-200";
    case "medium":
      return "bg-amber-100 text-amber-900 ring-amber-200";
    default:
      return "bg-slate-100 text-slate-600 ring-slate-200";
  }
}

function eventTypeClass(t: string | undefined): string {
  switch (t) {
    case "religious":
      return "bg-violet-100 text-violet-800";
    case "national":
      return "bg-blue-100 text-blue-800";
    case "shopping":
      return "bg-amber-100 text-amber-900";
    case "global":
      return "bg-slate-100 text-slate-700";
    default:
      return "bg-slate-100 text-slate-600";
  }
}

export default function IntelligenceDashboardPage() {
  const apiFetch = useDashboardFetch();
  const features = useFeatures();
  const featureOk = features.trend_intelligence;
  const showLocked = features.loaded && !featureOk;

  const [clients, setClients] = useState<ClientRow[]>([]);
  const [clientId, setClientId] = useState("");
  const [market, setMarket] = useState<string>("UAE");
  const [industry, setIndustry] = useState("general");
  const [marketData, setMarketData] = useState<Record<string, unknown> | null>(null);
  const [benchmark, setBenchmark] = useState<Record<string, unknown> | null>(null);
  const [calendar, setCalendar] = useState<{ entries?: unknown[] } | null>(null);
  const [trends, setTrends] = useState<Record<string, unknown> | null>(null);
  const [analysis, setAnalysis] = useState<Record<string, unknown> | null>(null);
  const [loading, setLoading] = useState(true);
  const [analyzing, setAnalyzing] = useState(false);
  const [proxyHint, setProxyHint] = useState<string | null>(null);

  const selectedClient = useMemo(
    () => clients.find((c) => c.id === clientId),
    [clients, clientId]
  );

  useEffect(() => {
    if (showLocked) return;
    apiFetch("/api/clients")
      .then((r) => r.json())
      .then((data: ClientRow[] | { items?: ClientRow[] }) => {
        const list = Array.isArray(data) ? data : data?.items ?? [];
        setClients(list);
        setClientId((prev) => prev || list[0]?.id || "");
      })
      .catch(() => setClients([]));
  }, [apiFetch, showLocked]);

  useEffect(() => {
    if (!selectedClient || showLocked) return;
    setMarket(inferMarketFromClient(selectedClient));
    setIndustry(normalizeIndustryForSelect(selectedClient.industry));
  }, [selectedClient?.id, showLocked]);

  const load = useCallback(async () => {
    if (showLocked) return;
    setLoading(true);
    try {
      const [mRes, bRes, cRes, tRes] = await Promise.all([
        apiFetch(`/api/intelligence/market/${encodeURIComponent(market)}`),
        apiFetch(`/api/intelligence/benchmarks?market=${encodeURIComponent(market)}&industry=${encodeURIComponent(industry)}`),
        apiFetch(`/api/intelligence/calendar?market=${encodeURIComponent(market)}`),
        apiFetch(`/api/intelligence/live-trends/${encodeURIComponent(market)}`),
      ]);
      const failed = [mRes, bRes, cRes, tRes].filter((r) => !r.ok);
      if (failed.length > 0) {
        const hint = hintForIntelligenceProxyFailure(failed.map((r) => r.status));
        setProxyHint(hint);
        notify.error(hint, { id: "intelligence-proxy", duration: 10_000 });
      } else {
        setProxyHint(null);
      }
      if (mRes.ok) setMarketData(await mRes.json());
      else setMarketData(null);
      if (bRes.ok) setBenchmark(await bRes.json());
      else setBenchmark(null);
      if (cRes.ok) setCalendar(await cRes.json());
      else setCalendar(null);
      if (tRes.ok) setTrends(await tRes.json());
      else setTrends(null);
    } catch {
      setProxyHint(null);
      notify.error("Could not load intelligence data");
    } finally {
      setLoading(false);
    }
  }, [apiFetch, market, industry, showLocked]);

  useEffect(() => {
    load();
  }, [load]);

  const runAnalysis = async () => {
    if (showLocked) return;
    setAnalyzing(true);
    setAnalysis(null);
    try {
      const body: Record<string, unknown> = { market, industry };
      if (selectedClient) {
        body.brandContext = {
          brandName: selectedClient.businessName,
          industry: selectedClient.industry ?? industry,
          competitors: Array.isArray(selectedClient.competitorWebsites) ? selectedClient.competitorWebsites : [],
          goals: Array.isArray(selectedClient.marketingGoals) ? selectedClient.marketingGoals : [],
          audience: selectedClient.targetAudience ?? "",
        };
      }
      const res = await apiFetch("/api/intelligence/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        notify.error(typeof data.error === "string" ? data.error : "Analysis failed");
        return;
      }
      setAnalysis(data);
    } catch {
      notify.error("Network error");
    } finally {
      setAnalyzing(false);
    }
  };

  const entries = Array.isArray(calendar?.entries)
    ? (calendar!.entries as { name?: string; date?: string; type?: string; commercialOpportunity?: string }[])
    : [];

  const trendBundle = (trends?.trends ?? trends) as Record<string, unknown> | null;
  const upcomingEvents = Array.isArray(trendBundle?.upcomingEvents) ? trendBundle!.upcomingEvents : [];
  const platformsObj =
    trendBundle?.platforms && typeof trendBundle.platforms === "object"
      ? (trendBundle.platforms as Record<string, PlatformEntry>)
      : null;

  if (showLocked) {
    return (
      <div className="p-4 md:p-8 max-w-lg mx-auto">
        <div className="rounded-2xl border border-amber-200 bg-gradient-to-br from-amber-50 to-white p-8 text-center shadow-sm">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-amber-100 text-amber-700">
            <svg className="h-7 w-7" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
            </svg>
          </div>
          <h1 className="text-xl font-semibold text-slate-900">Market intelligence</h1>
          <p className="mt-2 text-sm text-slate-600">
            Regional benchmarks, calendars, market trend context, and AI analysis are available on the Team and Enterprise plans.
          </p>
          <Link
            href="/dashboard/usage"
            className="mt-6 inline-flex items-center justify-center rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-indigo-700"
          >
            View credits &amp; plans
          </Link>
        </div>
      </div>
    );
  }

  const md = marketData as Record<string, unknown> | null;
  const platformsSorted = md?.platforms
    ? Object.entries(md.platforms as Record<string, PlatformEntry>).sort(
        (a, b) => (a[1].priority ?? 99) - (b[1].priority ?? 99)
      )
    : [];

  return (
    <div className="p-4 md:p-8 max-w-6xl mx-auto space-y-8">
      <Breadcrumb
        items={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "Market intelligence" },
        ]}
      />
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Market intelligence</h1>
        <p className="text-sm text-slate-500 mt-1">
          Regional benchmarks, calendars, market trend context, and AI analysis. Select a brand to pre-fill market and industry.
        </p>
      </div>

      <div className="flex flex-wrap gap-3 items-end bg-white rounded-xl border border-slate-200 p-4">
        <div>
          <label className="block text-xs font-medium text-slate-500 mb-1">Brand</label>
          <select
            value={clientId}
            onChange={(e) => setClientId(e.target.value)}
            className="border border-slate-200 rounded-lg px-3 py-2 text-sm min-w-[180px]"
          >
            <option value="">All regions (manual)</option>
            {clients.map((c) => (
              <option key={c.id} value={c.id}>
                {c.businessName}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-500 mb-1">Market</label>
          <select
            value={market}
            onChange={(e) => setMarket(e.target.value)}
            className="border border-slate-200 rounded-lg px-3 py-2 text-sm"
          >
            {MARKETS.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-500 mb-1">Industry</label>
          <select
            value={industry}
            onChange={(e) => setIndustry(e.target.value)}
            className="border border-slate-200 rounded-lg px-3 py-2 text-sm min-w-[160px]"
          >
            {INDUSTRIES.map((i) => (
              <option key={i} value={i}>
                {i}
              </option>
            ))}
          </select>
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

      {proxyHint && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50/95 px-4 py-3 text-sm text-rose-900 flex flex-wrap items-start justify-between gap-3"
        >
          <p className="min-w-0 flex-1 leading-relaxed">{proxyHint}</p>
          <button
            type="button"
            onClick={() => setProxyHint(null)}
            className="shrink-0 text-xs font-medium text-rose-800 underline decoration-rose-400 hover:text-rose-950"
          >
            Dismiss
          </button>
        </div>
      )}

      {loading && <p className="text-slate-500 text-sm">Loading…</p>}

      <div className="grid md:grid-cols-2 gap-6">
        <section className="bg-white rounded-xl border border-slate-200 p-5">
          <h2 className="text-sm font-semibold text-slate-800 mb-4">Market overview</h2>
          {md ? (
            <div className="grid sm:grid-cols-2 gap-3">
              {[
                { label: "Country / market", value: String(md.name ?? md.code ?? "—") },
                { label: "Currency", value: String(md.currency ?? "—") },
                { label: "Primary language", value: String(md.primaryLanguage ?? "—") },
                {
                  label: "Internet penetration",
                  value: md.internetPenetration != null ? `${md.internetPenetration}%` : "—",
                },
                {
                  label: "Social media penetration",
                  value: md.socialMediaPenetration != null ? `${md.socialMediaPenetration}%` : "—",
                },
                {
                  label: "Mobile-only users",
                  value: md.mobileOnlyPercent != null ? `${md.mobileOnlyPercent}%` : "—",
                },
                {
                  label: "Avg. daily social usage",
                  value:
                    md.avgDailySocialUsageHours != null ? `${Number(md.avgDailySocialUsageHours).toFixed(2)} h` : "—",
                },
              ].map((row) => (
                <div key={row.label} className="rounded-lg border border-slate-100 bg-slate-50/80 px-3 py-2">
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">{row.label}</p>
                  <p className="text-sm font-medium text-slate-900 mt-0.5">{row.value}</p>
                </div>
              ))}
              {Array.isArray(md.languages) && md.languages.length > 0 && (
                <div className="sm:col-span-2 rounded-lg border border-slate-100 bg-slate-50/80 px-3 py-2">
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">Languages</p>
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {(md.languages as string[]).map((lang) => (
                      <span key={lang} className="rounded-full bg-white px-2 py-0.5 text-xs border border-slate-200">
                        {lang}
                      </span>
                    ))}
                  </div>
                </div>
              )}
              {platformsSorted.length > 0 && (
                <div className="sm:col-span-2 rounded-lg border border-slate-100 bg-slate-50/80 px-3 py-2">
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">Top platforms</p>
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {platformsSorted.slice(0, 8).map(([name, p]) => (
                      <span
                        key={name}
                        className="rounded-full bg-indigo-50 text-indigo-800 px-2.5 py-0.5 text-xs font-medium border border-indigo-100"
                        title={p.notes}
                      >
                        {name} {p.penetration != null ? `(${p.penetration}%)` : ""}
                      </span>
                    ))}
                  </div>
                </div>
              )}
              {md.regulatory && typeof md.regulatory === "object" ? (
                <div className="sm:col-span-2 rounded-lg border border-amber-100 bg-amber-50/50 px-3 py-2">
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-amber-800">Regulatory</p>
                  <ul className="text-xs text-amber-900 mt-1 space-y-0.5 list-disc pl-4">
                    {(md.regulatory as { registrationBody?: string }).registrationBody ? (
                      <li>Authority: {(md.regulatory as { registrationBody?: string }).registrationBody}</li>
                    ) : null}
                    {(md.regulatory as { notes?: string[] }).notes?.map((n, i) => <li key={i}>{n}</li>)}
                    {(md.regulatory as { paidPartnershipDisclosureRequired?: boolean }).paidPartnershipDisclosureRequired ? (
                      <li>Partnership disclosure required</li>
                    ) : null}
                    {(md.regulatory as { influencerRegistrationRequired?: boolean }).influencerRegistrationRequired ? (
                      <li>Influencer registration may be required</li>
                    ) : null}
                    {(md.regulatory as { arabicFirstMandate?: boolean }).arabicFirstMandate ? (
                      <li>Arabic-first content strongly preferred</li>
                    ) : null}
                  </ul>
                </div>
              ) : null}
              {Array.isArray(md.notes) && md.notes.length > 0 && (
                <div className="sm:col-span-2 text-xs text-slate-600 border-t border-slate-100 pt-3 mt-1">
                  {(md.notes as string[]).map((n, i) => (
                    <p key={i} className="mb-1">
                      {n}
                    </p>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <p className="text-sm text-slate-400">No data for this market.</p>
          )}
        </section>

        <section className="bg-white rounded-xl border border-slate-200 p-5">
          <div className="flex items-center justify-between gap-2 mb-4">
            <h2 className="text-sm font-semibold text-slate-800">Benchmarks</h2>
            {benchmark?.source === "seed" && (
              <span className="text-[10px] font-medium uppercase tracking-wide text-slate-400 bg-slate-100 px-2 py-0.5 rounded">
                Seed data
              </span>
            )}
          </div>
          {benchmark ? (
            <div className="grid sm:grid-cols-2 gap-3">
              {[
                { label: "Avg. engagement rate", value: `${benchmark.avgEngagementRate ?? "—"}%` },
                { label: "Recommended posting", value: String(benchmark.recommendedPostingFrequency ?? "—") },
                { label: "Median presence score", value: String(benchmark.medianPresenceScore ?? "—") },
                { label: "Top performer score", value: String(benchmark.topPerformerScore ?? "—") },
                { label: "Industry", value: String(benchmark.industry ?? industry) },
                { label: "Market", value: String(benchmark.market ?? market) },
              ].map((row) => (
                <div key={row.label} className="rounded-lg border border-violet-100 bg-violet-50/40 px-3 py-2">
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-violet-600/80">{row.label}</p>
                  <p className="text-sm font-semibold text-slate-900 mt-0.5">{row.value}</p>
                </div>
              ))}
              {Array.isArray(benchmark.percentileBands) && (
                <div className="sm:col-span-2 text-xs text-slate-600">
                  <p className="font-medium text-slate-700 mb-1">Score percentiles</p>
                  <ul className="flex flex-wrap gap-2">
                    {(benchmark.percentileBands as { percentile: number; score: number }[]).map((b, i) => (
                      <li key={i} className="rounded-md bg-white border border-slate-200 px-2 py-1">
                        P{b.percentile}: {b.score}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          ) : (
            <p className="text-sm text-slate-400">No benchmark data.</p>
          )}
        </section>
      </div>

      <section className="bg-white rounded-xl border border-slate-200 p-5">
        <h2 className="text-sm font-semibold text-slate-800 mb-4">Calendar highlights</h2>
        {entries.length > 0 ? (
          <ul className="text-sm text-slate-600 space-y-2 max-h-72 overflow-y-auto">
            {entries.slice(0, 16).map((e, i) => (
              <li key={i} className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2">
                <div className="flex flex-wrap items-center gap-2 min-w-0">
                  <span className="font-medium text-slate-800 truncate">{e.name ?? "Event"}</span>
                  {e.type && (
                    <span className={`text-[10px] font-semibold uppercase px-2 py-0.5 rounded ${eventTypeClass(e.type)}`}>
                      {e.type}
                    </span>
                  )}
                  {e.commercialOpportunity && (
                    <span
                      className={`text-[10px] font-semibold uppercase px-2 py-0.5 rounded ring-1 ${commercialOpportunityClass(
                        e.commercialOpportunity
                      )}`}
                    >
                      {e.commercialOpportunity.replace("_", " ")}
                    </span>
                  )}
                </div>
                <span className="text-slate-400 shrink-0 text-xs">{e.date ?? ""}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-slate-400">No calendar entries.</p>
        )}
      </section>

      <section className="bg-white rounded-xl border border-slate-200 p-5 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-slate-800">Market trends bundle</h2>
            <p className="text-xs text-slate-500 mt-1 max-w-2xl">
              Cultural calendar, regional benchmarks, and platform insights for your market.
            </p>
          </div>
          {trends && (
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
              {typeof trends.cachedAt === "string" && <span>Cached: {new Date(trends.cachedAt).toLocaleString()}</span>}
              {trends.stale === true && (
                <span className="rounded-full bg-amber-100 text-amber-800 px-2 py-0.5 font-medium">Stale — refresh data</span>
              )}
            </div>
          )}
        </div>
        {!trendBundle ? (
          <p className="text-sm text-slate-400">No trend data.</p>
        ) : (
          <>
            <div>
              <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-2">Upcoming events</h3>
              {upcomingEvents.length > 0 ? (
                <ul className="text-sm space-y-1">
                  {(upcomingEvents as { name?: string; date?: string }[]).slice(0, 8).map((ev, i) => (
                    <li key={i} className="flex justify-between gap-2 border-b border-slate-50 py-1">
                      <span>{ev.name}</span>
                      <span className="text-slate-400 text-xs">{ev.date}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-slate-400">No upcoming events in bundle.</p>
              )}
            </div>
            <div>
              <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-2">Platform penetration</h3>
              {platformsObj ? (
                <div className="flex flex-wrap gap-2">
                  {Object.entries(platformsObj)
                    .sort((a, b) => (a[1].priority ?? 99) - (b[1].priority ?? 99))
                    .slice(0, 10)
                    .map(([name, p]) => (
                      <span
                        key={name}
                        className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-xs"
                        title={p.notes}
                      >
                        <span className="font-medium">{name}</span>{" "}
                        {p.penetration != null ? <span className="text-slate-500">{p.penetration}%</span> : null}
                      </span>
                    ))}
                </div>
              ) : (
                <p className="text-xs text-slate-400">—</p>
              )}
            </div>
            <div>
              <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-2">Usage patterns</h3>
              <div className="grid sm:grid-cols-2 gap-2 text-sm">
                {trendBundle.socialMediaPenetration != null && (
                  <div className="rounded-lg border border-slate-100 px-3 py-2">
                    Social penetration: <strong>{String(trendBundle.socialMediaPenetration)}%</strong>
                  </div>
                )}
                {trendBundle.avgDailySocialUsageHours != null && (
                  <div className="rounded-lg border border-slate-100 px-3 py-2">
                    Avg. daily social: <strong>{Number(trendBundle.avgDailySocialUsageHours).toFixed(2)} h</strong>
                  </div>
                )}
              </div>
              {trendBundle.benchmark && typeof trendBundle.benchmark === "object" ? (
                <p className="text-xs text-slate-500 mt-2">
                  Benchmark engagement:{" "}
                  <strong>{String((trendBundle.benchmark as { avgEngagementRate?: number }).avgEngagementRate ?? "—")}%</strong>
                </p>
              ) : null}
            </div>
          </>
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
          <div className="space-y-4 text-sm text-slate-700">
            {typeof analysis.analysis === "string" && (
              <div className="rounded-xl border border-indigo-100 bg-indigo-50/40 p-4">
                <p className="whitespace-pre-wrap leading-relaxed">{analysis.analysis}</p>
              </div>
            )}
            {Array.isArray(analysis.opportunities) && (analysis.opportunities as string[]).length > 0 && (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4">
                <p className="font-semibold text-emerald-900 mb-2">Opportunities</p>
                <ul className="list-disc pl-5 space-y-1 text-emerald-900/90">
                  {(analysis.opportunities as string[]).map((o, i) => (
                    <li key={i}>{o}</li>
                  ))}
                </ul>
              </div>
            )}
            {Array.isArray(analysis.recommendations) && (analysis.recommendations as string[]).length > 0 && (
              <div className="rounded-xl border border-sky-200 bg-sky-50/50 p-4">
                <p className="font-semibold text-sky-900 mb-2">Recommendations</p>
                <ul className="list-disc pl-5 space-y-1 text-sky-900/90">
                  {(analysis.recommendations as string[]).map((o, i) => (
                    <li key={i}>{o}</li>
                  ))}
                </ul>
              </div>
            )}
            {Array.isArray(analysis.threats) && (analysis.threats as string[]).length > 0 && (
              <div className="rounded-xl border border-rose-200 bg-rose-50/50 p-4">
                <p className="font-semibold text-rose-900 mb-2">Threats &amp; risks</p>
                <ul className="list-disc pl-5 space-y-1 text-rose-900/90">
                  {(analysis.threats as string[]).map((t, i) => (
                    <li key={i}>{t}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        ) : (
          <p className="text-sm text-slate-400">
            Run analysis for strategic notes tailored to the selected market and industry
            {selectedClient ? ` (${selectedClient.businessName} context included)` : ""}.
          </p>
        )}
      </section>
    </div>
  );
}
