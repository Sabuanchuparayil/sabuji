'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useDashboardFetch } from './DashboardTokenProvider';

interface ClientSummary {
  id: string;
  businessName: string;
  industry: string;
  healthScore: number;
  presenceScore?: number | null;
  onboardingStatus?: string;
  websiteUrl?: string | null;
  _count: { contentCalendar: number; campaigns: number };
  marketingStrategy?: { id: string } | null;
}

export default function DashboardPage() {
  const apiFetch = useDashboardFetch();
  const [clients, setClients] = useState<ClientSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [userName, setUserName] = useState('');

  useEffect(() => {
    apiFetch('/api/auth/session').then((r) => r.json()).then((d: { name?: string }) => setUserName(d.name ?? '')).catch(() => {});
  }, [apiFetch]);

  useEffect(() => {
    apiFetch('/api/clients')
      .then((r) => { if (!r.ok) return []; return r.json(); })
      .then((data) => setClients(Array.isArray(data) ? data : (data?.items ?? [])))
      .catch(() => setClients([]))
      .finally(() => setLoading(false));
  }, [apiFetch]);

  const avgScore = clients.length > 0 ? Math.round(clients.reduce((s, c) => s + (c.presenceScore ?? c.healthScore ?? 0), 0) / clients.length) : 0;
  const needsAttention = clients.filter((c) => (c.presenceScore ?? c.healthScore ?? 0) < 50).length;
  const withStrategy = clients.filter((c) => !!c.marketingStrategy).length;
  const totalContent = clients.reduce((s, c) => s + (c._count?.contentCalendar ?? 0), 0);

  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="flex items-center gap-3 text-slate-400">
          <div className="w-5 h-5 border-2 border-current border-t-transparent rounded-full animate-spin" />
          <span className="font-medium">Loading dashboard...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 p-6 md:p-8">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-2xl font-bold text-slate-900">{greeting}{userName ? `, ${userName.split(' ')[0]}` : ''}.</h1>
          <p className="text-slate-500 mt-1">Here&apos;s your agency pulse.</p>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
          {[
            { label: 'Brands', value: clients.length, color: 'indigo' },
            { label: 'Avg Pulse', value: avgScore, color: avgScore >= 70 ? 'emerald' : avgScore >= 50 ? 'amber' : 'rose' },
            { label: 'Need action', value: needsAttention, color: needsAttention > 0 ? 'amber' : 'emerald' },
            { label: 'Content items', value: totalContent, color: 'indigo' },
          ].map((stat) => (
            <div key={stat.label} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
              <p className="text-xs font-medium text-slate-400 uppercase tracking-wider">{stat.label}</p>
              <p className={`text-3xl font-bold mt-1 ${
                stat.color === 'emerald' ? 'text-emerald-600' : stat.color === 'amber' ? 'text-amber-600' : stat.color === 'rose' ? 'text-rose-600' : 'text-slate-900'
              }`}>{stat.value}</p>
            </div>
          ))}
        </div>

        {/* Quick Actions */}
        <div className="flex flex-wrap gap-3 mb-8">
          <Link href="/dashboard/clients/new" className="inline-flex items-center gap-2 px-5 py-2.5 bg-indigo-600 text-white rounded-xl text-sm font-medium hover:bg-indigo-700 shadow-sm transition-colors">
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" /></svg>
            Add brand
          </Link>
          <Link href="/dashboard/clients" className="inline-flex items-center gap-2 px-5 py-2.5 bg-white text-slate-700 rounded-xl text-sm font-medium hover:bg-slate-50 border border-slate-200 transition-colors">
            View all brands
          </Link>
          <Link href="/dashboard/usage" className="inline-flex items-center gap-2 px-5 py-2.5 bg-white text-slate-700 rounded-xl text-sm font-medium hover:bg-slate-50 border border-slate-200 transition-colors">
            Credits &amp; usage
          </Link>
        </div>

        {/* Brand Health Grid */}
        {clients.length > 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 flex justify-between items-center">
              <h2 className="text-lg font-semibold text-slate-900">Brand health</h2>
              <Link href="/dashboard/clients" className="text-indigo-600 hover:underline text-sm font-medium">View all &rarr;</Link>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-px bg-slate-100">
              {clients.slice(0, 9).map((c) => {
                const s = c.presenceScore ?? c.healthScore ?? 0;
                let scoreColor = 'text-rose-500 bg-rose-50';
                if (s >= 70) scoreColor = 'text-emerald-600 bg-emerald-50';
                else if (s >= 50) scoreColor = 'text-amber-600 bg-amber-50';
                return (
                  <Link key={c.id} href={`/dashboard/${c.id}`} className="bg-white p-5 hover:bg-slate-50 transition-colors block">
                    <div className="flex items-center justify-between">
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-slate-900 truncate">{c.businessName}</p>
                        <p className="text-xs text-slate-400 mt-0.5 truncate">{c.industry}</p>
                      </div>
                      <div className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 ml-3 ${scoreColor}`}>
                        <span className="text-lg font-bold">{s}</span>
                      </div>
                    </div>
                    <div className="mt-3 flex gap-4 text-xs text-slate-400">
                      <span>{c._count?.contentCalendar ?? 0} content</span>
                      <span>{c._count?.campaigns ?? 0} campaigns</span>
                      {c.marketingStrategy ? <span className="text-emerald-500">Strategy active</span> : <span className="text-slate-300">No strategy</span>}
                    </div>
                  </Link>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-12 text-center">
            <div className="w-16 h-16 bg-indigo-50 rounded-2xl flex items-center justify-center mx-auto mb-4 text-indigo-400">
              <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}><path strokeLinecap="round" strokeLinejoin="round" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" /></svg>
            </div>
            <h3 className="text-lg font-semibold text-slate-900 mb-2">No brands yet</h3>
            <p className="text-sm text-slate-500 mb-6">Add your first brand to get a free Pulse Check and see their digital health.</p>
            <Link href="/dashboard/clients/new" className="inline-flex px-6 py-2.5 bg-indigo-600 text-white rounded-xl font-medium hover:bg-indigo-700 shadow-sm transition-colors">
              Add your first brand
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
