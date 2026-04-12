"use client";

import { useCallback, useEffect, useState } from "react";
import { useDashboardFetch } from "../DashboardTokenProvider";
import { useWhiteLabel } from "@/components/providers/WhiteLabelProvider";

interface ReferralSummary {
  code: string;
  totalReferrals: number;
  pendingReferrals: number;
  completedReferrals: number;
  totalEarnings: number;
}

interface Referral {
  id: string;
  referredAgencyName?: string | null;
  status: string;
  reward?: number;
  createdAt: string;
  completedAt?: string | null;
  referralCode?: string;
  source?: string;
}

export default function ReferralsPage() {
  const { brandLabel } = useWhiteLabel();
  const authFetch = useDashboardFetch();
  const [summary, setSummary] = useState<ReferralSummary | null>(null);
  const [referrals, setReferrals] = useState<Referral[]>([]);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);
  const [accessDenied, setAccessDenied] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);

  const fetchWithRetry = useCallback(async (url: string, retries = 1): Promise<Response> => {
    const res = await authFetch(url);
    if ((res.status === 502 || res.status === 503) && retries > 0) {
      await new Promise((r) => setTimeout(r, 1500));
      return fetchWithRetry(url, retries - 1);
    }
    return res;
  }, [authFetch]);

  const load = useCallback(async () => {
    setLoading(true);
    setAccessDenied(false);
    setFetchError(null);
    try {
      const [summaryRes, codeRes, listRes] = await Promise.all([
        fetchWithRetry("/api/referrals/summary"),
        fetchWithRetry("/api/referrals/code"),
        fetchWithRetry("/api/referrals"),
      ]);
      if (summaryRes.status === 403 || codeRes.status === 403 || listRes.status === 403) {
        setAccessDenied(true);
        return;
      }

      const issues: string[] = [];
      let mergedSummary: ReferralSummary | null = null;
      const isServiceDown = (status: number) => status === 502 || status === 503;

      if (summaryRes.ok) {
        const data = await summaryRes.json();
        mergedSummary = {
          code: data.referralCode ?? data.code ?? "",
          totalReferrals: data.totalReferrals ?? 0,
          pendingReferrals: data.pending ?? data.pendingReferrals ?? 0,
          completedReferrals: (data.converted ?? 0) + (data.paid ?? 0),
          totalEarnings: (data.paidCommission ?? 0) + (data.pendingCommission ?? 0),
        };
      } else {
        issues.push(isServiceDown(summaryRes.status) ? "Summary service unavailable" : `Summary (${summaryRes.status})`);
      }

      if (codeRes.ok) {
        const data = await codeRes.json();
        const code = data.referralCode ?? data.code ?? "";
        mergedSummary = mergedSummary
          ? { ...mergedSummary, code: code || mergedSummary.code }
          : {
              code,
              totalReferrals: 0,
              pendingReferrals: 0,
              completedReferrals: 0,
              totalEarnings: 0,
            };
      } else {
        issues.push(isServiceDown(codeRes.status) ? "Referral code unavailable" : `Referral code (${codeRes.status})`);
      }

      setSummary(mergedSummary);

      if (listRes.ok) {
        const data = await listRes.json();
        setReferrals(Array.isArray(data) ? data : data.referrals ?? []);
      } else {
        issues.push(isServiceDown(listRes.status) ? "History unavailable" : `History (${listRes.status})`);
        setReferrals([]);
      }

      if (issues.length > 0) {
        setFetchError(
          `${issues.join(" · ")}. The server may still be starting up — try refreshing in a moment.`
        );
      }
    } catch {
      setFetchError("Network error while loading referrals. Check your connection and try again.");
      setReferrals([]);
    } finally {
      setLoading(false);
    }
  }, [fetchWithRetry]);

  useEffect(() => {
    void load();
  }, [load]);

  const copyCode = () => {
    if (summary?.code) {
      const url = `${window.location.origin}/auth/signup?ref=${summary.code}`;
      navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const statusBadge = (status: string) => {
    if (status === "completed" || status === "converted") return "bg-emerald-50 text-emerald-700";
    if (status === "paid") return "bg-blue-50 text-blue-700";
    if (status === "pending") return "bg-amber-50 text-amber-700";
    if (status === "expired") return "bg-red-50 text-red-700";
    return "bg-slate-100 text-slate-600";
  };

  if (loading) {
    return (
      <div className="p-6 md:p-8 max-w-4xl mx-auto">
        <div className="animate-pulse space-y-4">
          <div className="h-8 bg-slate-200 rounded w-48" />
          <div className="h-4 bg-slate-100 rounded w-64" />
          <div className="grid grid-cols-4 gap-4">
            {[1, 2, 3, 4].map((i) => <div key={i} className="h-20 bg-slate-100 rounded-xl" />)}
          </div>
        </div>
      </div>
    );
  }

  if (accessDenied) {
    return (
      <div className="p-6 md:p-8 max-w-4xl mx-auto">
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-slate-900">Referral Program</h1>
          <p className="text-sm text-slate-500 mt-1">Invite other agencies and earn rewards when they join</p>
        </div>
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-6 text-amber-800">
          <p className="font-medium">Referrals are for partner agency accounts</p>
          <p className="text-sm mt-1">
            This page shows your agency&apos;s referral link and performance. Platform admins don&apos;t have an agency referral program. If you&apos;re a partner, ensure you&apos;re signed in with an agency account.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 md:p-8 max-w-4xl mx-auto">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-slate-900">Referral Program</h1>
        <p className="text-sm text-slate-500 mt-1">
          Invite other agencies and earn rewards when they join
        </p>
      </div>

      {/* Always show invite area so partners always see how to refer—even when APIs return 502 */}
      <div className="rounded-2xl border-2 border-dashed border-indigo-200 bg-gradient-to-br from-indigo-50/90 via-white to-violet-50/80 p-5 sm:p-6 mb-6 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 mb-4">
          <div className="flex items-center gap-2">
            <div className="w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-md shrink-0">
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M18 9v3m0 0v3m0-3h3m-3 0h-3m-2-5a4 4 0 11-8 0 4 4 0 018 0zM3 20a6 6 0 0112 0v1H3v-1z" />
              </svg>
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">Invite an agency</h2>
              <p className="text-xs text-slate-600 mt-0.5">Share your link—when they sign up, it counts toward your referrals below.</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void load()}
            className="text-xs font-semibold text-indigo-700 bg-white border border-indigo-200 px-3 py-2 rounded-lg hover:bg-indigo-50 transition-colors shrink-0 self-start"
          >
            Refresh link
          </button>
        </div>

        {fetchError && (
          <div className="mb-4 text-xs text-rose-800 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2">
            {fetchError}
          </div>
        )}

        {summary?.code ? (
          <div>
            <p className="text-xs font-semibold text-indigo-800 uppercase tracking-wide mb-2">Your referral link</p>
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
              <code className="flex-1 bg-white px-3 py-2.5 rounded-xl border border-indigo-200 text-sm text-indigo-900 break-all">
                {typeof window !== "undefined"
                  ? `${window.location.origin}/auth/signup?ref=${summary.code}`
                  : `/auth/signup?ref=${summary.code}`}
              </code>
              <div className="flex gap-2 shrink-0">
                <button
                  type="button"
                  onClick={copyCode}
                  title="Copy link"
                  className="flex-1 sm:flex-none p-2.5 bg-indigo-600 text-white rounded-xl hover:bg-indigo-700 transition-colors flex items-center justify-center gap-2 text-sm font-medium"
                >
                  {copied ? (
                    <>
                      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>
                      Copied
                    </>
                  ) : (
                    <>
                      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" /></svg>
                      Copy
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const url = `${window.location.origin}/auth/signup?ref=${summary.code}`;
                    if (navigator.share) {
                      void navigator.share({
                        title: `Join ${brandLabel}`,
                        text: `Sign up for ${brandLabel} with my referral link!`,
                        url,
                      });
                    } else {
                      window.open(
                        `mailto:?subject=${encodeURIComponent(`Join ${brandLabel}`)}&body=${encodeURIComponent(`Sign up with my referral link: ${url}`)}`,
                        "_blank"
                      );
                    }
                  }}
                  title="Share"
                  className="p-2.5 bg-violet-600 text-white rounded-xl hover:bg-violet-700 transition-colors"
                >
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z" /></svg>
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="rounded-xl border border-slate-200 bg-white/80 px-4 py-4 text-sm text-slate-600">
            <p className="font-medium text-slate-800 mb-1">Referral link loading...</p>
            <p className="text-xs leading-relaxed">
              We couldn&apos;t fetch your referral code right now. This usually resolves in a few moments. Click <strong>Refresh link</strong> above to try again.
            </p>
          </div>
        )}
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        <div className="bg-white rounded-xl border border-slate-200 p-4 text-center">
          <div className="text-2xl font-bold text-slate-900">{summary?.totalReferrals ?? 0}</div>
          <div className="text-xs text-slate-500 mt-1">Total Referrals</div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4 text-center">
          <div className="text-2xl font-bold text-amber-600">{summary?.pendingReferrals ?? 0}</div>
          <div className="text-xs text-slate-500 mt-1">Pending</div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4 text-center">
          <div className="text-2xl font-bold text-emerald-600">{summary?.completedReferrals ?? 0}</div>
          <div className="text-xs text-slate-500 mt-1">Completed</div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4 text-center">
          <div className="text-2xl font-bold text-indigo-600">${summary?.totalEarnings ?? 0}</div>
          <div className="text-xs text-slate-500 mt-1">Total Earnings</div>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-100">
          <h3 className="font-semibold text-slate-900 text-sm">Referral History</h3>
        </div>
        {referrals.length === 0 ? (
          <div className="p-8 text-center text-slate-500">
            No referrals yet. Share your link to get started!
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {referrals.map((r) => (
              <div key={r.id} className="px-4 py-3 flex items-center gap-3">
                <div className={`w-2 h-2 rounded-full shrink-0 ${
                  r.status === "completed" || r.status === "converted" ? "bg-emerald-500" :
                  r.status === "paid" ? "bg-blue-500" :
                  r.status === "pending" ? "bg-amber-500" : "bg-slate-400"
                }`} />
                <div className="flex-1 min-w-0">
                  <p className="text-sm text-slate-900">
                    {r.referredAgencyName || "Pending signup"}
                  </p>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Referred {new Date(r.createdAt).toLocaleDateString()}
                    {r.completedAt && ` · Completed ${new Date(r.completedAt).toLocaleDateString()}`}
                  </p>
                </div>
                {r.reward != null && r.reward > 0 && (
                  <span className="text-sm font-medium text-emerald-600">${r.reward}</span>
                )}
                <span className={`px-2 py-0.5 text-xs rounded-full ${statusBadge(r.status)}`}>
                  {r.status}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
