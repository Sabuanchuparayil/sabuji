"use client";

import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Breadcrumb } from "@/components/navigation/Breadcrumb";
import { EmptyState } from "@/components/ui/EmptyState";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { notify } from "@/lib/notify";
import { parseApiError } from "@/lib/errors";
import { useDashboardFetch } from "@/app/dashboard/DashboardTokenProvider";
import { useFeatures } from "@/app/dashboard/FeaturesProvider";

type TabId = "overview" | "feed" | "competitors" | "crisis" | "keywords";

const TABS: { id: TabId; label: string }[] = [
  { id: "overview", label: "Overview" },
  { id: "feed", label: "Feed" },
  { id: "competitors", label: "Competitors" },
  { id: "crisis", label: "Crisis" },
  { id: "keywords", label: "Keywords" },
];

const KEYWORD_TYPES = ["brand", "hashtag", "competitor", "custom"] as const;
const MAX_KEYWORDS = 20;

function formatRelative(iso: string): string {
  const t = new Date(iso).getTime();
  const s = Math.floor((Date.now() - t) / 1000);
  if (s < 45) return "just now";
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  if (d < 7) return `${d}d ago`;
  return new Date(iso).toLocaleDateString();
}

function sentimentBadgeClass(s: string): string {
  if (s === "positive") return "bg-emerald-100 text-emerald-800 ring-emerald-200";
  if (s === "negative") return "bg-rose-100 text-rose-800 ring-rose-200";
  return "bg-slate-100 text-slate-700 ring-slate-200";
}

function SourceIcon({ source }: { source: string }) {
  const s = source.toLowerCase();
  if (s === "twitter" || s === "x")
    return (
      <span className="text-sky-500" title="Twitter/X">
        <svg className="w-5 h-5" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
          <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
        </svg>
      </span>
    );
  if (s === "reddit")
    return (
      <span className="text-orange-500" title="Reddit">
        <svg className="w-5 h-5" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
          <path d="M12 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0zm5.01 4.744c.688 0 1.25.561 1.25 1.249a1.25 1.25 0 0 1-2.498.056l-2.597-.547-.8 3.747c1.824.07 3.48.632 4.674 1.488.308-.309.73-.491 1.207-.491.968 0 1.754.786 1.754 1.754 0 .763-.49 1.415-1.172 1.655v.445c-.001 2.028-2.555 3.667-5.699 3.667-3.143 0-5.698-1.639-5.698-3.667v-.445a1.755 1.755 0 0 1-1.172-1.655c0-.968.786-1.754 1.754-1.754.477 0 .899.182 1.207.491 1.195-.856 2.85-1.418 4.674-1.488l.8-3.747-2.597.547a1.249 1.249 0 1 1-1.248-1.249l3.25-.684A1.25 1.25 0 0 1 17.01 4.744zM9.146 12.944c-.856 0-1.55.695-1.55 1.551 0 .857.694 1.551 1.55 1.551.857 0 1.551-.694 1.551-1.551 0-.856-.694-1.551-1.551-1.551zm5.728 0c-.857 0-1.551.695-1.551 1.551 0 .857.694 1.551 1.551 1.551.856 0 1.551-.694 1.551-1.551 0-.856-.695-1.551-1.551-1.551z" />
        </svg>
      </span>
    );
  return (
    <span className="text-indigo-500" title="News / web">
      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden>
        <path strokeLinecap="round" strokeLinejoin="round" d="M19 20H5a2 2 0 01-2-2V6a2 2 0 012-2h10a2 2 0 012 2v1m2 13a2 2 0 01-2-2V7m2 13a2 2 0 002-2V9a2 2 0 00-2-2h-2m-4-3H9M7 16h6M7 8h6v4H7V8z" />
      </svg>
    </span>
  );
}

export default function ClientListeningPage() {
  const params = useParams();
  const searchParams = useSearchParams();
  const clientId = params.clientId as string;
  const apiFetch = useDashboardFetch();
  const features = useFeatures();
  const locked = features.loaded && !features.social_listening;

  const tabParam = searchParams.get("tab");
  const initialTab: TabId =
    tabParam === "crisis" || tabParam === "feed" || tabParam === "competitors" || tabParam === "keywords"
      ? tabParam
      : "overview";

  const [tab, setTab] = useState<TabId>(initialTab);

  useEffect(() => {
    if (
      tabParam === "crisis" ||
      tabParam === "feed" ||
      tabParam === "competitors" ||
      tabParam === "keywords" ||
      tabParam === "overview"
    ) {
      setTab(tabParam);
    }
  }, [tabParam]);
  const [stats, setStats] = useState<{
    totalMentions: number;
    sentimentBreakdown: { positive: number; neutral: number; negative: number };
    sourceBreakdown: Record<string, number>;
    dailyMentions: { date: string; count: number }[];
    averageSentiment: number;
  } | null>(null);
  const [feed, setFeed] = useState<{ items: unknown[]; total: number; page: number }>({
    items: [],
    total: 0,
    page: 1,
  });
  const [feedLoading, setFeedLoading] = useState(false);
  const [sourceFilter, setSourceFilter] = useState("");
  const [sentimentFilter, setSentimentFilter] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [competitive, setCompetitive] = useState<
    Array<{ name: string; mentionCount: number; clientMentionCount: number }>
  >([]);
  const [crisis, setCrisis] = useState<
    Array<{
      id: string;
      title: string;
      description: string;
      severity: string;
      mentionCount: number;
      createdAt: string;
      resolvedAt: string | null;
    }>
  >([]);
  const [keywords, setKeywords] = useState<Array<{ id: string; keyword: string; type: string }>>([]);
  const [newKw, setNewKw] = useState("");
  const [newKwType, setNewKwType] = useState<(typeof KEYWORD_TYPES)[number]>("brand");
  const [loading, setLoading] = useState(true);

  const base = `/api/clients/${clientId}/listening`;

  const loadStats = useCallback(async () => {
    const r = await apiFetch(`${base}/mentions/stats`);
    const d = await r.json().catch(() => ({}));
    if (!r.ok) {
      notify.error(parseApiError(r, d));
      return;
    }
    setStats(d);
  }, [apiFetch, base]);

  const loadFeed = useCallback(
    async (page: number, append: boolean) => {
      setFeedLoading(true);
      try {
        const q = new URLSearchParams({ page: String(page), limit: "20" });
        if (sourceFilter) q.set("source", sourceFilter);
        if (sentimentFilter) q.set("sentiment", sentimentFilter);
        if (dateFrom) q.set("dateFrom", dateFrom);
        if (dateTo) q.set("dateTo", dateTo);
        const r = await apiFetch(`${base}/mentions?${q}`);
        const d = (await r.json().catch(() => ({}))) as { items?: unknown[]; total?: number; page?: number; error?: string; code?: string };
        if (!r.ok) {
          notify.error(parseApiError(r, d));
          return;
        }
        setFeed((prev) => ({
          items: append ? [...prev.items, ...(d.items ?? [])] : (d.items ?? []),
          total: d.total ?? 0,
          page: d.page ?? page,
        }));
      } finally {
        setFeedLoading(false);
      }
    },
    [apiFetch, base, sourceFilter, sentimentFilter, dateFrom, dateTo]
  );

  const loadCompetitive = useCallback(async () => {
    const r = await apiFetch(`${base}/competitive`);
    const d = await r.json().catch(() => ({}));
    if (!r.ok) {
      notify.error(parseApiError(r, d));
      return;
    }
    setCompetitive(Array.isArray(d) ? d : []);
  }, [apiFetch, base]);

  const loadCrisis = useCallback(async () => {
    const r = await apiFetch(`${base}/crisis-alerts`);
    const d = await r.json().catch(() => ({}));
    if (!r.ok) {
      notify.error(parseApiError(r, d));
      return;
    }
    setCrisis(Array.isArray(d) ? d : []);
  }, [apiFetch, base]);

  const loadKeywords = useCallback(async () => {
    const r = await apiFetch(`${base}/keywords`);
    const d = await r.json().catch(() => ({}));
    if (!r.ok) {
      notify.error(parseApiError(r, d));
      return;
    }
    setKeywords(Array.isArray(d) ? d : []);
  }, [apiFetch, base]);

  useEffect(() => {
    if (locked) return;
    let cancelled = false;
    (async () => {
      setLoading(true);
      await loadStats();
      if (!cancelled) setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [locked, loadStats]);

  useEffect(() => {
    if (locked || tab !== "feed") return;
    loadFeed(1, false);
  }, [locked, tab, loadFeed]);

  useEffect(() => {
    if (locked || tab !== "competitors") return;
    loadCompetitive();
  }, [locked, tab, loadCompetitive]);

  useEffect(() => {
    if (locked || tab !== "crisis") return;
    loadCrisis();
  }, [locked, tab, loadCrisis]);

  useEffect(() => {
    if (locked || tab !== "keywords") return;
    loadKeywords();
  }, [locked, tab, loadKeywords]);

  const stackedDaily = useMemo(() => {
    if (!stats?.dailyMentions?.length || !stats.sentimentBreakdown) return [];
    const { positive, neutral, negative } = stats.sentimentBreakdown;
    const t = positive + neutral + negative || 1;
    const p = positive / t;
    const n = neutral / t;
    const neg = negative / t;
    return stats.dailyMentions.map((d) => ({
      date: d.date.slice(5),
      positive: Math.round(d.count * p),
      neutral: Math.round(d.count * n),
      negative: Math.round(d.count * neg),
    }));
  }, [stats]);

  const sentimentPct = useMemo(() => {
    if (!stats) return { pos: 0, neu: 0, neg: 0 };
    const t = stats.totalMentions || 1;
    const { positive, neutral, negative } = stats.sentimentBreakdown;
    return {
      pos: Math.round((positive / t) * 1000) / 10,
      neu: Math.round((neutral / t) * 1000) / 10,
      neg: Math.round((negative / t) * 1000) / 10,
    };
  }, [stats]);

  const avgBadge = useMemo(() => {
    if (!stats) return null;
    const v = stats.averageSentiment;
    const pct = Math.round(((v + 1) / 2) * 100);
    const cls =
      pct >= 60 ? "bg-emerald-100 text-emerald-800 ring-emerald-200" : pct >= 40 ? "bg-slate-100 text-slate-800" : "bg-rose-100 text-rose-800 ring-rose-200";
    return { pct, cls, raw: v };
  }, [stats]);

  const resolveCrisis = async (id: string) => {
    const r = await apiFetch(`${base}/crisis-alerts/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: "{}" });
    const errBody = await r.json().catch(() => ({}));
    if (!r.ok) {
      notify.error(parseApiError(r, errBody));
      return;
    }
    notify.success("Alert resolved");
    loadCrisis();
  };

  const addKeyword = async () => {
    const keyword = newKw.trim();
    if (!keyword) return;
    const r = await apiFetch(`${base}/keywords`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ keyword, type: newKwType }),
    });
    if (!r.ok) {
      const e = await r.json().catch(() => ({}));
      notify.error(parseApiError(r, e));
      return;
    }
    setNewKw("");
    notify.success("Keyword added");
    loadKeywords();
  };

  const removeKeyword = async (id: string) => {
    const r = await apiFetch(`${base}/keywords/${id}`, { method: "DELETE" });
    const errBody = await r.json().catch(() => ({}));
    if (!r.ok) {
      notify.error(parseApiError(r, errBody));
      return;
    }
    notify.success("Keyword removed");
    loadKeywords();
  };

  const competitiveChart = useMemo(() => {
    if (!competitive.length) return [];
    const y = competitive[0]?.clientMentionCount ?? 0;
    return [
      { name: "Your brand", you: y, them: 0 },
      ...competitive.map((c) => ({ name: c.name, you: 0, them: c.mentionCount })),
    ];
  }, [competitive]);

  if (locked) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-12">
        <div className="mb-4">
          <Breadcrumb items={[{ label: 'Dashboard', href: '/dashboard' }, { label: 'Brands', href: '/dashboard/clients' }, { label: 'Brand hub', href: `/dashboard/${clientId}` }, { label: 'Listening' }]} />
        </div>
        <div className="rounded-2xl border border-amber-200 bg-amber-50/90 p-8 text-center shadow-sm">
          <div className="inline-flex h-14 w-14 items-center justify-center rounded-full bg-amber-100 text-amber-700 mb-4">
            <svg className="h-7 w-7" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
            </svg>
          </div>
          <h1 className="text-xl font-semibold text-slate-900 mb-2">Social Listening is locked</h1>
          <p className="text-slate-600 mb-6">Social Listening is available on the Team and Enterprise plans.</p>
          <div className="flex items-center justify-center gap-3">
            <Link href={`/dashboard/${clientId}`} className="inline-flex items-center justify-center rounded-xl border border-slate-200 px-5 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50">
              Brand hub
            </Link>
            <Link href="/dashboard/usage" className="inline-flex items-center justify-center rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-indigo-700">
              View plans & usage
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const tabIcons: Record<string, string> = {
    overview: "M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z",
    feed: "M19 20H5a2 2 0 01-2-2V6a2 2 0 012-2h10a2 2 0 012 2v1m2 13a2 2 0 01-2-2V7m2 13a2 2 0 002-2V9a2 2 0 00-2-2h-2m-4-3H9M7 16h6M7 8h6v4H7V8z",
    competitors: "M13 7h8m0 0v8m0-8l-8 8-4-4-6 6",
    crisis: "M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L4.082 16.5c-.77.833.192 2.5 1.732 2.5z",
    keywords: "M7 20l4-16m2 16l4-16M6 9h14M4 15h14",
  };

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 space-y-6">
      <div className="space-y-3">
        <Breadcrumb items={[{ label: 'Dashboard', href: '/dashboard' }, { label: 'Brands', href: '/dashboard/clients' }, { label: 'Brand hub', href: `/dashboard/${clientId}` }, { label: 'Listening' }]} />
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-500 text-white shadow-md shadow-indigo-500/25 shrink-0 mt-0.5">
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" /></svg>
            </span>
            <div>
              <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Social Listening</h1>
              <p className="text-sm text-slate-500 mt-0.5">Mentions, sentiment, and alerts for this brand (last 30 days).</p>
            </div>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap gap-1 bg-slate-100/80 p-1 rounded-xl">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium rounded-lg transition-all ${
              tab === t.id ? "bg-white text-indigo-700 shadow-sm ring-1 ring-slate-200/80" : "text-slate-500 hover:text-slate-800 hover:bg-white/50"
            }`}
          >
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d={tabIcons[t.id] ?? ""} /></svg>
            {t.label}
          </button>
        ))}
      </div>

      {tab === "overview" && (
        <div className="space-y-6">
          {loading && !stats ? (
            <p className="text-slate-500 text-sm">Loading…</p>
          ) : stats ? (
            <>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {[
                  { label: "Total mentions", value: String(stats.totalMentions), sub: "30 days", icon: "M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9", valColor: "text-slate-900", iconBg: "from-slate-100 to-slate-200", iconColor: "text-slate-600" },
                  { label: "Positive", value: `${sentimentPct.pos}%`, icon: "M14.828 14.828a4 4 0 01-5.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z", valColor: "text-emerald-700", iconBg: "from-emerald-50 to-emerald-100", iconColor: "text-emerald-600" },
                  { label: "Neutral", value: `${sentimentPct.neu}%`, icon: "M8 12h.01M12 12h.01M16 12h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z", valColor: "text-slate-700", iconBg: "from-slate-50 to-slate-100", iconColor: "text-slate-500" },
                  { label: "Negative", value: `${sentimentPct.neg}%`, icon: "M9.172 16.172a4 4 0 015.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z", valColor: "text-rose-700", iconBg: "from-rose-50 to-rose-100", iconColor: "text-rose-600" },
                ].map((card) => (
                  <div key={card.label} className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm hover:shadow-md hover:border-slate-300/80 transition-all group">
                    <div className="flex items-center justify-between mb-3">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">{card.label}</p>
                      <span className={`flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br ${card.iconBg} ${card.iconColor} group-hover:scale-110 transition-transform`}>
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}><path strokeLinecap="round" strokeLinejoin="round" d={card.icon} /></svg>
                      </span>
                    </div>
                    <p className={`text-3xl font-extrabold ${card.valColor} tabular-nums`}>{card.value}</p>
                    {card.sub && <p className="text-xs text-slate-400 mt-1">{card.sub}</p>}
                  </div>
                ))}
              </div>

              <div className="grid lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                  <h3 className="text-sm font-semibold text-slate-900 mb-4">Sentiment trend</h3>
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={stackedDaily}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                        <XAxis dataKey="date" tick={{ fontSize: 11 }} stroke="#94a3b8" />
                        <YAxis tick={{ fontSize: 11 }} stroke="#94a3b8" />
                        <Tooltip contentStyle={{ borderRadius: "12px", border: "1px solid #e2e8f0" }} />
                        <Area type="monotone" dataKey="positive" stackId="1" stroke="#10b981" fill="#34d399" fillOpacity={0.35} name="Positive" />
                        <Area type="monotone" dataKey="neutral" stackId="1" stroke="#64748b" fill="#94a3b8" fillOpacity={0.35} name="Neutral" />
                        <Area type="monotone" dataKey="negative" stackId="1" stroke="#ef4444" fill="#f87171" fillOpacity={0.35} name="Negative" />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </div>
                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
                  <h3 className="text-sm font-semibold text-slate-900">Avg. sentiment</h3>
                  {avgBadge && (
                    <span className={`inline-flex items-center rounded-full px-3 py-1 text-sm font-semibold ring-1 ${avgBadge.cls}`}>
                      {avgBadge.pct}/100
                    </span>
                  )}
                  <p className="text-xs text-slate-500">Based on mention-level scores (−1 to +1), shown as 0–100.</p>
                  <h3 className="text-sm font-semibold text-slate-900 pt-2">Sources</h3>
                  <div className="space-y-3">
                    {Object.entries(stats.sourceBreakdown).map(([k, v]) => {
                      const max = Math.max(1, ...Object.values(stats.sourceBreakdown));
                      const w = Math.round((v / max) * 100);
                      return (
                        <div key={k}>
                          <div className="flex justify-between text-xs text-slate-600 mb-1 capitalize">
                            <span>{k}</span>
                            <span className="tabular-nums">{v}</span>
                          </div>
                          <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                            <div className="h-full rounded-full bg-indigo-500" style={{ width: `${w}%` }} />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </>
          ) : null}
        </div>
      )}

      {tab === "feed" && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-3 items-end rounded-2xl border border-slate-200 bg-slate-50/80 p-4">
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">Source</label>
              <select
                value={sourceFilter}
                onChange={(e) => setSourceFilter(e.target.value)}
                className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
              >
                <option value="">All</option>
                <option value="twitter">Twitter</option>
                <option value="reddit">Reddit</option>
                <option value="news">News</option>
                <option value="web">Web</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">Sentiment</label>
              <select
                value={sentimentFilter}
                onChange={(e) => setSentimentFilter(e.target.value)}
                className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
              >
                <option value="">All</option>
                <option value="positive">Positive</option>
                <option value="neutral">Neutral</option>
                <option value="negative">Negative</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">From</label>
              <input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className="rounded-lg border border-slate-200 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">To</label>
              <input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} className="rounded-lg border border-slate-200 px-3 py-2 text-sm" />
            </div>
            <button
              type="button"
              onClick={() => loadFeed(1, false)}
              className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
            >
              Apply
            </button>
          </div>
          <div className="space-y-3 max-h-[70vh] overflow-y-auto pr-1">
            {!feedLoading && feed.items.length === 0 ? (
              <EmptyState
                embedded
                title="Nothing in your feed yet"
                description="Broaden filters or check back as new mentions arrive."
              />
            ) : (
              (feed.items as Array<Record<string, unknown>>).map((m) => {
              const id = String(m.id ?? "");
              const source = String(m.source ?? "web");
              const title = String(m.title ?? "").slice(0, 200) || "(No title)";
              const snippet = String(m.snippet ?? "").slice(0, 280);
              const author = String(m.authorHandle ?? m.author ?? "").trim();
              const publishedAt = String(m.publishedAt ?? "");
              const sentiment = String(m.sentiment ?? "neutral");
              const url = m.url ? String(m.url) : null;
              return (
                <div key={id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm flex gap-3">
                  <div className="shrink-0 pt-0.5">
                    <SourceIcon source={source} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 mb-1">
                      <h4 className="font-semibold text-slate-900 text-sm">{title}</h4>
                      <span className={`text-[10px] font-semibold uppercase px-2 py-0.5 rounded-full ring-1 ${sentimentBadgeClass(sentiment)}`}>{sentiment}</span>
                    </div>
                    <p className="text-sm text-slate-600 line-clamp-3">{snippet}</p>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-2 text-xs text-slate-500">
                      {author && <span>@{author}</span>}
                      <span>{formatRelative(publishedAt)}</span>
                      {url && (
                        <a href={url} target="_blank" rel="noopener noreferrer" className="text-indigo-600 hover:underline">
                          Open original
                        </a>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
            )}
          </div>
          {feedLoading && <p className="text-sm text-slate-500">Loading…</p>}
          {feed.items.length < feed.total && (
            <button
              type="button"
              disabled={feedLoading}
              onClick={() => loadFeed(feed.page + 1, true)}
              className="w-full py-3 rounded-xl border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              Load more
            </button>
          )}
        </div>
      )}

      {tab === "competitors" && (
        <div className="space-y-6">
          {competitiveChart.length > 0 && (
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm h-80">
              <h3 className="text-sm font-semibold text-slate-900 mb-4">Mentions (30d)</h3>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={competitiveChart} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} stroke="#64748b" />
                  <YAxis tick={{ fontSize: 11 }} stroke="#64748b" />
                  <Tooltip />
                  <Bar dataKey="you" fill="#4f46e5" name="Your brand" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="them" fill="#64748b" name="Competitor" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
          <div className="rounded-2xl border border-slate-200 overflow-hidden bg-white shadow-sm">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-left text-xs font-semibold uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Name</th>
                  <th className="px-4 py-3 tabular-nums">Their mentions</th>
                  <th className="px-4 py-3 tabular-nums">Your mentions</th>
                  <th className="px-4 py-3 tabular-nums">Ratio (them/you)</th>
                </tr>
              </thead>
              <tbody>
                {competitive.map((row) => {
                  const ratio = row.clientMentionCount > 0 ? (row.mentionCount / row.clientMentionCount).toFixed(2) : "—";
                  return (
                    <tr key={row.name} className="border-t border-slate-100">
                      <td className="px-4 py-3 font-medium text-slate-900">{row.name}</td>
                      <td className="px-4 py-3 tabular-nums">{row.mentionCount}</td>
                      <td className="px-4 py-3 tabular-nums">{row.clientMentionCount}</td>
                      <td className="px-4 py-3 tabular-nums text-slate-600">{ratio}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === "crisis" && (
        <div className="space-y-4">
          {crisis.length === 0 ? (
            <p className="text-slate-500 text-sm">No crisis alerts.</p>
          ) : (
            crisis.map((a) => (
              <div key={a.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2 mb-2">
                    <span
                      className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${
                        a.severity === "critical" ? "bg-rose-100 text-rose-800" : "bg-amber-100 text-amber-900"
                      }`}
                    >
                      {a.severity}
                    </span>
                    <h4 className="font-semibold text-slate-900">{a.title}</h4>
                  </div>
                  <p className="text-sm text-slate-600">{a.description}</p>
                  <p className="text-xs text-slate-400 mt-2">
                    {a.mentionCount} mentions · {new Date(a.createdAt).toLocaleString()}
                    {a.resolvedAt && ` · Resolved ${new Date(a.resolvedAt).toLocaleString()}`}
                  </p>
                </div>
                {!a.resolvedAt && (
                  <button
                    type="button"
                    onClick={() => resolveCrisis(a.id)}
                    className="shrink-0 rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                  >
                    Resolve
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {tab === "keywords" && (
        <div className="space-y-6">
          <p className="text-sm text-slate-600">
            <span className="font-semibold text-slate-900">{keywords.length}</span> of {MAX_KEYWORDS} keywords used
          </p>
          <div className="flex flex-wrap gap-2 items-end rounded-2xl border border-slate-200 bg-slate-50/80 p-4">
            <div className="flex-1 min-w-[200px]">
              <label className="block text-xs font-medium text-slate-500 mb-1">Keyword</label>
              <input
                value={newKw}
                onChange={(e) => setNewKw(e.target.value)}
                placeholder="e.g. brand name or #hashtag"
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">Type</label>
              <select
                value={newKwType}
                onChange={(e) => setNewKwType(e.target.value as (typeof KEYWORD_TYPES)[number])}
                className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
              >
                {KEYWORD_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="button"
              onClick={addKeyword}
              disabled={keywords.length >= MAX_KEYWORDS}
              className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              Add
            </button>
          </div>
          <ul className="space-y-2">
            {keywords.map((k) => {
              const typeClass =
                k.type === "brand"
                  ? "bg-indigo-100 text-indigo-800"
                  : k.type === "hashtag"
                    ? "bg-violet-100 text-violet-800"
                    : k.type === "competitor"
                      ? "bg-amber-100 text-amber-900"
                      : "bg-slate-100 text-slate-700";
              return (
                <li key={k.id} className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3">
                  <span className="font-medium text-slate-900">{k.keyword}</span>
                  <div className="flex items-center gap-2">
                    <span className={`text-[10px] font-semibold uppercase px-2 py-0.5 rounded-full ${typeClass}`}>{k.type}</span>
                    <button type="button" onClick={() => removeKeyword(k.id)} className="text-sm text-rose-600 hover:underline">
                      Remove
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
