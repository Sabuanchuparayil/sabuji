"use client";

import { useEffect, useState } from "react";
import { useDashboardFetch } from "../DashboardTokenProvider";

interface ReferralSummary {
  code: string;
  totalReferrals: number;
  pendingReferrals: number;
  completedReferrals: number;
  totalEarnings: number;
}

interface Referral {
  id: string;
  referredEmail?: string;
  referredAgencyName?: string;
  status: string;
  reward?: number;
  createdAt: string;
  completedAt?: string | null;
}

export default function ReferralsPage() {
  const authFetch = useDashboardFetch();
  const [summary, setSummary] = useState<ReferralSummary | null>(null);
  const [referrals, setReferrals] = useState<Referral[]>([]);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);
  const [accessDenied, setAccessDenied] = useState(false);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      setAccessDenied(false);
      try {
        const [summaryRes, codeRes, listRes] = await Promise.all([
          authFetch("/api/referrals/summary"),
          authFetch("/api/referrals/code"),
          authFetch("/api/referrals"),
        ]);
        if (summaryRes.status === 403 || codeRes.status === 403 || listRes.status === 403) {
          setAccessDenied(true);
          setLoading(false);
          return;
        }
        let mergedSummary: ReferralSummary | null = null;
        if (summaryRes.ok) {
          const data = await summaryRes.json();
          mergedSummary = {
            code: data.referralCode ?? data.code ?? "",
            totalReferrals: data.totalReferrals ?? 0,
            pendingReferrals: data.pending ?? data.pendingReferrals ?? 0,
            completedReferrals: (data.converted ?? 0) + (data.paid ?? 0),
            totalEarnings: (data.paidCommission ?? 0) + (data.pendingCommission ?? 0),
          };
        }
        if (codeRes.ok && !mergedSummary?.code) {
          const data = await codeRes.json();
          const code = data.referralCode ?? data.code ?? "";
          mergedSummary = mergedSummary ? { ...mergedSummary, code } : {
            code,
            totalReferrals: 0,
            pendingReferrals: 0,
            completedReferrals: 0,
            totalEarnings: 0,
          };
        }
        if (mergedSummary) setSummary(mergedSummary);
        if (listRes.ok) {
          const data = await listRes.json();
          setReferrals(Array.isArray(data) ? data : data.referrals ?? []);
        }
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const copyCode = () => {
    if (summary?.code) {
      const url = `${window.location.origin}/auth/signup?ref=${summary.code}`;
      navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const statusBadge = (status: string) => {
    if (status === "completed") return "bg-emerald-50 text-emerald-700";
    if (status === "pending") return "bg-amber-50 text-amber-700";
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

      {summary?.code && (
        <div className="bg-gradient-to-r from-indigo-50 to-violet-50 rounded-xl border border-indigo-200 p-5 mb-6">
          <p className="text-sm font-medium text-indigo-900 mb-2">Your Referral Link</p>
          <div className="flex items-center gap-3">
            <code className="flex-1 bg-white px-3 py-2 rounded-lg border border-indigo-200 text-sm text-indigo-800 truncate">
              {typeof window !== "undefined"
                ? `${window.location.origin}/auth/signup?ref=${summary.code}`
                : `/auth/signup?ref=${summary.code}`}
            </code>
            <button
              onClick={copyCode}
              className="px-4 py-2 bg-indigo-600 text-white text-sm font-medium rounded-lg hover:bg-indigo-700 transition-colors shrink-0"
            >
              {copied ? "Copied!" : "Copy"}
            </button>
          </div>
        </div>
      )}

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
                  r.status === "completed" ? "bg-emerald-500" :
                  r.status === "pending" ? "bg-amber-500" : "bg-slate-400"
                }`} />
                <div className="flex-1 min-w-0">
                  <p className="text-sm text-slate-900">
                    {r.referredAgencyName || r.referredEmail || "Anonymous"}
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
