'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useDashboardFetch } from './DashboardTokenProvider';

interface ClientSummary {
  id: string;
  businessName: string;
  healthScore: number;
  _count: { contentCalendar: number; campaigns: number };
  marketingStrategy?: { id: string } | null;
}

export default function DashboardPage() {
  const apiFetch = useDashboardFetch();
  const [clients, setClients] = useState<ClientSummary[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch('/api/clients')
      .then((r) => {
        if (!r.ok) {
          console.warn('[Dashboard] /api/clients returned', r.status);
          return [];
        }
        return r.json();
      })
      .then((data) => { setClients(Array.isArray(data) ? data : (data?.items ?? [])); })
      .catch(() => setClients([]))
      .finally(() => setLoading(false));
  }, [apiFetch]);

  const healthy = clients.filter((c) => (c.healthScore ?? 0) >= 70).length;
  const needsAttention = clients.filter((c) => (c.healthScore ?? 0) < 50).length;

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <p className="text-slate-500">Loading dashboard…</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 p-8">
      <div className="max-w-5xl mx-auto">
        <h1 className="text-2xl font-bold text-slate-900 mb-6">Pulse Dashboard</h1>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm">
            <h3 className="text-sm font-medium text-slate-500 mb-1">Total brands</h3>
            <p className="text-3xl font-bold text-slate-900">{clients.length}</p>
          </div>
          <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm">
            <h3 className="text-sm font-medium text-slate-500 mb-1">Healthy (score ≥70)</h3>
            <p className="text-3xl font-bold text-emerald-600">{healthy}</p>
          </div>
          <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm">
            <h3 className="text-sm font-medium text-slate-500 mb-1">Need attention (score &lt;50)</h3>
            <p className="text-3xl font-bold text-amber-600">{needsAttention}</p>
          </div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 flex justify-between items-center">
            <h2 className="text-lg font-semibold text-slate-900">Brands at a glance</h2>
            <Link href="/dashboard/clients" className="text-indigo-600 hover:underline text-sm font-medium">
              View all →
            </Link>
          </div>
          <ul className="divide-y divide-slate-100">
            {clients.slice(0, 5).map((c) => (
              <li key={c.id}>
                <Link href={`/dashboard/${c.id}`} className="flex items-center justify-between px-6 py-4 hover:bg-slate-50">
                  <span className="font-medium text-slate-900">{c.businessName}</span>
                  <span className={`text-sm font-semibold ${
                    (c.healthScore ?? 0) >= 70 ? 'text-emerald-600' : (c.healthScore ?? 0) >= 50 ? 'text-amber-600' : 'text-red-600'
                  }`}>
                    {c.healthScore ?? 0}% health
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          {clients.length === 0 && (
            <div className="px-6 py-12 text-center text-slate-500">
              <p className="mb-4">No brands yet.</p>
              <Link href="/dashboard/clients/new" prefetch={false} className="text-indigo-600 hover:underline font-medium">
                Add your first brand
              </Link>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
