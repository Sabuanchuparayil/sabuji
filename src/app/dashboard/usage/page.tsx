"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { useDashboardFetch } from "../DashboardTokenProvider";
import { messageFromApi } from "@/lib/errors";

export type UsageType =
  | "clients"
  | "strategy"
  | "content_items"
  | "campaigns"
  | "creatives"
  | "platform_connections"
  | "stakeholders"
  | "requirements"
  | "social_handles"
  | "brand_assets";

export interface PlanLimits {
  maxClients?: number;
  maxContentPerMonth?: number;
}

export interface UsageResponse {
  agency: { id: string; name: string; plan: string; credits: number | null; planLimits?: PlanLimits } | null;
  usageTypes: { id: UsageType; label: string; description?: string }[];
  byClient: { clientId: string; businessName: string; usage: Record<UsageType, number> }[];
  totals: Record<UsageType, number> & { content_items_this_month?: number };
}

const COLUMNS: { key: UsageType; label: string; description?: string }[] = [
  { key: "strategy", label: "AI strategy" },
  { key: "content_items", label: "Content items" },
  { key: "campaigns", label: "Campaigns" },
  { key: "creatives", label: "Creatives" },
  { key: "platform_connections", label: "Connections" },
  { key: "stakeholders", label: "Stakeholders" },
  { key: "requirements", label: "Requirements" },
  { key: "social_handles", label: "Social handles" },
  { key: "brand_assets", label: "Brand assets" },
];

export default function UsagePage() {
  const apiFetch = useDashboardFetch();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [data, setData] = useState<UsageResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorStatus, setErrorStatus] = useState<number | null>(null);
  const [expandedTypes, setExpandedTypes] = useState(false);
  const [topupLoading, setTopupLoading] = useState(false);
  const [topupMessage, setTopupMessage] = useState<string | null>(null);
  const [permissions, setPermissions] = useState<string[]>([]);
  const [isPlatformAdmin, setIsPlatformAdmin] = useState(false);

  const hasPermission = (permission: string) => isPlatformAdmin || permissions.includes(permission);

  useEffect(() => {
    apiFetch("/api/auth/session")
      .then((r) => r.json())
      .then((d: { permissions?: string[]; isPlatformAdmin?: boolean }) => {
        setPermissions(Array.isArray(d.permissions) ? d.permissions : []);
        setIsPlatformAdmin(d.isPlatformAdmin === true);
      })
      .catch(() => {});
  }, [apiFetch]);

  useEffect(() => {
    const topup = searchParams.get("topup");
    const subscription = searchParams.get("subscription");
    if (subscription === "success") {
      setTopupMessage("Subscription activated! Your plan has been updated.");
      window.history.replaceState({}, "", "/dashboard/usage");
      apiFetch("/api/agency/usage")
        .then((res) => (res.ok ? res.json() : null))
        .then((d) => d && setData(d))
        .catch(() => {});
    } else if (topup === "success") {
      setTopupMessage("Credits added successfully. Your balance has been updated.");
      window.history.replaceState({}, "", "/dashboard/usage");
      apiFetch("/api/agency/usage")
        .then((res) => (res.ok ? res.json() : null))
        .then((d) => d && setData(d))
        .catch(() => {});
    } else if (topup === "cancelled") {
      setTopupMessage("Checkout was cancelled.");
      window.history.replaceState({}, "", "/dashboard/usage");
    }
  }, [searchParams, apiFetch]);

  useEffect(() => {
    setErrorStatus(null);
    apiFetch("/api/agency/usage")
      .then((res) => {
        if (res.status === 401) {
          router.push("/auth/login");
          return { _status: 401 };
        }
        // 502/503 = backend unreachable — show friendly message, don't redirect (not auth failure)
        if (res.status === 502 || res.status === 503) {
          setErrorStatus(res.status);
          return null;
        }
        if (res.status === 400 || res.status === 403) {
          return null;
        }
        return res.json();
      })
      .then((d) => (d && !("_status" in d) ? setData(d) : setData(null)))
      .catch(() => setData(null))
      .finally(() => setLoading(false));
  }, [router, apiFetch]);

  const handleTopUp = async () => {
    setTopupMessage(null);
    setTopupLoading(true);
    try {
      const res = await apiFetch("/api/billing/checkout-session", {
        method: "POST",
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.url) {
        window.location.href = json.url;
        return;
      }
      setTopupMessage(messageFromApi(res.status, json?.error));
    } finally {
      setTopupLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <p className="text-slate-500 font-medium">Loading usage…</p>
      </div>
    );
  }

  if (!data) {
    const isBackendUnreachable = errorStatus === 502 || errorStatus === 503;
    return (
      <div className="min-h-screen bg-slate-50 p-8">
        <div className="max-w-4xl mx-auto">
          {isBackendUnreachable ? (
            <p className="text-slate-600">Usage service is temporarily unavailable. Please try again in a few moments.</p>
          ) : (
            <p className="text-slate-600">You don't have access to usage data. This view is available for partner accounts with an active plan.</p>
          )}
          <Link href="/dashboard/clients" className="mt-4 inline-block text-indigo-600 hover:underline">Back to Brands</Link>
        </div>
      </div>
    );
  }

  const { agency, usageTypes, byClient, totals } = data;

  return (
    <div className="min-h-screen bg-slate-50 p-8">
      <div className="max-w-6xl mx-auto">
        <h1 className="text-2xl font-bold text-slate-900 mb-2">Credits &amp; Plans</h1>
        <p className="text-slate-600 mb-8">
          Per-brand usage breakdown for assessing effort and cost. Use this view to see how each usage type contributes across brands.
        </p>
        <div className="mb-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-px rounded-xl border border-slate-200 bg-slate-200 overflow-hidden">
          {hasPermission("clients.view") && (
            <a href="/dashboard/clients" className="bg-white p-3 hover:bg-slate-50 transition-colors">
              <p className="text-sm font-semibold text-slate-900">Brand Management</p>
              <p className="text-xs text-slate-500 mt-1">Manage all brands and operations.</p>
            </a>
          )}
          {hasPermission("creatives.view") && (
            <a href="/dashboard/library" className="bg-white p-3 hover:bg-slate-50 transition-colors">
              <p className="text-sm font-semibold text-slate-900">Media Library</p>
              <p className="text-xs text-slate-500 mt-1">Manage creative files and assets.</p>
            </a>
          )}
          {(hasPermission("team.invite") || hasPermission("team.manage_roles") || hasPermission("team.remove")) && (
            <a href="/dashboard/team" className="bg-white p-3 hover:bg-slate-50 transition-colors">
              <p className="text-sm font-semibold text-slate-900">Team Hub</p>
              <p className="text-xs text-slate-500 mt-1">Invite and manage partner users.</p>
            </a>
          )}
          <a href="/dashboard/settings" className="bg-white p-3 hover:bg-slate-50 transition-colors">
            <p className="text-sm font-semibold text-slate-900">Settings & Security</p>
            <p className="text-xs text-slate-500 mt-1">Profile, API, integrations, privacy.</p>
          </a>
        </div>

        {topupMessage && (
          <div className="mb-6 p-4 rounded-lg bg-slate-100 border border-slate-200 text-slate-800">
            {topupMessage}
          </div>
        )}

        <section className="mb-8">
          <div className="flex flex-wrap gap-4 mb-4">
            <div className="bg-white rounded-xl border border-slate-200 p-4 min-w-[140px]">
              <p className="text-xs font-medium text-slate-500 uppercase tracking-wide">Partner</p>
              <p className="font-semibold text-slate-900">{agency?.name ?? ''}</p>
              <p className="text-sm text-slate-500">Plan: <span className="capitalize">{agency?.plan ?? "—"}</span> · Credits: {agency?.credits ?? "—"}</p>
              <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1">
                <button
                  type="button"
                  onClick={handleTopUp}
                  disabled={topupLoading}
                  className="text-sm font-medium text-indigo-600 hover:text-indigo-700 disabled:opacity-50"
                >
                  {topupLoading ? "Redirecting…" : "Top up credits"}
                </button>
                <Link href="/pricing" className="text-sm font-medium text-slate-600 hover:text-indigo-700">
                  Change plan
                </Link>
              </div>
            </div>
            <div className="bg-white rounded-xl border border-slate-200 p-4 min-w-[140px]">
              <p className="text-xs font-medium text-slate-500 uppercase tracking-wide">Brands</p>
              <p className="font-semibold text-slate-900">
                {totals.clients}
                {agency?.planLimits?.maxClients != null && agency.planLimits.maxClients > 0 && (
                  <span className="text-slate-500 font-normal"> / {agency.planLimits.maxClients}</span>
                )}
              </p>
            </div>
            {agency?.planLimits?.maxContentPerMonth != null && agency.planLimits.maxContentPerMonth > 0 && (
              <div className="bg-white rounded-xl border border-slate-200 p-4 min-w-[140px]">
                <p className="text-xs font-medium text-slate-500 uppercase tracking-wide">Content this month</p>
                <p className="font-semibold text-slate-900">
                  {totals.content_items_this_month ?? 0} / {agency.planLimits.maxContentPerMonth}
                </p>
              </div>
            )}
          </div>

          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
            <button
              type="button"
              onClick={() => setExpandedTypes(!expandedTypes)}
              className="w-full px-4 py-3 text-left flex items-center justify-between bg-slate-50 hover:bg-slate-100 border-b border-slate-200"
            >
              <span className="font-medium text-slate-900">Usage types — what counts toward effort and cost</span>
              <span className="text-slate-500">{expandedTypes ? "▼" : "▶"}</span>
            </button>
            {expandedTypes && (
              <div className="p-4 border-b border-slate-200 bg-slate-50/50">
                <ul className="space-y-3 text-sm">
                  {usageTypes.map((t: { id: UsageType; label: string; description?: string }) => (
                    <li key={t.id} className="flex gap-3">
                      <span className="font-medium text-slate-700 min-w-[140px]">{t.label}</span>
                      <span className="text-slate-600">{t.description}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </section>

        <section className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <h2 className="px-4 py-3 font-semibold text-slate-900 border-b border-slate-200">Usage by brand</h2>
          {byClient.length === 0 ? (
            <p className="p-6 text-slate-500">No brands yet. Usage will appear here once you add brands.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50">
                    <th className="text-left px-4 py-3 font-medium text-slate-700">Brand</th>
                    {COLUMNS.map((col) => (
                      <th key={col.key} className="text-right px-3 py-3 font-medium text-slate-700 whitespace-nowrap" title={col.description}>
                        {col.label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {byClient.map((row: { clientId: string; businessName: string; usage: Record<UsageType, number> }) => (
                    <tr key={row.clientId} className="border-b border-slate-100 hover:bg-slate-50/50">
                      <td className="px-4 py-3">
                        <Link href={`/dashboard/${row.clientId}`} className="font-medium text-indigo-600 hover:underline">
                          {row.businessName}
                        </Link>
                      </td>
                      {COLUMNS.map((col) => (
                        <td key={col.key} className="text-right px-3 py-3 text-slate-700 tabular-nums">
                          {row.usage[col.key]}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t-2 border-slate-200 bg-slate-50 font-medium">
                    <td className="px-4 py-3 text-slate-900">Total</td>
                    {COLUMNS.map((col) => (
                      <td key={col.key} className="text-right px-3 py-3 text-slate-900 tabular-nums">
                        {totals[col.key]}
                      </td>
                    ))}
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
