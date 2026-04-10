'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { notify } from '@/lib/notify';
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

function GettingStartedCard({
  clients,
  totalContent,
}: {
  clients: ClientSummary[];
  totalContent: number;
}) {
  const steps = [
    {
      id: "brand",
      label: "Add your first brand",
      description: "Create a brand profile to get started",
      done: clients.length > 0,
      href: "/dashboard/clients/new",
      action: "Add brand",
    },
    {
      id: "pulse",
      label: "Run a Pulse scan",
      description: "Get a health score for your brand",
      done: clients.some((c) => (c.presenceScore ?? c.healthScore ?? 0) > 0),
      href: clients[0] ? `/dashboard/${clients[0].id}` : "#",
      action: "Run Pulse",
    },
    {
      id: "strategy",
      label: "Generate a strategy",
      description: "AI builds a 90-day marketing plan",
      done: clients.some((c) => c.marketingStrategy != null),
      href: clients[0] ? `/dashboard/${clients[0].id}?tab=strategy` : "#",
      action: "Generate",
    },
    {
      id: "content",
      label: "Create first content",
      description: "Schedule a post from your calendar",
      done: totalContent > 0,
      href: clients[0] ? `/dashboard/${clients[0].id}?tab=studio` : "#",
      action: "Create",
    },
  ];
  const allDone = steps.every((s) => s.done);
  const progress = steps.filter((s) => s.done).length;
  if (allDone) return null;
  return (
    <div className="mb-8 rounded-2xl border border-indigo-100 bg-white/90 shadow-sm overflow-hidden">
      <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Getting Started</h2>
          <p className="text-sm text-slate-500 mt-0.5">
            {progress} of {steps.length} complete
          </p>
        </div>
        <div className="w-24 h-2 bg-slate-100 rounded-full overflow-hidden">
          <div
            className="h-full bg-indigo-500 rounded-full transition-all"
            style={{ width: `${(progress / steps.length) * 100}%` }}
          />
        </div>
      </div>
      <div className="divide-y divide-slate-100">
        {steps.map((step) => (
          <div key={step.id} className="px-6 py-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div
                className={`w-6 h-6 rounded-full flex items-center justify-center ${
                  step.done ? "bg-emerald-100 text-emerald-600" : "bg-slate-100 text-slate-400"
                }`}
              >
                {step.done ? (
                  <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                  </svg>
                ) : (
                  <span className="text-xs font-bold">{steps.indexOf(step) + 1}</span>
                )}
              </div>
              <div>
                <p className={`text-sm font-medium ${step.done ? "text-slate-400 line-through" : "text-slate-800"}`}>
                  {step.label}
                </p>
                <p className="text-xs text-slate-400">{step.description}</p>
              </div>
            </div>
            {!step.done && (
              <Link
                href={step.href}
                className="px-3 py-1.5 text-xs font-medium bg-indigo-50 text-indigo-600 rounded-lg hover:bg-indigo-100 transition-colors"
              >
                {step.action}
              </Link>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

interface SessionPayload {
  user?: { name?: string | null };
  permissions?: string[];
  isPlatformAdmin?: boolean;
}

export default function DashboardPage() {
  const apiFetch = useDashboardFetch();
  const [clients, setClients] = useState<ClientSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [userName, setUserName] = useState('');
  const [permissions, setPermissions] = useState<string[]>([]);
  const [isPlatformAdmin, setIsPlatformAdmin] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    apiFetch('/api/auth/session', { signal: controller.signal })
      .then((r) => { if (!r.ok) return null; return r.json(); })
      .then((d: SessionPayload | null) => {
        if (!d) return;
        setUserName(d.user?.name ?? '');
        setPermissions(Array.isArray(d.permissions) ? d.permissions : []);
        setIsPlatformAdmin(d.isPlatformAdmin === true);
      })
      .catch((err) => { if (err?.name !== 'AbortError') console.error('[Dashboard] session fetch error:', err); });
    return () => controller.abort();
  }, [apiFetch]);

  useEffect(() => {
    const controller = new AbortController();
    setFetchError(null);
    apiFetch('/api/clients', { signal: controller.signal })
      .then((r) => {
        if (!r.ok) {
          if (r.status === 502 || r.status === 503) setFetchError('Backend service is temporarily unavailable. Please try again in a moment.');
          else if (r.status !== 401) setFetchError(`Failed to load brands (${r.status}). Please refresh the page.`);
          return [];
        }
        return r.json();
      })
      .then((data) => setClients(Array.isArray(data) ? data : (data?.items ?? [])))
      .catch((err) => {
        if (err?.name === 'AbortError') return;
        setFetchError('Network error loading brands. Please check your connection.');
        notify.error('Failed to load brands');
        console.error('[Dashboard] clients fetch error:', err);
        setClients([]);
      })
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, [apiFetch]);

  const avgScore = clients.length > 0 ? Math.round(clients.reduce((s, c) => s + (c.presenceScore ?? c.healthScore ?? 0), 0) / clients.length) : 0;
  const needsAttention = clients.filter((c) => (c.presenceScore ?? c.healthScore ?? 0) < 50).length;
  const totalContent = clients.reduce((s, c) => s + (c._count?.contentCalendar ?? 0), 0);

  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  const hasPermission = (permission: string) => isPlatformAdmin || permissions.includes(permission);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-dashboard-gradient">
        <div className="flex items-center gap-3 text-slate-400">
          <div className="w-5 h-5 border-2 border-current border-t-transparent rounded-full animate-spin" />
          <span className="font-medium">Loading dashboard...</span>
        </div>
      </div>
    );
  }

  const stats = [
    {
      label: 'Brands',
      value: clients.length,
      tone: 'indigo',
      icon: 'M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5',
    },
    {
      label: 'Average Pulse',
      value: avgScore,
      tone: avgScore >= 70 ? 'emerald' : avgScore >= 50 ? 'amber' : 'rose',
      icon: 'M5 13l4 4L19 7',
    },
    {
      label: 'Needs Action',
      value: needsAttention,
      tone: needsAttention > 0 ? 'amber' : 'emerald',
      icon: 'M12 8v4m0 4h.01M5.07 19h13.86c1.54 0 2.5-1.67 1.73-3L13.73 4c-.77-1.33-2.69-1.33-3.46 0L3.34 16c-.77 1.33.19 3 1.73 3z',
    },
    {
      label: 'Content Items',
      value: totalContent,
      tone: 'violet',
      icon: 'M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.5a1 1 0 01.7.3l3.5 3.5a1 1 0 01.3.7V19a2 2 0 01-2 2z',
    },
  ];

  return (
    <div className="min-h-screen bg-dashboard-gradient p-6 md:p-8">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="mb-8 rounded-3xl border border-indigo-100 bg-white/80 p-6 shadow-sm backdrop-blur">
          <h1 className="text-2xl font-bold text-slate-900">{greeting}{userName ? `, ${userName.split(' ')[0]}` : ''}.</h1>
          <p className="text-slate-500 mt-1">Your executive pulse cockpit is ready.</p>
        </div>

        {/* Fetch Error */}
        {fetchError && (
          <div className="mb-6 p-4 bg-rose-50 border border-rose-200 rounded-2xl flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 bg-rose-100 rounded-lg flex items-center justify-center shrink-0">
                <svg className="w-4 h-4 text-rose-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4.5c-.77-1.333-2.694-1.333-3.464 0L3.34 16.5c-.77.833.192 2.5 1.732 2.5z" /></svg>
              </div>
              <p className="text-sm text-rose-700">{fetchError}</p>
            </div>
            <button onClick={() => setFetchError(null)} className="text-rose-500 hover:text-rose-700 text-sm font-medium shrink-0">Dismiss</button>
          </div>
        )}

        {/* Stats Grid */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
          {stats.map((stat) => (
            <div key={stat.label} className="rounded-2xl border border-slate-200 bg-white/85 p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-lg">
              <div className="flex items-start justify-between">
                <p className="text-xs font-medium text-slate-400 uppercase tracking-wider">{stat.label}</p>
                <div className={`inline-flex h-9 w-9 items-center justify-center rounded-lg ${
                  stat.tone === 'emerald' ? 'bg-emerald-50 text-emerald-600' :
                  stat.tone === 'amber' ? 'bg-amber-50 text-amber-600' :
                  stat.tone === 'rose' ? 'bg-rose-50 text-rose-600' :
                  stat.tone === 'violet' ? 'bg-violet-50 text-violet-600' :
                  'bg-indigo-50 text-indigo-600'
                }`}>
                  <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                    <path strokeLinecap="round" strokeLinejoin="round" d={stat.icon} />
                  </svg>
                </div>
              </div>
              <p className={`text-3xl font-bold mt-2 ${
                stat.tone === 'emerald' ? 'text-emerald-600' :
                stat.tone === 'amber' ? 'text-amber-600' :
                stat.tone === 'rose' ? 'text-rose-600' :
                stat.tone === 'violet' ? 'text-violet-600' :
                'text-slate-900'
              }`}>{stat.value}</p>
              <p className="text-[11px] mt-1 text-slate-400">Updated in real time</p>
            </div>
          ))}
        </div>

        <GettingStartedCard clients={clients} totalContent={totalContent} />

        {/* Quick Actions */}
        <div className="flex flex-wrap gap-3 mb-8">
          {hasPermission('clients.create') && (
            <Link href="/dashboard/clients/new" className="inline-flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-indigo-600 to-violet-600 text-white rounded-xl text-sm font-medium hover:opacity-95 shadow-sm transition">
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" /></svg>
              Add brand
            </Link>
          )}
          <Link href="/dashboard/clients" className="inline-flex items-center gap-2 px-5 py-2.5 bg-white text-slate-700 rounded-xl text-sm font-medium hover:bg-slate-50 border border-slate-200 transition-colors">
            View all brands
          </Link>
          {hasPermission('settings.billing') && (
            <Link href="/dashboard/usage" className="inline-flex items-center gap-2 px-5 py-2.5 bg-white text-slate-700 rounded-xl text-sm font-medium hover:bg-slate-50 border border-slate-200 transition-colors">
              Credits &amp; usage
            </Link>
          )}
          {hasPermission('settings.api_keys') && (
            <Link href="/dashboard/settings#settings-api-config" className="inline-flex items-center gap-2 px-5 py-2.5 bg-white text-slate-700 rounded-xl text-sm font-medium hover:bg-slate-50 border border-slate-200 transition-colors">
              API interface
            </Link>
          )}
        </div>

        {/* Management Center */}
        <div className="mb-8 rounded-2xl border border-slate-200 bg-white/90 shadow-sm">
          <div className="px-6 py-4 border-b border-slate-100">
            <h2 className="text-lg font-semibold text-slate-900">Management Center</h2>
            <p className="text-sm text-slate-500 mt-1">Quick access to partner-admin tools and controls.</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-px bg-slate-100">
            {hasPermission('clients.view') && (
              <Link href="/dashboard/clients" className="bg-white p-4 hover:bg-slate-50 transition-colors">
                <p className="font-medium text-slate-900">Brand Management</p>
                <p className="text-xs text-slate-500 mt-1">Create, edit, and track all brands.</p>
              </Link>
            )}
            {hasPermission('creatives.view') && (
              <Link href="/dashboard/library" className="bg-white p-4 hover:bg-slate-50 transition-colors">
                <p className="font-medium text-slate-900">Media Library</p>
                <p className="text-xs text-slate-500 mt-1">Manage creative files and assets.</p>
              </Link>
            )}
            {(hasPermission('team.invite') || hasPermission('team.manage_roles') || hasPermission('team.remove')) && (
              <Link href="/dashboard/team" className="bg-white p-4 hover:bg-slate-50 transition-colors">
                <p className="font-medium text-slate-900">Team Hub</p>
                <p className="text-xs text-slate-500 mt-1">Invite and manage partner users.</p>
              </Link>
            )}
            <Link href="/dashboard/settings" className="bg-white p-4 hover:bg-slate-50 transition-colors">
              <p className="font-medium text-slate-900">Settings & Security</p>
              <p className="text-xs text-slate-500 mt-1">Profile, password, integrations, API keys.</p>
            </Link>
          </div>
        </div>

        {/* Brand Health Grid */}
        {clients.length > 0 ? (
          <div className="bg-white/90 rounded-2xl border border-slate-200 shadow-sm overflow-hidden backdrop-blur">
            <div className="px-6 py-4 border-b border-slate-100 flex justify-between items-center">
              <h2 className="text-lg font-semibold text-slate-900">Brand health matrix</h2>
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
            <p className="text-sm text-slate-500 mb-6">
              {hasPermission('clients.create')
                ? 'Add your first brand to get a free Pulse Check and see their digital health.'
                : 'No brands have been added yet. Ask a team admin to create your first brand.'}
            </p>
            {hasPermission('clients.create') && (
              <Link href="/dashboard/clients/new" className="inline-flex px-6 py-2.5 bg-indigo-600 text-white rounded-xl font-medium hover:bg-indigo-700 shadow-sm transition-colors">
                Add your first brand
              </Link>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
