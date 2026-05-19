"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useQueryClient } from "@tanstack/react-query";
import { ClientListSkeleton } from "@/components/ui/Skeleton";
import { BrandLogoMark } from "@/components/ui/BrandLogoMark";
import { useDashboardFetch } from "../DashboardTokenProvider";
import { useClientsList } from "@/hooks/use-clients-list";
import { useAuthSessionCapabilities } from "@/hooks/use-auth-session-capabilities";
import { queryKeys } from "@/lib/query-client";
import type { ClientsListItem } from "@/hooks/use-clients-list";

function useDeployEnvironment(): "unknown" | "local" | "hosted" {
  const [env, setEnv] = useState<"unknown" | "local" | "hosted">("unknown");
  useEffect(() => {
    const h = typeof window !== "undefined" ? window.location.hostname : "";
    if (h === "localhost" || h === "127.0.0.1") setEnv("local");
    else if (h) setEnv("hosted");
  }, []);
  return env;
}

export default function ClientsPage() {
  const apiFetch = useDashboardFetch();
  const qc = useQueryClient();
  const deployEnv = useDeployEnvironment();
  const [search, setSearch] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<ClientsListItem | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [includeArchived, setIncludeArchived] = useState(false);
  const [archiveBusyId, setArchiveBusyId] = useState<string | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [bulkBusy, setBulkBusy] = useState(false);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const { canCreate } = useAuthSessionCapabilities();
  const {
    data: clients = [],
    isLoading: loading,
    isError,
    error: queryError,
    refetch,
    invalidate,
  } = useClientsList(includeArchived);

  const prefetchBrand = useCallback((id: string) => {
    if (qc.getQueryData(queryKeys.client(id))) return;
    void qc.prefetchQuery({
      queryKey: queryKeys.client(id),
      queryFn: () => apiFetch(`/api/clients/${id}`).then((r) => r.json()),
      staleTime: 2 * 60_000,
    });
  }, [apiFetch, qc]);

  useEffect(() => {
    const close = () => setOpenMenuId(null);
    if (openMenuId) {
      document.addEventListener('click', close);
      return () => document.removeEventListener('click', close);
    }
  }, [openMenuId]);

  const error =
    queryError instanceof Error
      ? queryError.message
      : queryError != null
        ? String(queryError)
        : null;
  const errorCode =
    queryError && typeof queryError === "object" && "code" in queryError && typeof (queryError as { code?: string }).code === "string"
      ? (queryError as { code: string }).code
      : null;

  const setLifecycle = async (c: ClientsListItem, lifecycleStatus: "active" | "archived") => {
    setArchiveBusyId(c.id);
    try {
      const res = await apiFetch(`/api/clients/${c.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lifecycleStatus }),
      });
      if (res.ok) {
        await refetch();
      }
    } finally {
      setArchiveBusyId(null);
    }
  };

  const [deleteError, setDeleteError] = useState<string | null>(null);
  const handleDelete = async () => {
    if (!deleteTarget || deleteConfirm.toLowerCase() !== deleteTarget.businessName.toLowerCase()) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      const res = await apiFetch(`/api/clients/${deleteTarget.id}`, { method: 'DELETE' });
      if (res.ok) {
        await invalidate();
        setDeleteTarget(null);
        setDeleteConfirm('');
      } else {
        const d = await res.json().catch(() => ({}));
        setDeleteError((d as { error?: string }).error || `Failed to delete (${res.status})`);
      }
    } catch {
      setDeleteError('Network error. Please check your connection and try again.');
    } finally { setDeleting(false); }
  };

  const toggleSelect = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };
  const selectAll = (ids: string[]) => setSelected(new Set(ids));
  const clearSelection = () => setSelected(new Set());

  const handleBulkArchive = async () => {
    if (selected.size === 0) return;
    setBulkBusy(true);
    try {
      for (const id of selected) {
        await apiFetch(`/api/clients/${id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ lifecycleStatus: "archived" }),
        });
      }
      clearSelection();
      await invalidate();
    } finally {
      setBulkBusy(false);
    }
  };

  if (loading) return <ClientListSkeleton />;

  if (isError && error) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 p-4">
        <div className="text-center p-6 bg-amber-50 border border-amber-200 rounded-xl max-w-lg">
          <p className="text-amber-800 font-medium">{error}</p>
          {deployEnv === "local" && (
            <p className="text-sm text-amber-700 mt-3 text-left">
              Local dev: start{" "}
              <code className="bg-amber-100 dark:bg-amber-900/50 dark:text-amber-100 px-1 rounded text-xs">npm run dev:clients</code>
              {" "}(and <code className="bg-amber-100 dark:bg-amber-900/50 dark:text-amber-100 px-1 rounded text-xs">npm run dev:platform</code> if agency/plan calls fail).
            </p>
          )}
          {deployEnv === "hosted" && (
            <div className="text-sm text-amber-800 mt-3 text-left space-y-2">
              <p>
                The dashboard could not reach <strong>clients-service</strong> through the BFF, or the service rejected the forwarded session.
              </p>
              {errorCode === "UPSTREAM_AUTH_MISMATCH" && (
                <p className="rounded-lg bg-amber-100/80 dark:bg-amber-950/60 px-3 py-2 text-amber-900 dark:text-amber-100">
                  <strong>Auth mismatch:</strong> set the same <code className="text-xs">JWT_SECRET</code> and{" "}
                  <code className="text-xs">INTERNAL_SERVICE_TOKEN</code> on the <strong>bff</strong> and{" "}
                  <strong>clients-service</strong> in Railway, then redeploy both.
                </p>
              )}
              <p>
                In <strong>Railway</strong>: open <strong>clients-service</strong> → check latest deployment and logs; on the <strong>bff</strong> confirm{" "}
                <code className="text-xs bg-amber-100 dark:bg-amber-900/50 dark:text-amber-100 px-1 rounded">CLIENTS_SERVICE_URL</code> is that service&apos;s public root URL (no path after the host).
              </p>
            </div>
          )}
          {deployEnv === "unknown" && (
            <p className="text-sm text-amber-700 dark:text-amber-300 mt-2">Use Retry, or if you are on Railway check clients-service logs and BFF <code className="bg-amber-100 dark:bg-amber-900/50 dark:text-amber-100 px-1 rounded text-xs">CLIENTS_SERVICE_URL</code>.</p>
          )}
          <button
            type="button"
            onClick={() => {
              void refetch();
            }}
            className="mt-4 px-4 py-2 bg-amber-600 text-white rounded-lg font-medium hover:bg-amber-700"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  const filtered = search.trim()
    ? clients.filter(
        (c) =>
          c.businessName.toLowerCase().includes(search.toLowerCase()) ||
          c.industry.toLowerCase().includes(search.toLowerCase())
      )
    : clients;

  const avgPulse = clients.length > 0 ? Math.round(clients.reduce((s, c) => s + (c.presenceScore ?? c.healthScore ?? 0), 0) / clients.length) : 0;
  const withStrategy = clients.filter((c) => !!c.marketingStrategy).length;
  const totalContent = clients.reduce((s, c) => s + (c._count?.contentCalendar ?? 0), 0);
  const stats = [
    { label: 'Total brands', value: clients.length, color: 'indigo', icon: 'M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5' },
    { label: 'Avg Pulse', value: avgPulse, color: avgPulse >= 70 ? 'emerald' : avgPulse >= 50 ? 'amber' : 'rose', icon: 'M5 13l4 4L19 7' },
    { label: 'With strategy', value: `${withStrategy}/${clients.length}`, color: 'violet', icon: 'M9 12h6m-6 4h6M8 6h8a2 2 0 012 2v10a2 2 0 01-2 2H8a2 2 0 01-2-2V8a2 2 0 012-2z' },
    { label: 'Content items', value: totalContent, color: 'blue', icon: 'M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.5a1 1 0 01.7.3l3.5 3.5a1 1 0 01.3.7V19a2 2 0 01-2 2z' },
  ];

  return (
    <div className="min-h-screen bg-dashboard-gradient p-6 md:p-8">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6 rounded-3xl border border-indigo-100 dark:border-indigo-900/40 bg-white/85 dark:bg-slate-900/80 p-6 shadow-sm">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">Brands</h1>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">{clients.length} brand{clients.length !== 1 ? 's' : ''} under managed growth</p>
          </div>
          {canCreate && (
            <Link href="/dashboard/clients/new" prefetch={false}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-indigo-600 to-violet-600 text-white rounded-xl font-medium hover:opacity-95 shadow-sm transition">
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" /></svg>
              Add brand
            </Link>
          )}
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
          {stats.map((stat) => (
            <div key={stat.label} className="bg-white/90 dark:bg-slate-900/80 rounded-2xl border border-slate-200 dark:border-slate-700 p-4 shadow-sm transition hover:-translate-y-0.5 hover:shadow-lg">
              <div className="flex items-start justify-between">
                <p className="text-xs font-medium text-slate-400 dark:text-slate-500 uppercase tracking-wider">{stat.label}</p>
                <div className={`inline-flex h-8 w-8 items-center justify-center rounded-lg ${
                  stat.color === 'emerald' ? 'bg-emerald-50 text-emerald-600' : stat.color === 'amber' ? 'bg-amber-50 text-amber-600' : stat.color === 'rose' ? 'bg-rose-50 text-rose-600' :
                  stat.color === 'violet' ? 'bg-violet-50 text-violet-600' : stat.color === 'blue' ? 'bg-blue-50 text-blue-600' : 'bg-indigo-50 text-indigo-600'
                }`}>
                  <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                    <path strokeLinecap="round" strokeLinejoin="round" d={stat.icon} />
                  </svg>
                </div>
              </div>
              <p className={`text-2xl font-bold mt-1 ${
                stat.color === 'emerald' ? 'text-emerald-600' : stat.color === 'amber' ? 'text-amber-600' : stat.color === 'rose' ? 'text-rose-600' :
                stat.color === 'violet' ? 'text-violet-600' : stat.color === 'blue' ? 'text-blue-600' : 'text-slate-900 dark:text-slate-100'
              }`}>{stat.value}</p>
              <p className="text-[11px] mt-1 text-slate-400 dark:text-slate-500">Portfolio insight</p>
            </div>
          ))}
        </div>

        {/* Search + archived toggle */}
        <div className="mb-6 flex flex-col sm:flex-row sm:items-center gap-4 justify-between">
          <div className="relative max-w-sm w-full">
            <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 dark:text-slate-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
            <input type="text" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search brands..."
              className="w-full pl-10 pr-4 py-2.5 bg-white/90 dark:bg-slate-800/90 border border-slate-200 dark:border-slate-600 rounded-xl text-sm text-slate-900 dark:text-slate-100 placeholder:text-gray-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:focus:ring-indigo-400 focus:border-transparent" />
          </div>
          <label className="inline-flex items-center gap-2 text-sm text-slate-600 dark:text-slate-400 cursor-pointer select-none shrink-0">
            <input
              type="checkbox"
              checked={includeArchived}
              onChange={(e) => setIncludeArchived(e.target.checked)}
              className="rounded border-slate-300 dark:border-slate-600 text-indigo-600 focus:ring-indigo-500 dark:focus:ring-indigo-400"
            />
            Show archived brands
          </label>
        </div>

        {/* Bulk toolbar */}
        {selected.size > 0 && (
          <div className="sticky top-0 z-20 bg-indigo-600 text-white px-6 py-3 rounded-xl flex items-center justify-between mb-4 shadow-lg">
            <span className="text-sm font-medium">{selected.size} selected</span>
            <div className="flex items-center gap-2">
              <button onClick={handleBulkArchive} disabled={bulkBusy} className="px-3 py-1.5 text-sm bg-white/20 rounded-lg hover:bg-white/30 disabled:opacity-50">
                {bulkBusy ? "Archiving…" : "Archive"}
              </button>
              <button onClick={() => selectAll(filtered.map((c) => c.id))} className="px-3 py-1.5 text-sm bg-white/20 rounded-lg hover:bg-white/30">
                Select all
              </button>
              <button onClick={clearSelection} className="px-3 py-1.5 text-sm text-white/80 hover:text-white">
                Clear
              </button>
            </div>
          </div>
        )}

        {/* Brand Grid */}
        {clients.length === 0 ? (
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm p-12 text-center">
            <div className="w-16 h-16 bg-indigo-50 rounded-2xl flex items-center justify-center mx-auto mb-4 text-indigo-400">
              <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}><path strokeLinecap="round" strokeLinejoin="round" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" /></svg>
            </div>
            <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-2">No brands yet</h3>
            <p className="text-sm text-slate-500 dark:text-slate-400 mb-1">Add your first brand to get started. It&apos;s free!</p>
            <p className="text-xs text-slate-400 dark:text-slate-500 mb-6">We&apos;ll run an automatic Pulse Check to analyze their digital presence.</p>
            <Link href="/dashboard/clients/new" prefetch={false}
              className="inline-flex px-6 py-2.5 bg-indigo-600 text-white rounded-xl font-medium hover:bg-indigo-700 shadow-sm transition-colors">
              Add your first brand
            </Link>
          </div>
        ) : clients.length > 0 && filtered.length === 0 ? (
          <div className="bg-white/95 dark:bg-slate-900/95 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm p-12 text-center col-span-full">
            <p className="text-slate-600 dark:text-slate-400">No brands match &ldquo;{search.trim()}&rdquo;</p>
            <button
              type="button"
              onClick={() => setSearch('')}
              className="mt-3 text-sm font-medium text-indigo-600 dark:text-indigo-400 hover:underline"
            >
              Clear search
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filtered.map((client) => {
              const score = client.presenceScore ?? client.healthScore ?? 0;
              let scoreColor = 'text-rose-500 bg-rose-50';
              if (score >= 70) scoreColor = 'text-emerald-600 bg-emerald-50';
              else if (score >= 50) scoreColor = 'text-amber-600 bg-amber-50';

              const statusLabel = client.onboardingStatus === 'kyc' ? 'KYC pending' :
                client.onboardingStatus === 'scanning' ? 'Scanning...' :
                client.onboardingStatus === 'pulse_ready' ? 'Pulse ready' : null;
              const isArchived = client.lifecycleStatus === 'archived';

              return (
                <div key={client.id} onMouseEnter={() => prefetchBrand(client.id)} className={`bg-white/95 dark:bg-slate-900/95 rounded-2xl border shadow-sm hover:shadow-lg transition-all p-5 group relative ${isArchived ? 'border-slate-300 dark:border-slate-600 opacity-90' : 'border-slate-200 dark:border-slate-700 hover:border-indigo-200 dark:hover:border-indigo-500/40'}`}>
                  <Link href={`/dashboard/${client.id}/pulse`} className="absolute inset-0 rounded-2xl z-0" />
                  <div className="relative z-10 pointer-events-none">
                    <div className="flex items-start justify-between mb-3">
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        <input
                          type="checkbox"
                          checked={selected.has(client.id)}
                          onChange={() => toggleSelect(client.id)}
                          onClick={(e) => e.stopPropagation()}
                          className="pointer-events-auto rounded border-slate-300 dark:border-slate-600 text-indigo-600 focus:ring-indigo-500 dark:focus:ring-indigo-400 shrink-0"
                          aria-label={`Select ${client.businessName}`}
                        />
                        <BrandLogoMark logoUrl={client.logoUrl} businessName={client.businessName} />
                        <div className="min-w-0">
                          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 truncate group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">{client.businessName}</h2>
                          <p className="text-xs text-slate-400 dark:text-slate-500 mt-0.5">{client.industry}</p>
                        </div>
                      </div>
                      <div className="flex items-start gap-2 shrink-0 ml-3">
                        <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${scoreColor}`}>
                          <span className="text-lg font-bold">{score}</span>
                        </div>
                        <div className="relative pointer-events-auto">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              setOpenMenuId((id) => (id === client.id ? null : client.id));
                            }}
                            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-800 dark:hover:text-slate-200 transition-colors opacity-100 md:opacity-0 md:group-hover:opacity-100"
                            aria-expanded={openMenuId === client.id}
                            aria-haspopup="menu"
                            aria-label={`Actions for ${client.businessName}`}
                          >
                            <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24" aria-hidden>
                              <path d="M12 8c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2zm0 2c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm0 6c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2z" />
                            </svg>
                          </button>
                          {openMenuId === client.id && (
                            <div
                              role="menu"
                              className="absolute right-0 top-full z-30 mt-1 min-w-[160px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 py-1 shadow-lg"
                              onClick={(e) => e.stopPropagation()}
                            >
                              {isArchived ? (
                                <button
                                  type="button"
                                  role="menuitem"
                                  className="w-full px-4 py-2.5 text-left text-sm text-indigo-700 dark:text-indigo-300 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 disabled:opacity-50"
                                  disabled={archiveBusyId === client.id}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setOpenMenuId(null);
                                    setLifecycle(client, 'active');
                                  }}
                                >
                                  {archiveBusyId === client.id ? 'Restoring…' : 'Restore brand'}
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  role="menuitem"
                                  className="w-full px-4 py-2.5 text-left text-sm text-amber-800 dark:text-amber-200 hover:bg-amber-50 dark:hover:bg-amber-950/40 disabled:opacity-50"
                                  disabled={archiveBusyId === client.id}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setOpenMenuId(null);
                                    setLifecycle(client, 'archived');
                                  }}
                                >
                                  Archive brand
                                </button>
                              )}
                              <button
                                type="button"
                                role="menuitem"
                                className="w-full px-4 py-2.5 text-left text-sm text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setOpenMenuId(null);
                                  setDeleteTarget(client);
                                }}
                              >
                                Delete brand…
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2 mb-3">
                      {isArchived && (
                        <span className="text-xs font-medium text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded-full">Archived</span>
                      )}
                      {client.marketingStrategy && (
                        <span className="text-xs font-medium text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full">Strategy active</span>
                      )}
                      {statusLabel && !client.marketingStrategy && (
                        <span className="text-xs font-medium text-blue-600 bg-blue-50 px-2 py-0.5 rounded-full">{statusLabel}</span>
                      )}
                    </div>

                    <div className="flex gap-4 text-xs text-slate-400 dark:text-slate-500 pt-3 border-t border-slate-100 dark:border-slate-800">
                      <span>{client._count?.contentCalendar ?? 0} content</span>
                      <span>{client._count?.campaigns ?? 0} campaigns</span>
                      <span className="ml-auto text-slate-300 dark:text-slate-600">{new Date(client.createdAt).toLocaleDateString()}</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Delete confirmation modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/40 backdrop-blur-sm" onClick={() => { setDeleteTarget(null); setDeleteConfirm(''); setDeleteError(null); }}
          onKeyDown={(e) => { if (e.key === 'Escape') { setDeleteTarget(null); setDeleteConfirm(''); setDeleteError(null); } }}>
          <div role="dialog" aria-modal="true" aria-labelledby="clients-delete-title" className="bg-white dark:bg-slate-900 rounded-2xl shadow-xl w-full max-w-md mx-4 border border-slate-200 dark:border-slate-700" onClick={(e) => e.stopPropagation()}>
            <div className="p-6">
              <div className="w-12 h-12 bg-rose-100 rounded-xl flex items-center justify-center mx-auto mb-4">
                <svg className="w-6 h-6 text-rose-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
              </div>
              <h2 id="clients-delete-title" className="text-lg font-semibold text-slate-900 dark:text-slate-100 text-center mb-2">Delete brand</h2>
              <p className="text-sm text-slate-500 dark:text-slate-400 text-center mb-1">This will permanently delete <strong className="text-slate-800 dark:text-slate-200">{deleteTarget.businessName}</strong> and all associated data.</p>
              <p className="text-sm text-rose-600 text-center font-medium mb-4">This action cannot be undone.</p>
              {deleteError && <div className="p-3 bg-rose-50 text-rose-600 text-sm rounded-xl border border-rose-200 mb-4">{deleteError}</div>}
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Type <strong>&quot;{deleteTarget.businessName}&quot;</strong> to confirm</label>
              <input type="text" value={deleteConfirm} onChange={(e) => setDeleteConfirm(e.target.value)} placeholder={deleteTarget.businessName}
                className="w-full px-3 py-2 border border-slate-200 dark:border-slate-600 rounded-xl text-sm bg-white dark:bg-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-rose-500 dark:focus:ring-rose-400 mb-4" />
            </div>
            <div className="flex justify-end gap-3 p-6 border-t border-slate-100 dark:border-slate-800">
              <button onClick={() => { setDeleteTarget(null); setDeleteConfirm(''); setDeleteError(null); }} className="px-4 py-2 text-sm font-medium text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 rounded-xl hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors">Cancel</button>
              <button onClick={handleDelete} disabled={deleteConfirm.toLowerCase() !== deleteTarget.businessName.toLowerCase() || deleting}
                className="px-5 py-2 text-sm font-medium text-white bg-rose-600 rounded-xl hover:bg-rose-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors">
                {deleting ? 'Deleting...' : 'Delete permanently'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
