"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ClientListSkeleton } from "@/components/ui/Skeleton";
import { useDashboardFetch } from "../DashboardTokenProvider";
import { messageFromApi } from "@/lib/errors";

function useDeployEnvironment(): "unknown" | "local" | "hosted" {
  const [env, setEnv] = useState<"unknown" | "local" | "hosted">("unknown");
  useEffect(() => {
    const h = typeof window !== "undefined" ? window.location.hostname : "";
    if (h === "localhost" || h === "127.0.0.1") setEnv("local");
    else if (h) setEnv("hosted");
  }, []);
  return env;
}

interface Client {
  id: string;
  businessName: string;
  industry: string;
  createdAt: string;
  healthScore?: number;
  presenceScore?: number | null;
  onboardingStatus?: string;
  lifecycleStatus?: string;
  marketingStrategy?: { id: string } | null;
  agency?: { id: string; name: string; slug: string };
  logoUrl?: string | null;
  _count: { campaigns: number; contentCalendar: number };
}

export default function ClientsPage() {
  const apiFetch = useDashboardFetch();
  const deployEnv = useDeployEnvironment();
  const [clients, setClients] = useState<Client[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<Client | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [canCreate, setCanCreate] = useState(false);
  const [includeArchived, setIncludeArchived] = useState(false);
  const [archiveBusyId, setArchiveBusyId] = useState<string | null>(null);
  const router = useRouter();

  useEffect(() => {
    apiFetch('/api/auth/session').then((r) => { if (!r.ok) return; return r.json(); })
      .then((d) => {
        if (!d) return;
        const perms: string[] = Array.isArray(d.permissions) ? d.permissions : [];
        setCanCreate(d.isPlatformAdmin === true || perms.includes('clients.create'));
      }).catch(() => {});
  }, [apiFetch]);

  const fetchClients = async (signal?: AbortSignal) => {
    setErrorCode(null);
    try {
      const q = includeArchived ? "?includeArchived=1" : "";
      const response = await apiFetch(`/api/clients${q}`, { signal });
      if (!response.ok) {
        if (response.status === 401) {
          router.push("/auth/login?callbackUrl=" + encodeURIComponent("/dashboard/clients"));
          return;
        }
        const data = (await response.json().catch(() => ({}))) as { error?: string; code?: string };
        if (typeof data.code === "string") setErrorCode(data.code);
        throw new Error(messageFromApi(response.status, data?.error));
      }
      const data = await response.json();
      setClients(Array.isArray(data) ? data : (data?.items ?? []));
      setError(null);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      setClients([]);
      setError(err instanceof Error ? err.message : "Failed to fetch clients");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const controller = new AbortController();
    fetchClients(controller.signal);
    return () => controller.abort();
  }, [router, includeArchived]);

  const setLifecycle = async (c: Client, lifecycleStatus: "active" | "archived") => {
    setArchiveBusyId(c.id);
    try {
      const res = await apiFetch(`/api/clients/${c.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lifecycleStatus }),
      });
      if (res.ok) {
        await fetchClients();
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
        setClients((prev) => prev.filter((c) => c.id !== deleteTarget.id));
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

  if (loading) return <ClientListSkeleton />;

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 p-4">
        <div className="text-center p-6 bg-amber-50 border border-amber-200 rounded-xl max-w-lg">
          <p className="text-amber-800 font-medium">{error}</p>
          {deployEnv === "local" && (
            <p className="text-sm text-amber-700 mt-3 text-left">
              Local dev: start{" "}
              <code className="bg-amber-100 px-1 rounded text-xs">npm run dev:clients</code>
              {" "}(and <code className="bg-amber-100 px-1 rounded text-xs">npm run dev:platform</code> if agency/plan calls fail).
            </p>
          )}
          {deployEnv === "hosted" && (
            <div className="text-sm text-amber-800 mt-3 text-left space-y-2">
              <p>
                The dashboard could not reach <strong>clients-service</strong> through the BFF, or the service rejected the forwarded session.
              </p>
              {errorCode === "UPSTREAM_AUTH_MISMATCH" && (
                <p className="rounded-lg bg-amber-100/80 px-3 py-2 text-amber-900">
                  <strong>Auth mismatch:</strong> set the same <code className="text-xs">JWT_SECRET</code> and{" "}
                  <code className="text-xs">INTERNAL_SERVICE_TOKEN</code> on the <strong>bff</strong> and{" "}
                  <strong>clients-service</strong> in Railway, then redeploy both.
                </p>
              )}
              <p>
                In <strong>Railway</strong>: open <strong>clients-service</strong> → check latest deployment and logs; on the <strong>bff</strong> confirm{" "}
                <code className="text-xs bg-amber-100 px-1 rounded">CLIENTS_SERVICE_URL</code> is that service&apos;s public root URL (no path after the host).
              </p>
            </div>
          )}
          {deployEnv === "unknown" && (
            <p className="text-sm text-amber-700 mt-2">Use Retry, or if you are on Railway check clients-service logs and BFF <code className="bg-amber-100 px-1 rounded text-xs">CLIENTS_SERVICE_URL</code>.</p>
          )}
          <button
            type="button"
            onClick={() => {
              setError(null);
              setErrorCode(null);
              setLoading(true);
              fetchClients();
            }}
            className="mt-4 px-4 py-2 bg-amber-600 text-white rounded-lg font-medium hover:bg-amber-700"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  const filtered = search.trim() ? clients.filter((c) => c.businessName.toLowerCase().includes(search.toLowerCase()) || c.industry.toLowerCase().includes(search.toLowerCase())) : clients;
  const avgPulse = clients.length > 0 ? Math.round(clients.reduce((s, c) => s + (c.presenceScore ?? c.healthScore ?? 0), 0) / clients.length) : 0;
  const withStrategy = clients.filter((c) => !!c.marketingStrategy).length;
  const totalContent = clients.reduce((s, c) => s + c._count.contentCalendar, 0);
  const stats = [
    { label: 'Total brands', value: clients.length, color: 'indigo', icon: 'M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5' },
    { label: 'Avg Pulse', value: avgPulse, color: avgPulse >= 70 ? 'emerald' : avgPulse >= 50 ? 'amber' : 'rose', icon: 'M5 13l4 4L19 7' },
    { label: 'With strategy', value: `${withStrategy}/${clients.length}`, color: 'violet', icon: 'M9 12h6m-6 4h6M8 6h8a2 2 0 012 2v10a2 2 0 01-2 2H8a2 2 0 01-2-2V8a2 2 0 012-2z' },
    { label: 'Content items', value: totalContent, color: 'blue', icon: 'M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.5a1 1 0 01.7.3l3.5 3.5a1 1 0 01.3.7V19a2 2 0 01-2 2z' },
  ];

  return (
    <div className="min-h-screen bg-[radial-gradient(circle_at_top,_#eef2ff_0%,_#f8fafc_40%,_#ffffff_100%)] p-6 md:p-8">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6 rounded-3xl border border-indigo-100 bg-white/85 p-6 shadow-sm">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Brands</h1>
            <p className="text-sm text-slate-500 mt-0.5">{clients.length} brand{clients.length !== 1 ? 's' : ''} under managed growth</p>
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
            <div key={stat.label} className="bg-white/90 rounded-2xl border border-slate-200 p-4 shadow-sm transition hover:-translate-y-0.5 hover:shadow-lg">
              <div className="flex items-start justify-between">
                <p className="text-xs font-medium text-slate-400 uppercase tracking-wider">{stat.label}</p>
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
                stat.color === 'violet' ? 'text-violet-600' : stat.color === 'blue' ? 'text-blue-600' : 'text-slate-900'
              }`}>{stat.value}</p>
              <p className="text-[11px] mt-1 text-slate-400">Portfolio insight</p>
            </div>
          ))}
        </div>

        {/* Search + archived toggle */}
        <div className="mb-6 flex flex-col sm:flex-row sm:items-center gap-4 justify-between">
          <div className="relative max-w-sm w-full">
            <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
            <input type="text" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search brands..."
              className="w-full pl-10 pr-4 py-2.5 bg-white/90 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent" />
          </div>
          <label className="inline-flex items-center gap-2 text-sm text-slate-600 cursor-pointer select-none shrink-0">
            <input
              type="checkbox"
              checked={includeArchived}
              onChange={(e) => setIncludeArchived(e.target.checked)}
              className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
            />
            Show archived brands
          </label>
        </div>

        {/* Brand Grid */}
        {clients.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-12 text-center">
            <div className="w-16 h-16 bg-indigo-50 rounded-2xl flex items-center justify-center mx-auto mb-4 text-indigo-400">
              <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}><path strokeLinecap="round" strokeLinejoin="round" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" /></svg>
            </div>
            <h3 className="text-lg font-semibold text-slate-900 mb-2">No brands yet</h3>
            <p className="text-sm text-slate-500 mb-1">Add your first brand to get started. It&apos;s free!</p>
            <p className="text-xs text-slate-400 mb-6">We&apos;ll run an automatic Pulse Check to analyze their digital presence.</p>
            <Link href="/dashboard/clients/new" prefetch={false}
              className="inline-flex px-6 py-2.5 bg-indigo-600 text-white rounded-xl font-medium hover:bg-indigo-700 shadow-sm transition-colors">
              Add your first brand
            </Link>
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
                <div key={client.id} className={`bg-white/95 rounded-2xl border shadow-sm hover:shadow-lg transition-all p-5 group relative ${isArchived ? 'border-slate-300 opacity-90' : 'border-slate-200 hover:border-indigo-200'}`}>
                  <Link href={`/dashboard/${client.id}`} className="absolute inset-0 rounded-2xl z-0" />
                  <div className="relative z-10 pointer-events-none">
                    <div className="flex items-start justify-between mb-3">
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        {client.logoUrl ? (
                          <img
                            src={client.logoUrl}
                            alt=""
                            className="h-9 w-9 rounded-lg object-contain border border-slate-100 shrink-0 bg-white"
                            onError={(e) => {
                              e.currentTarget.style.display = "none";
                              const fb = e.currentTarget.nextElementSibling as HTMLElement | null;
                              if (fb) fb.style.display = "flex";
                            }}
                          />
                        ) : null}
                        <span
                          className="items-center justify-center h-9 w-9 rounded-lg bg-gradient-to-br from-indigo-100 to-violet-100 text-indigo-600 text-sm font-bold shrink-0"
                          style={{ display: client.logoUrl ? "none" : "flex" }}
                        >
                          {client.businessName.charAt(0).toUpperCase()}
                        </span>
                        <div className="min-w-0">
                          <h2 className="text-base font-semibold text-slate-900 truncate group-hover:text-indigo-600 transition-colors">{client.businessName}</h2>
                          <p className="text-xs text-slate-400 mt-0.5">{client.industry}</p>
                        </div>
                      </div>
                      <div className="flex items-start gap-2 shrink-0 ml-3">
                        <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${scoreColor}`}>
                          <span className="text-lg font-bold">{score}</span>
                        </div>
                        {isArchived ? (
                          <button
                            type="button"
                            onClick={(e) => { e.preventDefault(); e.stopPropagation(); setLifecycle(client, "active"); }}
                            disabled={archiveBusyId === client.id}
                            title="Restore brand"
                            className="pointer-events-auto px-2 py-1 text-xs font-medium text-indigo-600 bg-indigo-50 hover:bg-indigo-100 rounded-lg transition-colors opacity-0 group-hover:opacity-100 disabled:opacity-50"
                          >
                            {archiveBusyId === client.id ? "…" : "Restore"}
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={(e) => { e.preventDefault(); e.stopPropagation(); setLifecycle(client, "archived"); }}
                            disabled={archiveBusyId === client.id}
                            title="Archive brand (inactive business)"
                            className="pointer-events-auto p-2 text-slate-300 hover:text-amber-700 hover:bg-amber-50 rounded-lg transition-colors opacity-0 group-hover:opacity-100"
                          >
                            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M5 8h14M5 8a2 2 0 110-4h14a2 2 0 110 4M5 8v10a2 2 0 002 2h10a2 2 0 002-2V8m-9 4h4" /></svg>
                          </button>
                        )}
                        <button onClick={(e) => { e.preventDefault(); e.stopPropagation(); setDeleteTarget(client); }} title="Delete brand"
                          className="pointer-events-auto p-2 text-slate-300 hover:text-rose-500 hover:bg-rose-50 rounded-lg transition-colors opacity-0 group-hover:opacity-100">
                          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2 mb-3">
                      {isArchived && (
                        <span className="text-xs font-medium text-slate-600 bg-slate-100 px-2 py-0.5 rounded-full">Archived</span>
                      )}
                      {client.marketingStrategy && (
                        <span className="text-xs font-medium text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full">Strategy active</span>
                      )}
                      {statusLabel && !client.marketingStrategy && (
                        <span className="text-xs font-medium text-blue-600 bg-blue-50 px-2 py-0.5 rounded-full">{statusLabel}</span>
                      )}
                    </div>

                    <div className="flex gap-4 text-xs text-slate-400 pt-3 border-t border-slate-100">
                      <span>{client._count.contentCalendar} content</span>
                      <span>{client._count.campaigns} campaigns</span>
                      <span className="ml-auto text-slate-300">{new Date(client.createdAt).toLocaleDateString()}</span>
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
          <div role="dialog" aria-modal="true" aria-labelledby="clients-delete-title" className="bg-white rounded-2xl shadow-xl w-full max-w-md mx-4" onClick={(e) => e.stopPropagation()}>
            <div className="p-6">
              <div className="w-12 h-12 bg-rose-100 rounded-xl flex items-center justify-center mx-auto mb-4">
                <svg className="w-6 h-6 text-rose-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
              </div>
              <h2 id="clients-delete-title" className="text-lg font-semibold text-slate-900 text-center mb-2">Delete brand</h2>
              <p className="text-sm text-slate-500 text-center mb-1">This will permanently delete <strong className="text-slate-800">{deleteTarget.businessName}</strong> and all associated data.</p>
              <p className="text-sm text-rose-600 text-center font-medium mb-4">This action cannot be undone.</p>
              {deleteError && <div className="p-3 bg-rose-50 text-rose-600 text-sm rounded-xl border border-rose-200 mb-4">{deleteError}</div>}
              <label className="block text-sm font-medium text-slate-700 mb-1">Type <strong>&quot;{deleteTarget.businessName}&quot;</strong> to confirm</label>
              <input type="text" value={deleteConfirm} onChange={(e) => setDeleteConfirm(e.target.value)} placeholder={deleteTarget.businessName}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-rose-500 mb-4" />
            </div>
            <div className="flex justify-end gap-3 p-6 border-t border-slate-100">
              <button onClick={() => { setDeleteTarget(null); setDeleteConfirm(''); setDeleteError(null); }} className="px-4 py-2 text-sm font-medium text-slate-600 bg-slate-100 rounded-xl hover:bg-slate-200 transition-colors">Cancel</button>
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
