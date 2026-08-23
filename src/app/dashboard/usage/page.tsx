"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { useDashboardFetch } from "../DashboardTokenProvider";
import { Breadcrumb } from "@/components/navigation/Breadcrumb";
import { messageFromApi } from "@/lib/errors";
import { enterprisePlanSalesHref, SALES_COMPOSE_LINK_ATTRS } from "@/lib/sales-mailto";
import {
  CREDIT_PACKS,
  CREDIT_WEIGHTS_PUBLIC,
  PLAN_MONTHLY_CREDITS,
  type CreditPack,
} from "@/lib/plans-public-fallback";
import {
  LAUNCH_BUNDLE_SEO_PRICE_USD,
  LAUNCH_BUNDLE_TOTAL_USD,
  LAUNCH_OFFER_COUPON,
} from "@/lib/launch-offer";
import { Dialog } from "@/components/ui/Dialog";
import { notify } from "@/lib/notify";
import { gtagEvent } from "@/lib/analytics/gtag";
import { addonCheckoutNavUrl, messageForCheckoutError } from "@/lib/billing-checkout-links";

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
  agency: { id: string; name: string; plan: string; credits: number | null; creditExempt?: boolean; planLimits?: PlanLimits } | null;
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

interface AddonStatus {
  slug: string;
  displayName: string;
  description: string;
  priceMonthlyCents: number;
  enabled: boolean;
  source: string | null;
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
  const [expandedCredits, setExpandedCredits] = useState(false);
  const [topupLoading, setTopupLoading] = useState(false);
  const [topupMessage, setTopupMessage] = useState<string | null>(null);
  const [permissions, setPermissions] = useState<string[]>([]);
  const [isPlatformAdmin, setIsPlatformAdmin] = useState(false);

  const [availablePlans, setAvailablePlans] = useState<AvailablePlan[]>([]);
  const [showPlanPicker, setShowPlanPicker] = useState(false);
  const [showPackPicker, setShowPackPicker] = useState(false);
  const [changingPlan, setChangingPlan] = useState(false);
  const [planInterval, setPlanInterval] = useState<"monthly" | "annual">("monthly");
  const [launchBundleSeo, setLaunchBundleSeo] = useState(false);

  const [addons, setAddons] = useState<AddonStatus[]>([]);
  const [addonLoading, setAddonLoading] = useState<string | null>(null);

  const hasPermission = (permission: string) => isPlatformAdmin || permissions.includes(permission);

  useEffect(() => {
    apiFetch("/api/auth/session")
      .then((r) => r.json())
      .then((d: { permissions?: string[]; isPlatformAdmin?: boolean }) => {
        setPermissions(Array.isArray(d.permissions) ? d.permissions : []);
        setIsPlatformAdmin(d.isPlatformAdmin === true);
      })
      .catch(() => {
        notify.error("Could not load session permissions");
      });
  }, [apiFetch]);

  const topupParam = searchParams.get("topup");
  const subscriptionParam = searchParams.get("subscription");
  const addonParam = searchParams.get("addon");
  const slugParam = searchParams.get("slug");
  const buyAddonParam = searchParams.get("buyAddon");
  const checkoutErrorParam = searchParams.get("checkoutError");
  const resumeAddonStarted = useRef(false);

  useEffect(() => {
    if (subscriptionParam === "success") {
      gtagEvent("paid_conversion", { source: "stripe_checkout" });
      setTopupMessage("Subscription activated! Your plan has been updated.");
      window.history.replaceState({}, "", "/dashboard/usage");
      apiFetch("/api/agency/usage").then((res) => (res.ok ? res.json() : null)).then((d) => d && setData(d)).catch(() => {
        notify.error("Could not refresh usage data");
      });
    } else if (topupParam === "success") {
      setTopupMessage("Credits added successfully. Your balance has been updated.");
      window.history.replaceState({}, "", "/dashboard/usage");
      apiFetch("/api/agency/usage").then((res) => (res.ok ? res.json() : null)).then((d) => d && setData(d)).catch(() => {
        notify.error("Could not refresh usage data");
      });
    } else if (topupParam === "cancelled") {
      setTopupMessage("Checkout was cancelled.");
      window.history.replaceState({}, "", "/dashboard/usage");
    } else if (addonParam === "success") {
      setTopupMessage(`Add-on activated! ${slugParam ?? ""}`);
      window.history.replaceState({}, "", "/dashboard/usage");
      loadAddons();
    }
  }, [topupParam, subscriptionParam, addonParam, slugParam, apiFetch]);

  useEffect(() => {
    if (!checkoutErrorParam) return;
    notify.error(messageForCheckoutError(checkoutErrorParam));
    window.history.replaceState({}, "", "/dashboard/usage");
  }, [checkoutErrorParam]);

  useEffect(() => {
    if (resumeAddonStarted.current || !buyAddonParam) return;
    resumeAddonStarted.current = true;
    window.location.assign(addonCheckoutNavUrl(buyAddonParam, "/dashboard/usage"));
  }, [buyAddonParam]);

  const routerRef = useRef(router);
  routerRef.current = router;

  const loadUsage = useCallback(() => {
    setErrorStatus(null);
    apiFetch("/api/agency/usage")
      .then((res) => {
        if (res.status === 401) { routerRef.current.push("/auth/login"); return { _status: 401 }; }
        if (res.status === 502 || res.status === 503) { setErrorStatus(res.status); return null; }
        if (res.status === 400 || res.status === 403) return null;
        return res.json();
      })
      .then((d) => (d && !("_status" in d) ? setData(d) : setData(null)))
      .catch(() => setData(null))
      .finally(() => setLoading(false));
  }, [apiFetch]);

  const loadAddons = useCallback(() => {
    apiFetch("/api/agency/addons")
      .then((r) => r.ok ? r.json() : { addons: [] })
      .then((d: { addons?: AddonStatus[] }) => setAddons(d.addons ?? []))
      .catch(() => setAddons([]));
  }, [apiFetch]);

  useEffect(() => { loadUsage(); loadAddons(); }, [loadUsage, loadAddons]);

  const handleTopUp = async (pack?: CreditPack) => {
    setTopupMessage(null);
    setTopupLoading(true);
    try {
      const res = await apiFetch("/api/billing/checkout-session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(pack ? { packId: pack.id } : {}),
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.url) { window.location.href = json.url; return; }
      if (res.status === 401) {
        routerRef.current.push("/auth/login?callbackUrl=" + encodeURIComponent("/dashboard/usage"));
        return;
      }
      setTopupMessage(messageFromApi(res.status, json?.error));
    } finally {
      setTopupLoading(false);
    }
  };

  const handleAddonPurchase = (slug: string) => {
    setAddonLoading(slug);
    window.location.assign(addonCheckoutNavUrl(slug, "/dashboard/usage"));
  };

  const loadPlans = async () => {
    try {
      const res = await fetch("/api/plans");
      if (res.ok) { const plans = await res.json(); setAvailablePlans(Array.isArray(plans) ? plans : []); }
    } catch { setAvailablePlans([]); }
  };

  const openPlanPicker = () => { loadPlans(); setShowPlanPicker(true); };

  const [portalLoading, setPortalLoading] = useState(false);
  const handleManageSubscription = async () => {
    setPortalLoading(true);
    try {
      const res = await apiFetch("/api/billing/portal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.url) {
        window.location.href = json.url;
        return;
      }
      setTopupMessage(json?.error ?? "Failed to open billing portal.");
    } catch {
      setTopupMessage("Failed to open billing portal.");
    } finally {
      setPortalLoading(false);
    }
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
      if (res.ok) { setTopupMessage(`Plan changed to ${planSlug}.`); setShowPlanPicker(false); loadUsage(); }
      else { const json = await res.json().catch(() => ({})); setTopupMessage(messageFromApi(res.status, json?.error)); }
    } catch { setTopupMessage("Failed to change plan."); } finally { setChangingPlan(false); }
  };

  const handleSubscriptionCheckout = async (planSlug: string, bundleSeo = false) => {
    setChangingPlan(true);
    try {
      const agencyPlan = data?.agency?.plan ?? "launch";
      const useLaunchOffer = planSlug === "pro" && agencyPlan === "launch";
      const res = await apiFetch("/api/billing/subscription-checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          plan: planSlug,
          interval: planInterval,
          ...(useLaunchOffer ? { couponCode: LAUNCH_OFFER_COUPON, bundleSeo: bundleSeo || launchBundleSeo } : {}),
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.url) window.location.href = json.url;
      else if (res.status === 401) {
        routerRef.current.push("/auth/login?callbackUrl=" + encodeURIComponent("/dashboard/usage"));
      } else setTopupMessage(messageFromApi(res.status, json?.error));
    } finally { setChangingPlan(false); }
  };

  if (loading) {
    return (<div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950"><p className="text-slate-500 dark:text-slate-400 font-medium">Loading usage...</p></div>);
  }

  if (!data) {
    const isBackendUnreachable = errorStatus === 502 || errorStatus === 503;
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 p-8">
        <div className="max-w-4xl mx-auto">
          {isBackendUnreachable ? (
            <p className="text-slate-600 dark:text-slate-300">Usage service is temporarily unavailable. Please try again in a few moments.</p>
          ) : isPlatformAdmin ? (
            <div>
              <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100 mb-4">Subscription &amp; Billing</h1>
              <div className="bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800 rounded-xl p-6">
                <p className="font-medium text-indigo-900 dark:text-indigo-100 mb-2">Platform Administrator</p>
                <p className="text-sm text-indigo-800 dark:text-indigo-200 mb-4">Manage plans and credits for all partner agencies from the Admin Panel.</p>
                <div className="flex flex-wrap gap-3">
                  <Link href="/admin" className="px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm font-medium hover:bg-indigo-700 transition-colors">Open Admin Panel</Link>
                  <Link href="/admin/plans" className="px-4 py-2 bg-white dark:bg-slate-900 border border-indigo-200 dark:border-indigo-800 text-indigo-700 dark:text-indigo-300 rounded-lg text-sm font-medium hover:bg-indigo-50 dark:hover:bg-indigo-950/50 transition-colors">Manage Plan Templates</Link>
                </div>
              </div>
            </div>
          ) : (
            <p className="text-slate-600 dark:text-slate-300">You don&apos;t have access to usage data. This view is available for partner accounts with an active plan.</p>
          )}
          <Link href="/dashboard/clients" className="mt-4 inline-block text-indigo-600 hover:underline">Back to Brands</Link>
        </div>
      </div>
    );
  }

  const { agency, usageTypes, byClient, totals } = data;
  const currentPlan = agency?.plan ?? "launch";
  const monthlyCredits = PLAN_MONTHLY_CREDITS[currentPlan];
  const credits = agency?.credits ?? 0;
  const creditPercent = monthlyCredits != null && monthlyCredits > 0 ? Math.min(100, Math.round((credits / monthlyCredits) * 100)) : null;
  const isLow = creditPercent != null && creditPercent <= 20;

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 p-8">
      <div className="max-w-6xl mx-auto">
        <Breadcrumb items={[{ label: "Dashboard", href: "/dashboard" }, { label: "Billing" }]} />
        <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100 mb-2 mt-3">Subscription &amp; Billing</h1>
        <p className="text-slate-600 dark:text-slate-300 mb-8">Manage your subscription, AI credits, add-ons, and per-brand usage.</p>

        {/* Quick nav */}
        <div className="mb-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-px rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-200 dark:bg-slate-800 overflow-hidden">
          {hasPermission("clients.view") && (<a href="/dashboard/clients" className="bg-white dark:bg-slate-900 p-3 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"><p className="text-sm font-semibold text-slate-900 dark:text-slate-100">Brand Management</p><p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Manage all brands and operations.</p></a>)}
          {hasPermission("creatives.view") && (<a href="/dashboard/library" className="bg-white dark:bg-slate-900 p-3 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"><p className="text-sm font-semibold text-slate-900 dark:text-slate-100">Media Library</p><p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Manage creative files and assets.</p></a>)}
          {(hasPermission("team.invite") || hasPermission("team.manage_roles") || hasPermission("team.remove")) && (<a href="/dashboard/team" className="bg-white dark:bg-slate-900 p-3 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"><p className="text-sm font-semibold text-slate-900 dark:text-slate-100">Team Hub</p><p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Invite and manage partner users.</p></a>)}
          <a href="/dashboard/settings" className="bg-white dark:bg-slate-900 p-3 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"><p className="text-sm font-semibold text-slate-900 dark:text-slate-100">Settings & Security</p><p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Profile, API, integrations, privacy.</p></a>
        </div>

        {topupMessage && (
          <div
            className={`mb-6 p-4 rounded-lg border text-sm ${
              topupMessage.toLowerCase().includes("success")
                ? "bg-green-50 border-green-200 text-green-800"
                : topupMessage.toLowerCase().includes("cancel")
                  ? "bg-amber-50 border-amber-200 text-amber-800"
                  : "bg-red-50 border-red-200 text-red-800"
            }`}
          >
            {topupMessage}
          </div>
        )}

        {/* Plan + Credits Overview */}
        <section className="mb-8">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-4">
            {/* Plan card */}
            <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 p-4">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wide">Current plan</p>
              <p className="text-lg font-bold text-slate-900 dark:text-slate-100 capitalize">{currentPlan}</p>
              <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1">
                <button type="button" onClick={openPlanPicker} className="text-sm font-medium text-indigo-600 hover:text-indigo-700">Change plan</button>
                {currentPlan !== "free" && currentPlan !== "starter" && (
                  <button type="button" onClick={handleManageSubscription} disabled={portalLoading} className="text-sm font-medium text-slate-600 dark:text-slate-300 hover:text-slate-800 dark:hover:text-slate-200 disabled:opacity-50">
                    {portalLoading ? "Opening..." : "Manage subscription"}
                  </button>
                )}
              </div>
            </div>

            {/* Credits card with progress bar */}
            <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 p-4 sm:col-span-2">
              <div className="flex items-center justify-between mb-1">
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wide">AI Credits</p>
                <button
                  type="button"
                  onClick={() => setShowPackPicker(!showPackPicker)}
                  disabled={topupLoading}
                  className="text-sm font-medium text-indigo-600 hover:text-indigo-700 disabled:opacity-50"
                >
                  Top up
                </button>
              </div>
              <div className="flex items-baseline gap-2 mb-2">
                <span className="text-2xl font-bold text-slate-900 dark:text-slate-100">{credits}</span>
                {monthlyCredits != null && (
                  <span className="text-sm text-slate-500 dark:text-slate-400">/ {monthlyCredits} included monthly</span>
                )}
                {agency?.creditExempt && (
                  <span className="text-xs bg-emerald-50 text-emerald-700 px-2 py-0.5 rounded-full font-medium">Unlimited</span>
                )}
              </div>
              {creditPercent != null && (
                <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{
                      width: `${100 - creditPercent}%`,
                      background: isLow ? "#ef4444" : creditPercent <= 50 ? "#f59e0b" : "#22c55e",
                    }}
                  />
                </div>
              )}
              {creditPercent != null && (
                <p className="text-[11px] mt-1" style={{ color: isLow ? "#ef4444" : "#94a3b8" }}>
                  {isLow ? "Running low — top up or upgrade" : `${creditPercent}% remaining this month`}
                </p>
              )}
            </div>

            {/* Brands card */}
            <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 p-4">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wide">Brands</p>
              <p className="text-lg font-bold text-slate-900 dark:text-slate-100">
                {totals.clients}
                {agency?.planLimits?.maxClients != null && agency.planLimits.maxClients > 0 && (
                  <span className="text-slate-500 dark:text-slate-400 font-normal text-sm"> / {agency.planLimits.maxClients}</span>
                )}
              </p>
            </div>
          </div>

          {/* Credit Pack Picker */}
          {showPackPicker && (
            <div className="mb-6 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-md overflow-hidden">
              <div className="px-6 py-4 bg-gradient-to-r from-indigo-600 to-violet-600 flex items-center justify-between">
                <div>
                  <h3 className="text-lg font-semibold text-white">Buy credit pack</h3>
                  <p className="text-indigo-100 text-xs mt-0.5">One-time purchase — credits are added instantly.</p>
                </div>
                <button type="button" onClick={() => setShowPackPicker(false)} className="text-white/70 hover:text-white p-1" aria-label="Close">
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" /></svg>
                </button>
              </div>
              <div className="p-6 grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {CREDIT_PACKS.map((pack) => (
                  <div key={pack.id} className="rounded-xl border-2 border-slate-200 dark:border-slate-700 p-4 text-center relative hover:border-indigo-200 dark:hover:border-indigo-700 transition-all">
                    {pack.badge && (
                      <span className="absolute -top-2.5 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-indigo-600 text-white">
                        {pack.badge}
                      </span>
                    )}
                    <div className="text-xs font-bold uppercase tracking-wide text-slate-400 dark:text-slate-500 mb-2">{pack.name}</div>
                    <div className="text-2xl font-bold text-slate-900 dark:text-slate-100 mb-0.5">{pack.credits}</div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 mb-2">credits</div>
                    <div className="text-lg font-bold text-slate-900 dark:text-slate-100 mb-0.5">${(pack.priceCents / 100).toFixed(0)}</div>
                    <div className="text-[11px] text-slate-400 dark:text-slate-500 mb-3">{pack.perCreditCost}/credit</div>
                    <button
                      type="button"
                      onClick={() => handleTopUp(pack)}
                      disabled={topupLoading}
                      className="w-full py-2 rounded-lg text-sm font-medium bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-50 transition-colors"
                    >
                      {topupLoading ? "Redirecting…" : "Buy"}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Plan picker modal */}
          {showPlanPicker && (
            <PlanPickerModal
              plans={availablePlans}
              currentPlan={currentPlan}
              isPlatformAdmin={isPlatformAdmin}
              interval={planInterval}
              onIntervalChange={setPlanInterval}
              changing={changingPlan}
              launchBundleSeo={launchBundleSeo}
              onLaunchBundleSeoChange={setLaunchBundleSeo}
              onSelectPlan={(slug) =>
                isPlatformAdmin ? handleAdminPlanChange(slug) : handleSubscriptionCheckout(slug, launchBundleSeo)
              }
              onClose={() => setShowPlanPicker(false)}
            />
          )}

          {/* Credit weights accordion */}
          <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 overflow-hidden mb-4">
            <button
              type="button"
              onClick={() => setExpandedCredits(!expandedCredits)}
              className="w-full px-4 py-3 text-left flex items-center justify-between bg-slate-50 dark:bg-slate-950 hover:bg-slate-100 dark:hover:bg-slate-800 border-b border-slate-200 dark:border-slate-700"
            >
              <span className="font-medium text-slate-900 dark:text-slate-100">How credits work — cost per AI action</span>
              <span className="text-slate-500 dark:text-slate-400">{expandedCredits ? "▼" : "▶"}</span>
            </button>
            {expandedCredits && (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950">
                      <th className="text-left px-4 py-2.5 font-medium text-slate-700 dark:text-slate-300">AI Action</th>
                      <th className="text-center px-4 py-2.5 font-medium text-slate-700 dark:text-slate-300 w-[80px]">Credits</th>
                      <th className="text-left px-4 py-2.5 font-medium text-slate-700 dark:text-slate-300">Description</th>
                    </tr>
                  </thead>
                  <tbody>
                    {CREDIT_WEIGHTS_PUBLIC.map((w) => (
                      <tr key={w.action} className="border-b border-slate-100 dark:border-slate-800 hover:bg-slate-50/50 dark:hover:bg-slate-800/50">
                        <td className="px-4 py-2 font-medium text-slate-900 dark:text-slate-100">{w.label}</td>
                        <td className="text-center px-4 py-2 font-bold text-indigo-600">{w.credits}</td>
                        <td className="px-4 py-2 text-slate-600 dark:text-slate-300">{w.description}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Usage types accordion */}
          <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 overflow-hidden">
            <button
              type="button"
              onClick={() => setExpandedTypes(!expandedTypes)}
              className="w-full px-4 py-3 text-left flex items-center justify-between bg-slate-50 dark:bg-slate-950 hover:bg-slate-100 dark:hover:bg-slate-800 border-b border-slate-200 dark:border-slate-700"
            >
              <span className="font-medium text-slate-900 dark:text-slate-100">Usage types — what counts toward effort and cost</span>
              <span className="text-slate-500 dark:text-slate-400">{expandedTypes ? "▼" : "▶"}</span>
            </button>
            {expandedTypes && (
              <div className="p-4 border-b border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-950/50">
                <ul className="space-y-3 text-sm">
                  {usageTypes.map((t) => (
                    <li key={t.id} className="flex gap-3">
                      <span className="font-medium text-slate-700 dark:text-slate-300 min-w-[140px]">{t.label}</span>
                      <span className="text-slate-600 dark:text-slate-300">{t.description}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </section>

        {/* Add-ons Section */}
        {addons.length > 0 && (
          <section className="mb-8">
            <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100 mb-4">Feature add-ons</h2>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {addons.map((a) => (
                <div key={a.slug} className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 p-4 flex flex-col">
                  <div className="flex items-center justify-between mb-1">
                    <h3 className="font-semibold text-slate-900 dark:text-slate-100">{a.displayName}</h3>
                    {a.enabled && (
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700">
                        {a.source === "plan" ? "Included" : a.source === "grandfathered" ? "Grandfathered" : "Active"}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mb-3 flex-1">{a.description}</p>
                  {a.enabled ? (
                    <div className="text-xs text-emerald-600 font-medium">
                      {a.source === "plan" ? `Included in your ${currentPlan} plan` : "Active subscription"}
                    </div>
                  ) : ["seo_tools", "google_integration", "client_portal", "video_generation"].includes(a.slug) ? (
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-bold text-slate-900 dark:text-slate-100">${(a.priceMonthlyCents / 100).toFixed(0)}/mo</span>
                      <button
                        type="button"
                        onClick={() => handleAddonPurchase(a.slug)}
                        disabled={addonLoading === a.slug}
                        className="px-3 py-1.5 rounded-lg text-xs font-medium bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-50 transition-colors"
                      >
                        {addonLoading === a.slug ? "Redirecting…" : "Add to plan"}
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-bold text-slate-900 dark:text-slate-100">${(a.priceMonthlyCents / 100).toFixed(0)}/mo</span>
                      <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">Upgrade plan to unlock</span>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Usage by brand table */}
        <section className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 overflow-hidden">
          <h2 className="px-4 py-3 font-semibold text-slate-900 dark:text-slate-100 border-b border-slate-200 dark:border-slate-700">Usage by brand</h2>
          {byClient.length === 0 ? (
            <p className="p-6 text-slate-500 dark:text-slate-400">No brands yet. Usage will appear here once you add brands.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950">
                    <th className="text-left px-4 py-3 font-medium text-slate-700 dark:text-slate-300">Brand</th>
                    {COLUMNS.map((col) => (
                      <th key={col.key} className="text-right px-3 py-3 font-medium text-slate-700 dark:text-slate-300 whitespace-nowrap" title={col.description}>{col.label}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {byClient.map((row) => (
                    <tr key={row.clientId} className="border-b border-slate-100 dark:border-slate-800 hover:bg-slate-50/50 dark:hover:bg-slate-800/50">
                      <td className="px-4 py-3"><Link href={`/dashboard/${row.clientId}`} className="font-medium text-indigo-600 hover:underline">{row.businessName}</Link></td>
                      {COLUMNS.map((col) => (<td key={col.key} className="text-right px-3 py-3 text-slate-700 dark:text-slate-300 tabular-nums">{row.usage[col.key]}</td>))}
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t-2 border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-medium">
                    <td className="px-4 py-3 text-slate-900 dark:text-slate-100">Total</td>
                    {COLUMNS.map((col) => (<td key={col.key} className="text-right px-3 py-3 text-slate-900 dark:text-slate-100 tabular-nums">{totals[col.key]}</td>))}
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
        </section>

        {isPlatformAdmin && (
          <div className="mt-6 p-4 bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800 rounded-xl">
            <p className="text-sm text-indigo-800 dark:text-indigo-200">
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
  plans, currentPlan, isPlatformAdmin, interval, onIntervalChange, changing, launchBundleSeo, onLaunchBundleSeoChange, onSelectPlan, onClose,
}: {
  plans: AvailablePlan[];
  currentPlan: string;
  isPlatformAdmin: boolean;
  interval: "monthly" | "annual";
  onIntervalChange: (v: "monthly" | "annual") => void;
  changing: boolean;
  launchBundleSeo: boolean;
  onLaunchBundleSeoChange: (v: boolean) => void;
  onSelectPlan: (slug: string) => void;
  onClose: () => void;
}) {
  const desc = isPlatformAdmin
    ? "As a platform admin, plan changes take effect immediately."
    : "Select a plan to proceed to checkout.";
  return (
    <Dialog open title="Change plan" description={desc} onClose={onClose} maxWidth="max-w-5xl">
      {!isPlatformAdmin && (
        <div className="flex justify-center gap-2 mb-4 -mt-1">
          <button type="button" onClick={() => onIntervalChange("monthly")} className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${interval === "monthly" ? "bg-indigo-600 text-white" : "bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700"}`}>Monthly</button>
          <button type="button" onClick={() => onIntervalChange("annual")} className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${interval === "annual" ? "bg-indigo-600 text-white" : "bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700"}`}>Annual (save ~20%)</button>
        </div>
      )}
      {!isPlatformAdmin && currentPlan === "launch" && (
        <label className="flex items-start gap-3 mb-4 rounded-xl border border-indigo-200 dark:border-indigo-800 bg-indigo-50/80 dark:bg-indigo-950/40 p-3 text-sm cursor-pointer">
          <input
            type="checkbox"
            checked={launchBundleSeo}
            onChange={(e) => onLaunchBundleSeoChange(e.target.checked)}
            className="mt-0.5 rounded border-slate-300"
          />
          <span className="text-indigo-900 dark:text-indigo-100">
            Add SEO Tools for <strong>${LAUNCH_BUNDLE_SEO_PRICE_USD}/mo</strong> (normally $9) — Launch bundle total{" "}
            <strong>${LAUNCH_BUNDLE_TOTAL_USD}/mo</strong>
          </span>
        </label>
      )}
      {plans.length === 0 ? (
        <p className="text-slate-500 dark:text-slate-400 text-sm text-center py-4">Loading plans...</p>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {plans.map((p) => {
            const isCurrent = p.plan === currentPlan;
            const price = interval === "annual" ? p.priceAnnualCents : p.priceMonthlyCents;
            const hasStripe = interval === "annual" ? !!p.stripePriceIdAnnual : !!p.stripePriceIdMonthly;
            const isEnt = p.plan === "enterprise";
            const canSelect = isPlatformAdmin || hasStripe || (price === 0);
            return (
              <div key={p.plan} className={`rounded-xl border-2 p-4 transition-all flex flex-col h-full ${isCurrent ? "border-indigo-400 dark:border-indigo-500 bg-indigo-50/50 dark:bg-indigo-950/40 ring-1 ring-indigo-200 dark:ring-indigo-800" : "border-slate-200 dark:border-slate-700 hover:border-indigo-200 dark:hover:border-indigo-700 hover:shadow-sm"}`}>
                <div className="flex items-center justify-between mb-2">
                  <h4 className="font-semibold text-slate-900 dark:text-slate-100">{p.displayName}</h4>
                  {isCurrent && (<span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-indigo-100 dark:bg-indigo-900/60 text-indigo-700 dark:text-indigo-300">Current</span>)}
                </div>
                {p.description && (<p className="text-xs text-slate-500 dark:text-slate-400 mb-3">{p.description}</p>)}
                <div className="mb-3">
                  {price != null && price > 0 ? (
                    <span className="text-xl font-bold text-slate-900 dark:text-slate-100">${(price / 100).toFixed(0)}<span className="text-xs font-normal text-slate-500 dark:text-slate-400">/{interval === "annual" ? "yr" : "mo"}</span></span>
                  ) : price === 0 ? (
                    <span className="text-xl font-bold text-emerald-600">Free</span>
                  ) : (
                    <span className="text-xl font-bold text-slate-900 dark:text-slate-100">Custom</span>
                  )}
                </div>
                <ul className="text-xs text-slate-600 dark:text-slate-300 space-y-1 mb-4 flex-1">
                  <li>{p.maxClients != null ? `${p.maxClients || "Unlimited"} brands` : "Unlimited brands"}</li>
                  <li>{p.maxContentPerMonth != null ? `${p.maxContentPerMonth} content/mo` : "Unlimited content"}</li>
                  <li>{p.maxTeamMembers != null ? `${p.maxTeamMembers} team members` : "Unlimited team"}</li>
                  {p.adManagement && <li className="text-indigo-600">Ad management</li>}
                  {p.trendIntelligence && <li className="text-indigo-600">Trend intelligence</li>}
                  {p.apiAccess && <li className="text-indigo-600">API access</li>}
                  {p.whiteLabel && <li className="text-indigo-600">White-label</li>}
                  {p.clientPortal && <li className="text-indigo-600">Client portal</li>}
                  {p.prioritySupport && <li className="text-indigo-600">Priority support</li>}
                </ul>
                {isCurrent ? (
                  <div className="mt-auto text-center py-2 text-xs text-indigo-600 font-medium">Active plan</div>
                ) : canSelect && !isEnt ? (
                  <button type="button" onClick={() => onSelectPlan(p.plan)} disabled={changing} className="mt-auto w-full py-2 rounded-lg text-sm font-medium bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-50 transition-colors">
                    {changing ? "Switching..." : isPlatformAdmin ? "Switch" : `Subscribe — $${((price ?? 0) / 100).toFixed(0)}/${interval === "annual" ? "yr" : "mo"}`}
                  </button>
                ) : (
                  <a href={enterprisePlanSalesHref()} {...SALES_COMPOSE_LINK_ATTRS} className="mt-auto block w-full text-center py-2 rounded-lg text-sm font-medium border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors">
                    {isEnt ? "Talk to us" : "Contact sales"}
                  </a>
                )}
              </div>
            );
          })}
        </div>
      )}
    </Dialog>
  );
}
