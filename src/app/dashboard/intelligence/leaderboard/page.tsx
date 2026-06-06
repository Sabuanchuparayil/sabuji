"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { notify } from "@/lib/notify";
import { useDashboardFetch } from "@/app/dashboard/DashboardTokenProvider";
import { useFeatures } from "@/app/dashboard/FeaturesProvider";
import { MARKET_OPTIONS } from "@/lib/client-market";

type Entry = {
  rank: number;
  agencyId: string;
  clientId: string;
  displayName: string;
  industry: string;
  market: string;
  score: number;
};

export default function LeaderboardPage() {
  const apiFetch = useDashboardFetch();
  const features = useFeatures();
  const locked = features.loaded && !features.trend_intelligence;

  const [industry, setIndustry] = useState("");
  const [market, setMarket] = useState("");
  const [industries, setIndustries] = useState<Array<{ industry: string; sampleSize: number; latestMonth: string }>>([]);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [totalEntries, setTotalEntries] = useState(0);
  const [myAgencyId, setMyAgencyId] = useState<string | null | undefined>(undefined);
  const [optedIn, setOptedIn] = useState(false);
  const [myRank, setMyRank] = useState<
    Array<{ clientId: string; businessName: string; score: number; industryRank: number; industryTotal: number }>
  >([]);
  const [loading, setLoading] = useState(true);
  const [savingOpt, setSavingOpt] = useState(false);

  useEffect(() => {
    if (locked) return;
    apiFetch("/api/admin/benchmarks/industries")
      .then((r) => (r.ok ? r.json() : []))
      .then((d) => setIndustries(Array.isArray(d) ? d : []))
      .catch(() => setIndustries([]));
  }, [apiFetch, locked]);

  useEffect(() => {
    if (locked) return;
    apiFetch("/api/agency/me")
      .then((r) => (r.ok ? r.json() : null))
      .then((me: { agency?: { id?: string } | null }) => {
        setMyAgencyId(me?.agency?.id ?? null);
      })
      .catch(() => setMyAgencyId(null));
  }, [apiFetch, locked]);

  const loadOptIn = useCallback(async () => {
    const r = await apiFetch("/api/admin/leaderboard/opt-in");
    if (r.ok) {
      const d = await r.json();
      setOptedIn(!!d.optedIn);
    }
  }, [apiFetch]);

  const loadBoard = useCallback(async () => {
    const q = new URLSearchParams();
    if (industry) q.set("industry", industry);
    if (market) q.set("market", market);
    q.set("limit", "100");
    const r = await apiFetch(`/api/admin/leaderboard?${q.toString()}`);
    if (!r.ok) {
      notify.error("Could not load leaderboard");
      return;
    }
    const d = await r.json();
    setEntries(Array.isArray(d.entries) ? d.entries : []);
    setTotalEntries(typeof d.totalEntries === "number" ? d.totalEntries : 0);
  }, [apiFetch, industry, market]);

  const loadMyRank = useCallback(async () => {
    const r = await apiFetch("/api/admin/leaderboard/my-rank");
    if (!r.ok) return;
    const d = await r.json();
    setMyRank(Array.isArray(d.clients) ? d.clients : []);
  }, [apiFetch]);

  useEffect(() => {
    if (locked || myAgencyId === undefined) return;
    let cancelled = false;
    (async () => {
      setLoading(true);
      if (myAgencyId) await loadOptIn();
      const q = new URLSearchParams();
      q.set("limit", "100");
      const r = await apiFetch(`/api/admin/leaderboard?${q.toString()}`);
      if (r.ok) {
        const d = await r.json();
        if (!cancelled) {
          setEntries(Array.isArray(d.entries) ? d.entries : []);
          setTotalEntries(typeof d.totalEntries === "number" ? d.totalEntries : 0);
        }
      }
      if (myAgencyId) await loadMyRank();
      if (!cancelled) setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [locked, myAgencyId, apiFetch, loadOptIn, loadMyRank]);

  const toggleOpt = async () => {
    setSavingOpt(true);
    try {
      if (optedIn) {
        const r = await apiFetch("/api/admin/leaderboard/opt-out", { method: "DELETE" });
        if (!r.ok) {
          notify.error("Could not opt out");
          return;
        }
        setOptedIn(false);
        notify.success("Opted out of leaderboard");
      } else {
        const r = await apiFetch("/api/admin/leaderboard/opt-in", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: "{}",
        });
        if (!r.ok) {
          const e = await r.json().catch(() => ({}));
          notify.error(typeof e.error === "string" ? e.error : "Could not opt in");
          return;
        }
        setOptedIn(true);
        notify.success("Opted in to leaderboard");
      }
      loadBoard();
    } finally {
      setSavingOpt(false);
    }
  };

  if (locked) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-12">
        <div className="rounded-2xl border border-amber-200 bg-amber-50/90 p-8 text-center shadow-sm">
          <div className="inline-flex h-14 w-14 items-center justify-center rounded-full bg-amber-100 text-amber-700 mb-4">
            <svg className="h-7 w-7" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
            </svg>
          </div>
          <h1 className="text-xl font-semibold text-slate-900 mb-2">Leaderboard is locked</h1>
          <p className="text-slate-600 mb-6">Pulse leaderboard uses trend intelligence. Upgrade to access.</p>
          <Link href="/dashboard/usage" className="inline-flex rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-indigo-700">
            View plans
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 py-8 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Pulse leaderboard</h1>
          <p className="text-sm text-slate-500 mt-1">Opted-in agencies · anonymized display names</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {myAgencyId && (
            <button
              type="button"
              onClick={toggleOpt}
              disabled={savingOpt}
              className={`rounded-xl px-4 py-2 text-sm font-medium transition-colors ${
                optedIn ? "border border-slate-200 bg-white text-slate-800 hover:bg-slate-50" : "bg-indigo-600 text-white hover:bg-indigo-700"
              }`}
            >
              {savingOpt ? "…" : optedIn ? "Opt out" : "Opt in"}
            </button>
          )}
          <Link href="/dashboard/intelligence" className="text-sm text-indigo-600 hover:underline">
            ← Market Intelligence
          </Link>
        </div>
      </div>

      <div className="flex flex-wrap gap-4 items-end">
        <div>
          <label className="block text-xs font-medium text-slate-500 mb-1">Industry</label>
          <select
            value={industry}
            onChange={(e) => setIndustry(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm min-w-[180px]"
          >
            <option value="">All</option>
            {industries.map((i) => (
              <option key={i.industry} value={i.industry}>
                {i.industry} ({i.sampleSize})
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-500 mb-1">Market</label>
          <select
            value={market}
            onChange={(e) => setMarket(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm min-w-[140px]"
          >
            <option value="">All</option>
            {MARKET_OPTIONS.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
        </div>
        <button
          type="button"
          onClick={() => loadBoard()}
          className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
        >
          Apply filters
        </button>
      </div>

      {loading ? (
        <p className="text-slate-500 text-sm">Loading…</p>
      ) : (
        <>
          <div className="rounded-2xl border border-slate-200 overflow-hidden bg-white shadow-sm">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-left text-xs font-semibold uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Rank</th>
                  <th className="px-4 py-3">Display name</th>
                  <th className="px-4 py-3">Industry</th>
                  <th className="px-4 py-3">Score</th>
                </tr>
              </thead>
              <tbody>
                {entries.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-4 py-8 text-center text-slate-500">
                      No entries yet — agencies can opt in to appear here.
                    </td>
                  </tr>
                ) : (
                  entries.map((e) => {
                    const mine = myAgencyId && e.agencyId === myAgencyId;
                    return (
                      <tr key={`${e.rank}-${e.clientId}`} className={mine ? "bg-indigo-50/80 border-l-4 border-indigo-500" : "border-t border-slate-100"}>
                        <td className="px-4 py-3 tabular-nums font-medium text-slate-700">#{e.rank}</td>
                        <td className="px-4 py-3 font-medium text-slate-900">{e.displayName || "Anonymous Brand"}</td>
                        <td className="px-4 py-3 text-slate-600">{e.industry}</td>
                        <td className="px-4 py-3 tabular-nums font-semibold text-slate-900">{e.score}</td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
          <p className="text-xs text-slate-400">Showing {entries.length} of {totalEntries} entries (filtered).</p>

          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="text-lg font-semibold text-slate-900 mb-4">Your rank</h2>
            {myRank.length === 0 ? (
              <p className="text-sm text-slate-500">No scored brands found for your agency.</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {myRank.map((r) => (
                  <li key={r.clientId} className="py-3 flex flex-wrap justify-between gap-2 text-sm">
                    <span className="font-medium text-slate-900">{r.businessName}</span>
                    <span className="text-slate-600">
                      Score <strong className="text-slate-900 tabular-nums">{r.score}</strong> · Industry rank{" "}
                      <strong>
                        {r.industryRank}/{r.industryTotal}
                      </strong>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  );
}
