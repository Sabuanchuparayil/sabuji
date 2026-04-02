"use client";

import { useEffect, useState, useCallback } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { useDashboardFetch } from "../DashboardTokenProvider";
import { messageFromApi } from "@/lib/errors";
import { enterprisePlanMailto } from "@/lib/sales-mailto";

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

interface AvailablePlan {
  plan: string;
  displayName: string;
  description: string | null;
  maxClients: number | null;
  maxContentPerMonth: number | null;
  maxCampaigns: number | null;
  maxTeamMembers: number | null;
  priceMonthlyCents: number | null;
  priceAnnualCents: number | null;
  stripePriceIdMonthly: string | null;
  stripePriceIdAnnual: string | null;
  adManagement: boolean;
  trendIntelligence: boolean;
  apiAccess: boolean;
  whiteLabel: boolean;
  prioritySupport: boolean;
  clientPortal: boolean;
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

  const [availablePlans, setAvailablePlans] = useState<AvailablePlan[]>([]);
  const [showPlanPicker, setShowPlanPicker] = useState(false);
  const [changingPlan, setChangingPlan] = useState(false);
  const [planInterval, setPlanInterval] = useState<"monthly" | "annual">("monthly");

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

  const loadUsage = useCallback(() => {
    setErrorStatus(null);
    apiFetch("/api/agency/usage")
      .then((res) => {
        if (res.status === 401) {
          router.push("/auth/login");
          return { _status: 401 };
        }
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

  useEffect(() => {
    loadUsage();
  }, [loadUsage]);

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

  const loadPlans = async () => {
    try {
      const res = await fetch("/api/plans");
      if (res.ok) {
        const plans = await res.json();
        setAvailablePlans(Array.isArray(plans) ? plans : []);
      }
    } catch {
      setAvailablePlans([]);
    }
  };

  const openPlanPicker = () => {
    loadPlans();
    setShowPlanPicker(true);
  };

  const handleAdminPlanChange = async (planSlug: string) => {
    if (!data?.agency?.id) return;
    setChangingPlan(true);
    try {
      const res = await apiFetch(`/api/admin/agencies/${data.agency.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan: planSlug }),
      });
      if (res.ok) {
        setTopupMessage(`Plan changed to ${planSlug}. Limits have been updated.`);
        setShowPlanPicker(false);
        loadUsage();
      } else {
        const json = await res.json().catch(() => ({}));
        setTopupMessage(messageFromApi(res.status, json?.error));
      }
    } catch {
      setTopupMessage("Failed to change plan. Please try again.");
    } finally {
      setChangingPlan(false);
    }
  };

  const handleSubscriptionCheckout = async (planSlug: string) => {
    setChangingPlan(true);
    try {
      const res = await apiFetch("/api/billing/subscription-checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan: planSlug, interval: planInterval }),
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.url) {
        window.location.href = json.url;
      } else {
        setTopupMessage(messageFromApi(res.status, json?.error));
      }
    } finally {
      setChangingPlan(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <p className="text-slate-500 font-medium">Loading usage...</p>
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
          ) : isPlatformAdmin ? (
            <div>
              <h1 className="text-2xl font-bold text-slate-900 mb-4">Credits &amp; Plans</h1>
              <div className="bg-indigo-50 border border-indigo-200 rounded-xl p-6">
                <p className="font-medium text-indigo-900 mb-2">Platform Administrator</p>
                <p className="text-sm text-indigo-800 mb-4">
                  As a platform admin, you can manage plans and credits for all partner agencies from the Admin Panel.
                </p>
                <div className="flex flex-wrap gap-3">
                  <Link
                    href="/admin"
                    className="px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm font-medium hover:bg-indigo-700 transition-colors"
                  >
                    Open Admin Panel
                  </Link>
                  <Link
                    href="/admin/plans"
                    className="px-4 py-2 bg-white border border-indigo-200 text-indigo-700 rounded-lg text-sm font-medium hover:bg-indigo-50 transition-colors"
                  >
                    Manage Plan Templates
                  </Link>
                </div>
              </div>
            </div>
          ) : (
            <p className="text-slate-600">You don&apos;t have access to usage data. This view is available for partner accounts with an active plan.</p>
          )}
          <Link href="/dashboard/clients" className="mt-4 inline-block text-indigo-600 hover:underline">Back to Brands</Link>
        </div>
      </div>
    );
  }

  const { agency, usageTypes, byClient, totals } = data;
  const currentPlan = agency?.plan ?? "starter";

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
              <p className="text-sm text-slate-500">Plan: <span className="capitalize font-medium text-slate-700">{currentPlan}</span> · Credits: {agency?.credits ?? "—"}</p>
              <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1">
                <button
                  type="button"
                  onClick={handleTopUp}
                  disabled={topupLoading}
                  className="text-sm font-medium text-indigo-600 hover:text-indigo-700 disabled:opacity-50"
                >
                  {topupLoading ? "Redirecting..." : "Top up credits"}
                </button>
                <button
                  type="button"
                  onClick={openPlanPicker}
                  className="text-sm font-medium text-slate-600 hover:text-indigo-700"
                >
                  Change plan
                </button>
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

          {/* Plan picker modal */}
          {showPlanPicker && (
            <PlanPickerModal
              plans={availablePlans}
              currentPlan={currentPlan}
              isPlatformAdmin={isPlatformAdmin}
              interval={planInterval}
              onIntervalChange={setPlanInterval}
              changing={changingPlan}
              onSelectPlan={(slug) => {
                if (isPlatformAdmin) {
                  handleAdminPlanChange(slug);
                } else {
                  handleSubscriptionCheckout(slug);
                }
              }}
              onClose={() => setShowPlanPicker(false)}
            />
          )}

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

        {isPlatformAdmin && (
          <div className="mt-6 p-4 bg-indigo-50 border border-indigo-200 rounded-xl">
            <p className="text-sm text-indigo-800">
              <span className="font-medium">Admin tools:</span>{" "}
              <Link href="/admin" className="text-indigo-700 font-medium hover:underline">Admin Panel</Link>
              {" · "}
              <Link href="/admin/plans" className="text-indigo-700 font-medium hover:underline">Plan Templates</Link>
            </p>
          </div>
        )}
      </div>
    </div>
  );
}


function PlanPickerModal({
  plans,
  currentPlan,
  isPlatformAdmin,
  interval,
  onIntervalChange,
  changing,
  onSelectPlan,
  onClose,
}: {
  plans: AvailablePlan[];
  currentPlan: string;
  isPlatformAdmin: boolean;
  interval: "monthly" | "annual";
  onIntervalChange: (v: "monthly" | "annual") => void;
  changing: boolean;
  onSelectPlan: (slug: string) => void;
  onClose: () => void;
}) {
  return (
    <div className="mb-6 bg-white rounded-2xl border border-slate-200 shadow-lg overflow-hidden">
      <div className="px-6 py-4 bg-gradient-to-r from-indigo-600 to-violet-600 flex items-center justify-between">
        <div>
          <h3 className="text-lg font-semibold text-white">Change Plan</h3>
          <p className="text-indigo-100 text-xs mt-0.5">
            {isPlatformAdmin
              ? "As a platform admin, plan changes take effect immediately — no billing required."
              : "Select a plan to proceed to checkout."}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="text-white/70 hover:text-white p-1"
          aria-label="Close"
        >
          <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>

      {!isPlatformAdmin && (
        <div className="px-6 py-3 bg-slate-50 border-b border-slate-200 flex justify-center gap-2">
          <button
            type="button"
            onClick={() => onIntervalChange("monthly")}
            className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
              interval === "monthly" ? "bg-indigo-600 text-white" : "bg-white text-slate-600 border border-slate-200"
            }`}
          >
            Monthly
          </button>
          <button
            type="button"
            onClick={() => onIntervalChange("annual")}
            className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
              interval === "annual" ? "bg-indigo-600 text-white" : "bg-white text-slate-600 border border-slate-200"
            }`}
          >
            Annual (save ~20%)
          </button>
        </div>
      )}

      <div className="p-6">
        {plans.length === 0 ? (
          <p className="text-slate-500 text-sm text-center py-4">Loading plans...</p>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {plans.map((p) => {
              const isCurrent = p.plan === currentPlan;
              const price = interval === "annual" ? p.priceAnnualCents : p.priceMonthlyCents;
              const hasStripe = interval === "annual" ? !!p.stripePriceIdAnnual : !!p.stripePriceIdMonthly;
              const canSelect = isPlatformAdmin || hasStripe || (price === 0 && p.plan === "starter");
              return (
                <div
                  key={p.plan}
                  className={`rounded-xl border-2 p-4 transition-all ${
                    isCurrent
                      ? "border-indigo-400 bg-indigo-50/50 ring-1 ring-indigo-200"
                      : "border-slate-200 hover:border-indigo-200 hover:shadow-sm"
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <h4 className="font-semibold text-slate-900">{p.displayName}</h4>
                    {isCurrent && (
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-700">
                        Current
                      </span>
                    )}
                  </div>
                  {p.description && (
                    <p className="text-xs text-slate-500 mb-3">{p.description}</p>
                  )}
                  <div className="mb-3">
                    {price != null && price > 0 ? (
                      <span className="text-xl font-bold text-slate-900">
                        ${(price / 100).toFixed(0)}
                        <span className="text-xs font-normal text-slate-500">/{interval === "annual" ? "yr" : "mo"}</span>
                      </span>
                    ) : price === 0 ? (
                      <span className="text-xl font-bold text-emerald-600">Free</span>
                    ) : (
                      <span className="text-xl font-bold text-slate-900">Custom</span>
                    )}
                  </div>
                  <ul className="text-xs text-slate-600 space-y-1 mb-4">
                    <li>{p.maxClients != null ? `${p.maxClients || "Unlimited"} brands` : "Unlimited brands"}</li>
                    <li>{p.maxContentPerMonth != null ? `${p.maxContentPerMonth} content/mo` : "Unlimited content"}</li>
                    <li>{p.maxTeamMembers != null ? `${p.maxTeamMembers} team members` : "Unlimited team"}</li>
                    {p.adManagement && <li className="text-indigo-600">Ad management</li>}
                    {p.trendIntelligence && <li className="text-indigo-600">Trend intelligence</li>}
                    {p.apiAccess && <li className="text-indigo-600">API access</li>}
                    {p.whiteLabel && <li className="text-indigo-600">White-label</li>}
                    {p.clientPortal && <li className="text-indigo-600">Client Brand Portal</li>}
                    {p.prioritySupport && <li className="text-indigo-600">Priority support</li>}
                  </ul>
                  {isCurrent ? (
                    <div className="text-center py-2 text-xs text-indigo-600 font-medium">Active plan</div>
                  ) : canSelect ? (
                    <button
                      type="button"
                      onClick={() => onSelectPlan(p.plan)}
                      disabled={changing}
                      className="w-full py-2 rounded-lg text-sm font-medium bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-50 transition-colors"
                    >
                      {changing
                        ? "Switching..."
                        : isPlatformAdmin
                          ? "Switch to this plan"
                          : `Subscribe — $${((price ?? 0) / 100).toFixed(0)}/${interval === "annual" ? "yr" : "mo"}`}
                    </button>
                  ) : (
                    <a
                      href={enterprisePlanMailto()}
                      className="block w-full text-center py-2 rounded-lg text-sm font-medium border border-slate-300 text-slate-700 hover:bg-slate-50 transition-colors"
                    >
                      Contact sales
                    </a>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
