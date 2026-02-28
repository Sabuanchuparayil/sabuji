"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ClientListSkeleton } from "@/components/ui/Skeleton";
import { useDashboardFetch } from "../DashboardTokenProvider";
import { messageFromApi } from "@/lib/errors";

interface Client {
  id: string;
  businessName: string;
  industry: string;
  createdAt: string;
  healthScore?: number;
  presenceScore?: number | null;
  onboardingStatus?: string;
  marketingStrategy?: { id: string } | null;
  agency?: { id: string; name: string; slug: string };
  _count: { campaigns: number; contentCalendar: number };
}

export default function ClientsPage() {
  const apiFetch = useDashboardFetch();
  const [clients, setClients] = useState<Client[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const router = useRouter();

  useEffect(() => { fetchClients(); }, [router]);

  const fetchClients = async () => {
    try {
      const response = await apiFetch("/api/clients");
      if (!response.ok) {
        if (response.status === 401) { router.push("/dashboard"); return; }
        const data = await response.json().catch(() => ({}));
        throw new Error(messageFromApi(response.status, data?.error));
      }
      const data = await response.json();
      setClients(Array.isArray(data) ? data : (data?.items ?? []));
    } catch (err) {
      setClients([]);
      setError(err instanceof Error ? err.message : "Failed to fetch clients");
    } finally { setLoading(false); }
  };

  if (loading) return <ClientListSkeleton />;

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="text-center p-6 bg-amber-50 border border-amber-200 rounded-xl max-w-md">
          <p className="text-amber-800 font-medium">{error}</p>
          <p className="text-sm text-amber-700 mt-2">Start the backend: <code className="bg-amber-100 px-1 rounded">npm run dev:platform</code> and <code className="bg-amber-100 px-1 rounded">npm run dev:clients</code></p>
          <button type="button" onClick={() => { setError(null); setLoading(true); fetchClients(); }} className="mt-4 px-4 py-2 bg-amber-600 text-white rounded-lg font-medium hover:bg-amber-700">Retry</button>
        </div>
      </div>
    );
  }

  const filtered = search.trim() ? clients.filter((c) => c.businessName.toLowerCase().includes(search.toLowerCase()) || c.industry.toLowerCase().includes(search.toLowerCase())) : clients;
  const avgPulse = clients.length > 0 ? Math.round(clients.reduce((s, c) => s + (c.presenceScore ?? c.healthScore ?? 0), 0) / clients.length) : 0;
  const withStrategy = clients.filter((c) => !!c.marketingStrategy).length;
  const totalContent = clients.reduce((s, c) => s + c._count.contentCalendar, 0);

  return (
    <div className="min-h-screen bg-slate-50 p-6 md:p-8">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Brands</h1>
            <p className="text-sm text-slate-500 mt-0.5">{clients.length} brand{clients.length !== 1 ? 's' : ''} managed</p>
          </div>
          <Link href="/dashboard/clients/new" prefetch={false}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-indigo-600 text-white rounded-xl font-medium hover:bg-indigo-700 shadow-sm transition-colors">
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" /></svg>
            Add brand
          </Link>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
          {[
            { label: 'Total brands', value: clients.length, color: 'indigo' },
            { label: 'Avg Pulse', value: avgPulse, color: avgPulse >= 70 ? 'emerald' : avgPulse >= 50 ? 'amber' : 'rose' },
            { label: 'With strategy', value: `${withStrategy}/${clients.length}`, color: 'violet' },
            { label: 'Content items', value: totalContent, color: 'blue' },
          ].map((stat) => (
            <div key={stat.label} className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
              <p className="text-xs font-medium text-slate-400 uppercase tracking-wider">{stat.label}</p>
              <p className={`text-2xl font-bold mt-1 ${
                stat.color === 'emerald' ? 'text-emerald-600' : stat.color === 'amber' ? 'text-amber-600' : stat.color === 'rose' ? 'text-rose-600' :
                stat.color === 'violet' ? 'text-violet-600' : stat.color === 'blue' ? 'text-blue-600' : 'text-slate-900'
              }`}>{stat.value}</p>
            </div>
          ))}
        </div>

        {/* Search */}
        <div className="mb-6">
          <div className="relative max-w-sm">
            <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
            <input type="text" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search brands..."
              className="w-full pl-10 pr-4 py-2.5 bg-white border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent" />
          </div>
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

              return (
                <Link key={client.id} href={`/dashboard/${client.id}`}
                  className="bg-white rounded-2xl border border-slate-200 shadow-sm hover:shadow-md hover:border-slate-300 transition-all p-5 group">
                  <div className="flex items-start justify-between mb-3">
                    <div className="min-w-0 flex-1">
                      <h2 className="text-base font-semibold text-slate-900 truncate group-hover:text-indigo-600 transition-colors">{client.businessName}</h2>
                      <p className="text-xs text-slate-400 mt-0.5">{client.industry}</p>
                    </div>
                    <div className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 ml-3 ${scoreColor}`}>
                      <span className="text-lg font-bold">{score}</span>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2 mb-3">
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
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
