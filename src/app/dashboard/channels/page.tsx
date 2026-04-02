"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useDashboardFetch } from "@/app/dashboard/DashboardTokenProvider";

interface Connection {
  id: string;
  clientId: string;
  platform: string;
  accountName: string;
  accountHandle: string;
  platformUserId: string;
  isActive: boolean;
  scopes: string[];
  tokenExpiresAt: string | null;
  createdAt: string;
  updatedAt: string;
}

const PLATFORM_META: Record<string, { label: string; color: string; bg: string }> = {
  instagram: { label: "Instagram", color: "text-pink-700", bg: "bg-pink-50 border-pink-200" },
  facebook: { label: "Facebook", color: "text-blue-700", bg: "bg-blue-50 border-blue-200" },
  twitter: { label: "X (Twitter)", color: "text-slate-800", bg: "bg-slate-100 border-slate-300" },
  tiktok: { label: "TikTok", color: "text-slate-900", bg: "bg-slate-50 border-slate-200" },
  linkedin: { label: "LinkedIn", color: "text-sky-700", bg: "bg-sky-50 border-sky-200" },
  youtube: { label: "YouTube", color: "text-red-700", bg: "bg-red-50 border-red-200" },
  bluesky: { label: "Bluesky", color: "text-blue-600", bg: "bg-blue-50 border-blue-200" },
  whatsapp: { label: "WhatsApp", color: "text-green-700", bg: "bg-green-50 border-green-200" },
  google_business: { label: "Google Business", color: "text-emerald-700", bg: "bg-emerald-50 border-emerald-200" },
  threads: { label: "Threads", color: "text-slate-800", bg: "bg-slate-50 border-slate-200" },
};

function platformLabel(p: string) {
  return PLATFORM_META[p]?.label ?? p.charAt(0).toUpperCase() + p.slice(1);
}

function platformBadgeClasses(p: string) {
  const meta = PLATFORM_META[p];
  return meta ? `${meta.color} ${meta.bg}` : "text-slate-700 bg-slate-100 border-slate-200";
}

function tokenStatus(expiresAt: string | null): { label: string; cls: string } {
  if (!expiresAt) return { label: "Active", cls: "text-emerald-700 bg-emerald-50" };
  const exp = new Date(expiresAt);
  const now = new Date();
  if (exp < now) return { label: "Expired", cls: "text-red-700 bg-red-50" };
  const sevenDays = 7 * 24 * 60 * 60 * 1000;
  if (exp.getTime() - now.getTime() < sevenDays) return { label: "Expiring Soon", cls: "text-amber-700 bg-amber-50" };
  return { label: "Active", cls: "text-emerald-700 bg-emerald-50" };
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

function groupByPlatform(connections: Connection[]) {
  const groups: Record<string, Connection[]> = {};
  for (const c of connections) {
    (groups[c.platform] ??= []).push(c);
  }
  return groups;
}

export default function ChannelsPage() {
  const apiFetch = useDashboardFetch();
  const [connections, setConnections] = useState<Connection[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch("/api/social/connections/workspace");
      if (!res.ok) {
        setError(res.status === 403 ? "You don't have access to view channels." : "Failed to load channels.");
        setConnections([]);
        return;
      }
      const data = await res.json();
      setConnections(Array.isArray(data) ? data : []);
    } catch {
      setError("Network error loading channels.");
      setConnections([]);
    } finally {
      setLoading(false);
    }
  }, [apiFetch]);

  useEffect(() => {
    load();
  }, [load]);

  const grouped = groupByPlatform(connections);
  const platformOrder = Object.keys(PLATFORM_META);
  const sortedPlatforms = Object.keys(grouped).sort(
    (a, b) => (platformOrder.indexOf(a) === -1 ? 999 : platformOrder.indexOf(a)) - (platformOrder.indexOf(b) === -1 ? 999 : platformOrder.indexOf(b))
  );

  const totalActive = connections.length;
  const totalExpired = connections.filter((c) => c.tokenExpiresAt && new Date(c.tokenExpiresAt) < new Date()).length;
  const totalExpiring = connections.filter((c) => {
    if (!c.tokenExpiresAt) return false;
    const exp = new Date(c.tokenExpiresAt);
    const now = new Date();
    return exp > now && exp.getTime() - now.getTime() < 7 * 24 * 60 * 60 * 1000;
  }).length;

  if (loading) {
    return (
      <div className="p-8 flex items-center justify-center min-h-[40vh]">
        <div className="flex items-center gap-3 text-slate-500">
          <svg className="animate-spin h-5 w-5" viewBox="0 0 24 24" fill="none">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
          </svg>
          Loading channels…
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 md:p-8 max-w-6xl mx-auto space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Channels</h1>
          <p className="text-sm text-slate-500 mt-1">Manage your connected social media accounts across all brands.</p>
        </div>
        <Link
          href="/dashboard/clients"
          className="px-4 py-2 text-sm font-medium bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors"
        >
          Connect New Account
        </Link>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-xl p-4 text-sm text-red-700">{error}</div>
      )}

      {!error && connections.length === 0 && (
        <div className="bg-white rounded-xl border border-slate-200 p-12 text-center">
          <div className="mx-auto w-16 h-16 rounded-full bg-indigo-50 flex items-center justify-center mb-4">
            <svg className="w-8 h-8 text-indigo-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
            </svg>
          </div>
          <h2 className="text-lg font-semibold text-slate-900 mb-2">No channels connected yet</h2>
          <p className="text-sm text-slate-500 max-w-md mx-auto mb-6">
            Connect your social media accounts to start managing content, scheduling posts, and tracking performance across all your brands.
          </p>
          <Link
            href="/dashboard/clients"
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
            </svg>
            Connect Your First Account
          </Link>
        </div>
      )}

      {!error && connections.length > 0 && (
        <>
          <div className="grid sm:grid-cols-3 gap-4">
            <div className="bg-white rounded-xl border border-slate-200 p-4">
              <p className="text-xs text-slate-500 uppercase tracking-wide">Connected</p>
              <p className="text-2xl font-semibold text-slate-900 mt-1">{totalActive}</p>
            </div>
            <div className="bg-white rounded-xl border border-slate-200 p-4">
              <p className="text-xs text-slate-500 uppercase tracking-wide">Expiring Soon</p>
              <p className={`text-2xl font-semibold mt-1 ${totalExpiring > 0 ? "text-amber-600" : "text-slate-900"}`}>{totalExpiring}</p>
            </div>
            <div className="bg-white rounded-xl border border-slate-200 p-4">
              <p className="text-xs text-slate-500 uppercase tracking-wide">Expired</p>
              <p className={`text-2xl font-semibold mt-1 ${totalExpired > 0 ? "text-red-600" : "text-slate-900"}`}>{totalExpired}</p>
            </div>
          </div>

          {sortedPlatforms.map((platform) => (
            <div key={platform}>
              <div className="flex items-center gap-2 mb-3">
                <span className={`text-xs font-medium px-2.5 py-1 rounded-full border ${platformBadgeClasses(platform)}`}>
                  {platformLabel(platform)}
                </span>
                <span className="text-xs text-slate-400">{grouped[platform].length} account{grouped[platform].length !== 1 ? "s" : ""}</span>
              </div>
              <div className="bg-white rounded-xl border border-slate-200 divide-y divide-slate-100 mb-4">
                {grouped[platform].map((conn) => {
                  const status = tokenStatus(conn.tokenExpiresAt);
                  return (
                    <div key={conn.id} className="flex flex-wrap items-center justify-between gap-4 px-4 py-3">
                      <div className="min-w-0 flex-1">
                        <p className="font-medium text-slate-900 truncate">{conn.accountName}</p>
                        <p className="text-xs text-slate-500 truncate">
                          {conn.accountHandle && conn.accountHandle !== conn.accountName ? `@${conn.accountHandle}` : conn.platformUserId}
                          {" · "}
                          <Link href={`/dashboard/${conn.clientId}`} className="text-indigo-600 hover:underline">
                            Brand {conn.clientId.slice(0, 8)}…
                          </Link>
                        </p>
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${status.cls}`}>
                          {status.label}
                        </span>
                        <span className="text-xs text-slate-400 hidden sm:inline">
                          Updated {formatDate(conn.updatedAt)}
                        </span>
                        {conn.tokenExpiresAt && (
                          <span className="text-xs text-slate-400 hidden md:inline" title={`Expires: ${new Date(conn.tokenExpiresAt).toLocaleString()}`}>
                            Exp. {formatDate(conn.tokenExpiresAt)}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </>
      )}
    </div>
  );
}
