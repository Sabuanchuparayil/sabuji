"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { messageFromApi } from "@/lib/errors";
import { notify } from "@/lib/notify";
import { enterprisePlanMailto } from "@/lib/sales-mailto";
import { gtagEvent } from "@/lib/analytics/gtag";
import {
  PUBLIC_PLANS_FALLBACK,
  CREDIT_PACKS,
  FEATURE_ADDONS,
  CREDIT_WEIGHTS_PUBLIC,
  PLAN_MONTHLY_CREDITS,
  type PublicPlan,
} from "@/lib/plans-public-fallback";

interface PricingContentProps {
  variant?: "standalone" | "embedded";
}

export function PricingContent({ variant = "standalone" }: PricingContentProps) {
  const searchParams = useSearchParams();
  const [plans, setPlans] = useState<PublicPlan[]>([]);
  const [loading, setLoading] = useState(true);
  const [subscribing, setSubscribing] = useState<string | null>(null);
  const [interval, setInterval] = useState<"monthly" | "annual">("monthly");
  const [hasSession, setHasSession] = useState<boolean | null>(null);
  const [expandedCredits, setExpandedCredits] = useState(false);
  const [expandedFaq, setExpandedFaq] = useState<string | null>(null);
  const [purchasingAddon, setPurchasingAddon] = useState<string | null>(null);
  const [purchasingPack, setPurchasingPack] = useState<string | null>(null);

  const embedded = variant === "embedded";

  useEffect(() => {
    fetch("/api/plans")
      .then(async (r) => {
        const data = r.ok ? await r.json().catch(() => null) : null;
        if (Array.isArray(data) && data.length > 0) return data as PublicPlan[];
        return PUBLIC_PLANS_FALLBACK;
      })
      .catch(() => PUBLIC_PLANS_FALLBACK)
      .then(setPlans)
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    fetch("/api/auth/session", { credentials: "include" })
      .then(async (r) => {
        const data = await r.json().catch(() => null);
        return !!(data && typeof data === "object" && data.user);
      })
      .then(setHasSession)
      .catch(() => setHasSession(false));
  }, []);

  const cancelledParam = searchParams.get("cancelled");
  useEffect(() => {
    if (cancelledParam === "1") {
      notify.message("Checkout was cancelled. You can subscribe anytime from this page.");
    }
  }, [cancelledParam]);

  const handleSubscribe = async (plan: string) => {
    if (hasSession === false) {
      window.location.href = `/auth/login?next=/pricing&plan=${plan}`;
      return;
    }
    if (hasSession === null) return;
    setSubscribing(plan);
    try {
      const res = await fetch("/api/billing/subscription-checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan, interval }),
        credentials: "include",
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.url) {
        window.location.href = json.url;
      } else if (res.status === 401) {
        window.location.href = `/auth/login?next=/pricing&plan=${plan}`;
      } else {
        notify.error(messageFromApi(res.status, json?.error));
      }
    } catch {
      notify.error("Network error. Please try again.");
    } finally {
      setSubscribing(null);
    }
  };

  const handleAddonPurchase = async (slug: string) => {
    if (hasSession === false) {
      window.location.href = `/auth/login?next=/pricing`;
      return;
    }
    if (hasSession === null) return;
    setPurchasingAddon(slug);
    try {
      const res = await fetch("/api/billing/addon-checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ addonSlug: slug }),
        credentials: "include",
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.url) {
        window.location.href = json.url;
      } else if (res.status === 401) {
        window.location.href = `/auth/login?next=/pricing`;
      } else {
        notify.error(messageFromApi(res.status, json?.error));
      }
    } catch {
      notify.error("Network error. Please try again.");
    } finally {
      setPurchasingAddon(null);
    }
  };

  const handleCreditPurchase = async (packId: string) => {
    if (hasSession === false) {
      window.location.href = `/auth/login?next=/pricing`;
      return;
    }
    if (hasSession === null) return;
    setPurchasingPack(packId);
    try {
      const res = await fetch("/api/billing/checkout-session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ packId }),
        credentials: "include",
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.url) {
        window.location.href = json.url;
      } else if (res.status === 401) {
        window.location.href = `/auth/login?next=/pricing`;
      } else {
        notify.error(messageFromApi(res.status, json?.error));
      }
    } catch {
      notify.error("Network error. Please try again.");
    } finally {
      setPurchasingPack(null);
    }
  };

  if (loading) {
    return (
      <div className="text-center py-16">
        <p style={{ color: embedded ? "var(--muted-foreground)" : undefined }} className={embedded ? "" : "text-slate-500 font-medium"}>Loading plans…</p>
      </div>
    );
  }

  const plansToShow = plans.length > 0 ? plans : PUBLIC_PLANS_FALLBACK;

  const featureList = (p: PublicPlan) => {
    const items: string[] = [];
    if (p.maxClients != null) {
      items.push(p.maxClients === 0 ? "Unlimited brands" : `${p.maxClients} brand${p.maxClients === 1 ? "" : "s"}`);
    } else {
      items.push("Unlimited brands");
    }
    const credits = PLAN_MONTHLY_CREDITS[p.plan];
    if (credits != null) {
      items.push(`${credits} AI credits/mo`);
    } else if (p.plan === "enterprise") {
      items.push("Custom AI credits");
    }
    if (p.maxContentPerMonth != null) items.push(`${p.maxContentPerMonth} content/mo`);
    else if (p.plan === "enterprise") items.push("Unlimited content");
    if (p.maxCampaigns != null && p.maxCampaigns > 0) items.push(`${p.maxCampaigns} campaigns`);
    else if (p.plan === "enterprise") items.push("Unlimited campaigns");
    if (p.maxTeamMembers != null) items.push(`${p.maxTeamMembers} team member${p.maxTeamMembers === 1 ? "" : "s"}`);
    else if (p.plan === "enterprise") items.push("Unlimited team");
    if (p.adManagement) items.push("Ad management");
    if (p.trendIntelligence) items.push("Trend intelligence");
    if (p.socialListening) items.push("Social listening");
    if (p.clientPortal) items.push("Client portal");
    if (p.apiAccess) items.push("API access");
    if (p.whiteLabel) items.push("White-label reports");
    if (p.prioritySupport) items.push("Priority support");
    if (p.webhooks) items.push("Webhooks");
    if (p.plan === "enterprise") {
      items.push("SSO / SAML");
      items.push("Dedicated account manager");
      items.push("SLA guarantee");
    }
    if (p.plan === "launch") {
      items.push("AI video trial: 2 short clips/mo (2–5s, Veo/Kling)");
    }
    return items;
  };

  const intervalBtnStyle = (active: boolean) => {
    if (!embedded) {
      return active
        ? { background: "#4f46e5", color: "#fff" }
        : { background: "#f1f5f9", color: "#64748b", border: "1px solid #e2e8f0" };
    }
    return active
      ? { background: "var(--primary)", color: "#fff" }
      : { background: "var(--background-tertiary)", color: "var(--muted-foreground)", border: "1px solid var(--border)" };
  };

  const isEnterprise = (p: PublicPlan) => p.plan === "enterprise";

  const COMPARISON_FEATURES = [
    { label: "Brands", key: "maxClients", type: "number" as const },
    { label: "AI credits / month", key: "monthlyCredits", type: "credits" as const },
    { label: "Content / month", key: "maxContentPerMonth", type: "number" as const },
    { label: "Campaigns", key: "maxCampaigns", type: "number" as const },
    { label: "Team members", key: "maxTeamMembers", type: "number" as const },
    { label: "Platform connections", key: "maxPlatformConnections", type: "number" as const },
    { label: "Ad management", key: "adManagement", type: "boolean" as const },
    { label: "Trend intelligence", key: "trendIntelligence", type: "boolean" as const },
    { label: "Social listening", key: "socialListening", type: "boolean" as const },
    { label: "Client portal", key: "clientPortal", type: "boolean" as const },
    { label: "API access", key: "apiAccess", type: "boolean" as const },
    { label: "White-label reports", key: "whiteLabel", type: "boolean" as const },
    { label: "Priority support", key: "prioritySupport", type: "boolean" as const },
    { label: "Webhooks", key: "webhooks", type: "boolean" as const },
  ];

  function getCellValue(plan: PublicPlan, feat: (typeof COMPARISON_FEATURES)[0]): string {
    if (feat.key === "monthlyCredits") {
      const c = PLAN_MONTHLY_CREDITS[plan.plan];
      return c == null ? "Custom" : String(c);
    }
    const val = (plan as Record<string, unknown>)[feat.key];
    if (feat.type === "boolean") return val ? "✓" : "—";
    if (val == null) return "Unlimited";
    if (val === 0) return "Unlimited";
    return String(val);
  }

  const FAQ_ITEMS = [
    { id: "switch", q: "Can I switch plans anytime?", a: "Yes. Upgrades take effect immediately. Downgrades apply at the end of your current billing period. You can switch between monthly and annual billing at any time." },
    { id: "brand", q: "What counts as a brand?", a: "A brand is a single business profile that you manage on the platform — whether it's your own business or a client's. Each brand has its own social handles, content calendar, strategy, and analytics." },
    { id: "credits", q: "What happens when I hit my AI credit limit?", a: "You'll see a warning when you're running low. Once you've used all your monthly credits, you can top up instantly with a credit pack — no need to upgrade your plan. Unused credits do not roll over." },
    { id: "card", q: "Do I need a credit card for the free plan?", a: "No. The Launch plan is completely free — no credit card required. You can upgrade to a paid plan whenever you're ready." },
    { id: "addons", q: "Can I add features without upgrading?", a: "Yes. Feature add-ons like SEO Tools, Google Integration, Client Portal, and AI Video Generation can be purchased separately on any plan. If the feature is already included in your plan (for example Enterprise includes AI video), you won't be charged extra for the add-on." },
    { id: "video", q: "How does AI video work on the Launch plan?", a: "Launch includes a small monthly trial of short AI clips (typically 2–5 seconds each) so you can try the feature. Full use is available with the AI Video add-on or on plans that include it; each generation consumes AI credits as shown in the credit table." },
    { id: "agency", q: "Is there a separate plan for agencies?", a: "No. All plans are universal — they work for solo business owners and agencies alike. The difference is how many brands, team members, and credits you need. Scale and Enterprise are designed for multi-brand operations." },
  ];

  return (
    <div className="space-y-16">
      {/* Billing Toggle */}
      <div className="flex justify-center gap-2">
        <button
          type="button"
          onClick={() => setInterval("monthly")}
          className="px-5 py-2.5 rounded-lg text-sm font-semibold transition-all duration-200"
          style={intervalBtnStyle(interval === "monthly")}
        >
          Monthly
        </button>
        <button
          type="button"
          onClick={() => setInterval("annual")}
          className="px-5 py-2.5 rounded-lg text-sm font-semibold transition-all duration-200"
          style={intervalBtnStyle(interval === "annual")}
        >
          Annual (save 20%)
        </button>
      </div>

      {/* Plan Cards — 5 tiers (Launch → Enterprise); responsive grid */}
      <div className="grid gap-5 max-w-[1400px] mx-auto sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        {plansToShow.map((p) => {
          const price = interval === "annual" ? p.priceAnnualCents : p.priceMonthlyCents;
          const isFree = price != null && price === 0;
          const isPopular = p.plan === "growth";
          const isEnt = isEnterprise(p);
          const features = featureList(p);

          return (
            <div
              key={p.plan}
              className="rounded-[20px] p-6 transition-all duration-200 flex flex-col relative"
              style={
                embedded
                  ? {
                      background: isEnt ? "linear-gradient(135deg, var(--background-card), var(--background-tertiary))" : "var(--background-card)",
                      border: isPopular ? "2px solid var(--primary)" : isEnt ? "2px solid var(--primary-alt)" : "1px solid var(--border)",
                      boxShadow: isPopular ? "0 0 30px rgba(108,71,255,0.15)" : undefined,
                    }
                  : {
                      background: isEnt ? "linear-gradient(135deg, #f8fafc, #eef2ff)" : "#fff",
                      border: isPopular ? "2px solid #4f46e5" : isEnt ? "2px solid #6c47ff" : "1px solid #e2e8f0",
                      boxShadow: isPopular ? "0 4px 20px rgba(79,70,229,0.12)" : "0 1px 3px rgba(0,0,0,.06)",
                    }
              }
            >
              {isPopular && (
                <div
                  className="absolute -top-3 left-1/2 -translate-x-1/2 px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider"
                  style={embedded ? { background: "var(--primary)", color: "#fff" } : { background: "#4f46e5", color: "#fff" }}
                >
                  Most Popular
                </div>
              )}

              <div
                className="text-[11px] font-bold tracking-[0.1em] uppercase mb-2"
                style={{ color: embedded ? "var(--subtle-foreground)" : "#94a3b8" }}
              >
                {p.displayName}
              </div>

              {p.description && (
                <p className="text-[13px] mb-3 leading-relaxed min-h-[40px]" style={{ color: embedded ? "var(--muted-foreground)" : "#64748b" }}>
                  {p.description}
                </p>
              )}

              <div className="mb-4">
                {isFree ? (
                  <span
                    className="text-[28px] font-bold"
                    style={{
                      fontFamily: embedded ? "var(--font-display)" : undefined,
                      color: embedded ? "var(--primary-alt)" : "#6c47ff",
                    }}
                  >
                    Free
                  </span>
                ) : price != null && price > 0 ? (
                  <span style={{ fontFamily: embedded ? "var(--font-display)" : undefined }}>
                    <sup className="text-[15px] font-semibold" style={{ color: embedded ? "var(--foreground)" : "#0f172a" }}>$</sup>
                    <span className="text-[34px] font-bold tracking-tight" style={{ color: embedded ? "var(--foreground)" : "#0f172a" }}>
                      {(price / 100).toFixed(0)}
                    </span>
                    <span className="text-[13px] font-normal" style={{ color: embedded ? "var(--subtle-foreground)" : "#94a3b8" }}>/mo</span>
                  </span>
                ) : (
                  <span className="text-[28px] font-bold" style={{ color: embedded ? "var(--foreground)" : "#0f172a" }}>Custom</span>
                )}
              </div>

              {interval === "annual" && !isFree && price != null && price > 0 && (
                <div
                  className="text-[11px] font-medium mb-4"
                  style={{ color: embedded ? "var(--subtle-foreground)" : "#94a3b8" }}
                >
                  Billed annually · save 20%
                </div>
              )}

              <div className="h-px mb-4" style={{ background: embedded ? "var(--border)" : "#e2e8f0" }} />

              <div className="flex flex-col gap-2 mb-6 flex-1">
                {features.map((feat) => (
                  <div key={feat} className="flex items-center gap-2.5 text-[13px]" style={{ color: embedded ? "var(--muted-foreground)" : "#475569" }}>
                    <span
                      className="w-4 h-4 rounded-full flex items-center justify-center text-[9px] shrink-0"
                      style={{
                        background: embedded ? "rgba(0,229,160,0.15)" : "rgba(0,229,160,0.12)",
                        color: embedded ? "var(--primary-alt)" : "#00c896",
                      }}
                    >
                      ✓
                    </span>
                    {feat}
                  </div>
                ))}
              </div>

              {isFree && (
                <Link
                  href="/auth/signup"
                  className="mt-auto block w-full py-[11px] rounded-lg text-[13px] font-semibold text-center no-underline transition-all duration-200"
                  style={
                    embedded
                      ? { background: "rgba(0,229,160,0.1)", color: "var(--primary-alt)", border: "1px solid rgba(0,229,160,0.25)" }
                      : { background: "#f1f5f9", color: "#475569" }
                  }
                >
                  Start free
                </Link>
              )}
              {!isFree && (
                <button
                  type="button"
                  onClick={() => handleSubscribe(p.plan)}
                  disabled={!!subscribing || hasSession === null}
                  className="mt-auto w-full py-[11px] rounded-lg text-[13px] font-semibold text-center transition-all duration-200 disabled:opacity-50"
                  style={
                    embedded
                      ? { background: "var(--primary)", color: "#fff", boxShadow: "0 0 20px rgba(108,71,255,0.3)", border: "none", cursor: "pointer" }
                      : { background: "#4f46e5", color: "#fff", border: "none", cursor: "pointer" }
                  }
                >
                  {subscribing === p.plan
                    ? "Redirecting…"
                    : hasSession === true
                      ? "Subscribe now"
                      : hasSession === false
                        ? "Sign in to subscribe"
                        : "Loading…"}
                </button>
              )}
            </div>
          );
        })}
      </div>

      {/* Enterprise sales — contracts, white-label, custom models */}
      <section
        className="max-w-[1400px] mx-auto rounded-2xl border p-8 sm:p-10"
        style={
          embedded
            ? {
                borderColor: "var(--border)",
                background:
                  "linear-gradient(135deg, var(--background-card), rgba(108,71,255,0.06))",
              }
            : {
                borderColor: "#c7d2fe",
                background: "linear-gradient(135deg, #faf5ff 0%, #eef2ff 55%, #f8fafc 100%)",
              }
        }
      >
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          <div>
            <h3
              className="text-xl sm:text-2xl font-bold mb-2"
              style={{ color: embedded ? "var(--foreground)" : "#1e1b4b" }}
            >
              Enterprise &amp; custom pricing
            </h3>
            <p className="text-sm sm:text-base mb-4 max-w-xl" style={{ color: embedded ? "var(--muted-foreground)" : "#475569" }}>
              Tailored deployments for agencies that need SLAs, white-label delivery, dedicated support, and bespoke AI pipelines.
            </p>
            <ul
              className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[13px] font-medium max-w-xl"
              style={{ color: embedded ? "var(--foreground)" : "#334155" }}
            >
              {["Fully white-label experience", "Dedicated success & escalation", "Custom AI model routing / BYOK", "Uptime SLA & security review"].map(
                (feat) => (
                  <li key={feat} className="flex items-start gap-2">
                    <span className="text-emerald-500 mt-0.5">✓</span>
                    <span>{feat}</span>
                  </li>
                ),
              )}
            </ul>
          </div>
          <div className="shrink-0 flex flex-col sm:flex-row gap-3 lg:flex-col lg:items-stretch">
            <a
              href={enterprisePlanMailto()}
              onClick={() => gtagEvent("demo_request", { source: "pricing_enterprise" })}
              className="inline-flex justify-center items-center px-6 py-3 rounded-xl font-semibold text-[15px] no-underline transition hover:opacity-95"
              style={
                embedded
                  ? {
                      background: "var(--primary)",
                      color: "#fff",
                      boxShadow: "0 14px 30px rgba(108,71,255,0.25)",
                    }
                  : {
                      background: "#4f46e5",
                      color: "#fff",
                      boxShadow: "0 14px 30px rgba(79,70,229,0.25)",
                    }
              }
            >
              Talk to Sales
            </a>
            <p className="text-xs text-center sm:text-left" style={{ color: embedded ? "var(--subtle-foreground)" : "#64748b" }}>
              Typical response within one business day.
            </p>
          </div>
        </div>
      </section>

      {/* Comparison Table */}
      <section className="max-w-[1100px] mx-auto">
        <h2
          className="text-center text-[22px] font-bold mb-8"
          style={{ color: embedded ? "var(--foreground)" : "#0f172a" }}
        >
          Compare all features
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm" style={{ borderCollapse: "separate", borderSpacing: 0 }}>
            <thead>
              <tr>
                <th
                  className="text-left px-4 py-3 font-semibold sticky left-0 z-10"
                  style={{ background: embedded ? "var(--background)" : "#f8fafc", color: embedded ? "var(--foreground)" : "#0f172a" }}
                >
                  Feature
                </th>
                {plansToShow.map((p) => (
                  <th
                    key={p.plan}
                    className="text-center px-4 py-3 font-semibold min-w-[120px]"
                    style={{ background: embedded ? "var(--background)" : "#f8fafc", color: embedded ? "var(--foreground)" : "#0f172a" }}
                  >
                    {p.displayName}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {COMPARISON_FEATURES.map((feat, i) => (
                <tr key={feat.key}>
                  <td
                    className="px-4 py-2.5 font-medium sticky left-0 z-10"
                    style={{
                      color: embedded ? "var(--muted-foreground)" : "#475569",
                      background: embedded ? "var(--background)" : "#fff",
                      borderBottom: `1px solid ${embedded ? "var(--border)" : "#f1f5f9"}`,
                    }}
                  >
                    {feat.label}
                  </td>
                  {plansToShow.map((p) => {
                    const val = getCellValue(p, feat);
                    const isCheck = val === "✓";
                    const isDash = val === "—";
                    return (
                      <td
                        key={p.plan}
                        className="text-center px-4 py-2.5"
                        style={{
                          color: isCheck
                            ? (embedded ? "var(--primary-alt)" : "#00c896")
                            : isDash
                              ? (embedded ? "var(--subtle-foreground)" : "#cbd5e1")
                              : (embedded ? "var(--foreground)" : "#0f172a"),
                          fontWeight: isCheck || isDash ? 600 : 500,
                          fontSize: isCheck ? "16px" : "13px",
                          borderBottom: `1px solid ${embedded ? "var(--border)" : "#f1f5f9"}`,
                          background: i % 2 === 0
                            ? (embedded ? "var(--background)" : "#fff")
                            : (embedded ? "var(--background-tertiary)" : "#fafbfc"),
                        }}
                      >
                        {val}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Add-ons Section */}
      <section className="max-w-[900px] mx-auto">
        <h2
          className="text-center text-[22px] font-bold mb-2"
          style={{ color: embedded ? "var(--foreground)" : "#0f172a" }}
        >
          Enhance your plan
        </h2>
        <p className="text-center text-sm mb-8" style={{ color: embedded ? "var(--muted-foreground)" : "#64748b" }}>
          Add features à la carte — or get them free with Scale and Enterprise.
        </p>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {FEATURE_ADDONS.map((addon) => (
            <div
              key={addon.slug}
              className="rounded-xl p-5 flex flex-col"
              style={{
                background: embedded ? "var(--background-card)" : "#fff",
                border: `1px solid ${embedded ? "var(--border)" : "#e2e8f0"}`,
              }}
            >
              <h3
                className="font-semibold text-[15px] mb-1"
                style={{ color: embedded ? "var(--foreground)" : "#0f172a" }}
              >
                {addon.displayName}
              </h3>
              <p className="text-[13px] mb-3 flex-1" style={{ color: embedded ? "var(--muted-foreground)" : "#64748b" }}>
                {addon.description}
              </p>
              <div className="flex items-center justify-between mb-3">
                <span className="text-[15px] font-bold" style={{ color: embedded ? "var(--foreground)" : "#0f172a" }}>
                  ${(addon.priceMonthlyCents / 100).toFixed(0)}<span className="text-[11px] font-normal" style={{ color: embedded ? "var(--subtle-foreground)" : "#94a3b8" }}>/mo</span>
                </span>
                <span className="text-[11px] px-2 py-0.5 rounded-full" style={{
                  background: embedded ? "rgba(0,229,160,0.1)" : "rgba(0,229,160,0.08)",
                  color: embedded ? "var(--primary-alt)" : "#00c896",
                }}>
                  Free in {addon.includedInPlans.map((p) => p.charAt(0).toUpperCase() + p.slice(1)).join(" & ")}
                </span>
              </div>
              {["seo_tools", "google_integration", "client_portal", "video_generation"].includes(addon.slug) ? (
                <button
                  type="button"
                  onClick={() => handleAddonPurchase(addon.slug)}
                  disabled={purchasingAddon === addon.slug || hasSession === null}
                  className="w-full py-2 rounded-lg text-[13px] font-semibold text-center transition-all duration-200 disabled:opacity-50"
                  style={
                    embedded
                      ? { background: "var(--primary)", color: "#fff", border: "none", cursor: "pointer" }
                      : { background: "#4f46e5", color: "#fff", border: "none", cursor: "pointer" }
                  }
                >
                  {purchasingAddon === addon.slug
                    ? "Redirecting…"
                    : hasSession === true
                      ? "Add to plan"
                      : hasSession === false
                        ? "Sign in to purchase"
                        : "Loading…"}
                </button>
              ) : (
                <Link
                  href="/pricing#plans"
                  className="block w-full py-2 rounded-lg text-[13px] font-semibold text-center no-underline transition-all duration-200"
                  style={
                    embedded
                      ? { background: "rgba(0,229,160,0.1)", color: "var(--primary-alt)", border: "1px solid rgba(0,229,160,0.25)" }
                      : { background: "#f1f5f9", color: "#475569" }
                  }
                >
                  Included in {addon.includedInPlans[0].charAt(0).toUpperCase() + addon.includedInPlans[0].slice(1)}+
                </Link>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Credit Packs */}
      <section className="max-w-[900px] mx-auto">
        <h2
          className="text-center text-[22px] font-bold mb-2"
          style={{ color: embedded ? "var(--foreground)" : "#0f172a" }}
        >
          Top up AI credits
        </h2>
        <p className="text-center text-sm mb-8" style={{ color: embedded ? "var(--muted-foreground)" : "#64748b" }}>
          Need more AI power? Buy credit packs anytime — no subscription change needed.
        </p>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {CREDIT_PACKS.map((pack) => (
            <div
              key={pack.id}
              className="rounded-xl p-5 text-center relative flex flex-col"
              style={{
                background: embedded ? "var(--background-card)" : "#fff",
                border: `1px solid ${embedded ? "var(--border)" : "#e2e8f0"}`,
              }}
            >
              {pack.badge && (
                <span
                  className="absolute -top-2.5 left-1/2 -translate-x-1/2 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider"
                  style={
                    pack.badge === "Best Value"
                      ? (embedded ? { background: "var(--primary-alt)", color: "#fff" } : { background: "#00c896", color: "#fff" })
                      : (embedded ? { background: "var(--primary)", color: "#fff" } : { background: "#4f46e5", color: "#fff" })
                  }
                >
                  {pack.badge}
                </span>
              )}
              <div className="text-[11px] font-bold uppercase tracking-wide mb-2" style={{ color: embedded ? "var(--subtle-foreground)" : "#94a3b8" }}>
                {pack.name}
              </div>
              <div className="text-[28px] font-bold mb-1" style={{ color: embedded ? "var(--foreground)" : "#0f172a" }}>
                {pack.credits}
              </div>
              <div className="text-[11px] mb-1" style={{ color: embedded ? "var(--muted-foreground)" : "#64748b" }}>
                credits
              </div>
              <div className="text-[15px] font-semibold mb-1" style={{ color: embedded ? "var(--foreground)" : "#0f172a" }}>
                ${(pack.priceCents / 100).toFixed(0)}
              </div>
              <div className="text-[11px] mb-4" style={{ color: embedded ? "var(--subtle-foreground)" : "#94a3b8" }}>
                {pack.perCreditCost} per credit
              </div>
              <button
                type="button"
                onClick={() => handleCreditPurchase(pack.id)}
                disabled={purchasingPack === pack.id || hasSession === null}
                className="w-full py-2 rounded-lg text-[13px] font-semibold transition-all duration-200 disabled:opacity-50"
                style={
                  embedded
                    ? { background: "var(--primary)", color: "#fff", border: "none", cursor: "pointer" }
                    : { background: "#4f46e5", color: "#fff", border: "none", cursor: "pointer" }
                }
              >
                {purchasingPack === pack.id
                  ? "Redirecting…"
                  : hasSession === true
                    ? "Buy now"
                    : hasSession === false
                      ? "Sign in to buy"
                      : "Loading…"}
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Credit Weight Transparency */}
      <section className="max-w-[700px] mx-auto">
        <button
          type="button"
          onClick={() => setExpandedCredits(!expandedCredits)}
          className="w-full flex items-center justify-between px-5 py-4 rounded-xl transition-colors"
          style={{
            background: embedded ? "var(--background-card)" : "#fff",
            border: `1px solid ${embedded ? "var(--border)" : "#e2e8f0"}`,
          }}
        >
          <span className="font-semibold text-[15px]" style={{ color: embedded ? "var(--foreground)" : "#0f172a" }}>
            How credits work
          </span>
          <span style={{ color: embedded ? "var(--muted-foreground)" : "#94a3b8" }}>
            {expandedCredits ? "▼" : "▶"}
          </span>
        </button>
        {expandedCredits && (
          <div
            className="mt-2 rounded-xl overflow-hidden"
            style={{
              background: embedded ? "var(--background-card)" : "#fff",
              border: `1px solid ${embedded ? "var(--border)" : "#e2e8f0"}`,
            }}
          >
            <div className="px-5 py-3" style={{ borderBottom: `1px solid ${embedded ? "var(--border)" : "#f1f5f9"}` }}>
              <p className="text-[13px]" style={{ color: embedded ? "var(--muted-foreground)" : "#64748b" }}>
                Every AI action costs a set number of credits. Your plan includes a monthly allowance that resets each billing cycle. You can top up anytime with a credit pack.
              </p>
            </div>
            <table className="w-full text-[13px]">
              <thead>
                <tr>
                  <th className="text-left px-5 py-2.5 font-semibold" style={{ color: embedded ? "var(--foreground)" : "#0f172a", background: embedded ? "var(--background-tertiary)" : "#f8fafc" }}>AI Action</th>
                  <th className="text-center px-5 py-2.5 font-semibold w-[80px]" style={{ color: embedded ? "var(--foreground)" : "#0f172a", background: embedded ? "var(--background-tertiary)" : "#f8fafc" }}>Credits</th>
                  <th className="text-left px-5 py-2.5 font-semibold" style={{ color: embedded ? "var(--foreground)" : "#0f172a", background: embedded ? "var(--background-tertiary)" : "#f8fafc" }}>What it does</th>
                </tr>
              </thead>
              <tbody>
                {CREDIT_WEIGHTS_PUBLIC.map((w, i) => (
                  <tr key={w.action}>
                    <td
                      className="px-5 py-2 font-medium"
                      style={{
                        color: embedded ? "var(--foreground)" : "#0f172a",
                        borderBottom: `1px solid ${embedded ? "var(--border)" : "#f1f5f9"}`,
                        background: i % 2 === 0 ? (embedded ? "var(--background)" : "#fff") : (embedded ? "var(--background-tertiary)" : "#fafbfc"),
                      }}
                    >
                      {w.label}
                    </td>
                    <td
                      className="text-center px-5 py-2 font-bold"
                      style={{
                        color: embedded ? "var(--primary)" : "#4f46e5",
                        borderBottom: `1px solid ${embedded ? "var(--border)" : "#f1f5f9"}`,
                        background: i % 2 === 0 ? (embedded ? "var(--background)" : "#fff") : (embedded ? "var(--background-tertiary)" : "#fafbfc"),
                      }}
                    >
                      {w.credits}
                    </td>
                    <td
                      className="px-5 py-2"
                      style={{
                        color: embedded ? "var(--muted-foreground)" : "#64748b",
                        borderBottom: `1px solid ${embedded ? "var(--border)" : "#f1f5f9"}`,
                        background: i % 2 === 0 ? (embedded ? "var(--background)" : "#fff") : (embedded ? "var(--background-tertiary)" : "#fafbfc"),
                      }}
                    >
                      {w.description}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* FAQ */}
      <section className="max-w-[700px] mx-auto">
        <h2
          className="text-center text-[22px] font-bold mb-8"
          style={{ color: embedded ? "var(--foreground)" : "#0f172a" }}
        >
          Frequently asked questions
        </h2>
        <div className="space-y-3">
          {FAQ_ITEMS.map((item) => (
            <div
              key={item.id}
              className="rounded-xl overflow-hidden"
              style={{
                background: embedded ? "var(--background-card)" : "#fff",
                border: `1px solid ${embedded ? "var(--border)" : "#e2e8f0"}`,
              }}
            >
              <button
                type="button"
                onClick={() => setExpandedFaq(expandedFaq === item.id ? null : item.id)}
                className="w-full text-left px-5 py-3.5 flex items-center justify-between"
              >
                <span className="font-medium text-[14px]" style={{ color: embedded ? "var(--foreground)" : "#0f172a" }}>
                  {item.q}
                </span>
                <span className="text-[12px] ml-4 shrink-0" style={{ color: embedded ? "var(--muted-foreground)" : "#94a3b8" }}>
                  {expandedFaq === item.id ? "▼" : "▶"}
                </span>
              </button>
              {expandedFaq === item.id && (
                <div className="px-5 pb-4">
                  <p className="text-[13px] leading-relaxed" style={{ color: embedded ? "var(--muted-foreground)" : "#64748b" }}>
                    {item.a}
                  </p>
                </div>
              )}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
