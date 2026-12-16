"use client";

import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { notify } from "@/lib/notify";
import { enterprisePlanSalesHref, SALES_COMPOSE_LINK_ATTRS } from "@/lib/sales-mailto";
import { gtagEvent } from "@/lib/analytics/gtag";
import { isFreePlan } from "@/lib/plan-names";
import { BUSINESS_TRIAL_DAYS } from "@/lib/business-product";
import { useLocale } from "@/components/providers/LocaleProvider";
import {
  addonCheckoutNavUrl,
  creditPackCheckoutNavUrl,
  messageForCheckoutError,
  subscriptionCheckoutNavUrl,
} from "@/lib/billing-checkout-links";
import {
  PUBLIC_PLANS_FALLBACK,
  CREDIT_PACKS,
  FEATURE_ADDONS,
  CREDIT_WEIGHTS_PUBLIC,
  type PublicPlan,
} from "@/lib/plans-public-fallback";
import {
  formatDollars,
  freePlan,
  isUnlimited,
  joinNames,
  limitLabel,
  limitLine,
  maxAnnualSavingsPercent,
  multiBrandPlanNames,
  planCredits,
  planNames,
  planPrice,
} from "@/lib/pricing-display";

interface PricingContentProps {
  variant?: "standalone" | "embedded";
}

export function PricingContent({ variant = "standalone" }: PricingContentProps) {
  const { t } = useLocale();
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
  const checkoutError = searchParams.get("checkoutError");
  const buyPack = searchParams.get("buyPack");
  const buyPlan = searchParams.get("buyPlan");
  const buyAddon = searchParams.get("buyAddon");
  const resumeInterval = searchParams.get("interval") === "annual" ? "annual" : interval;
  const returnTo = embedded ? "/" : "/pricing";
  const resumeStarted = useRef(false);

  useEffect(() => {
    if (cancelledParam === "1") {
      notify.message("Checkout was cancelled. You can subscribe anytime from this page.");
    }
  }, [cancelledParam]);

  useEffect(() => {
    if (!checkoutError) return;
    notify.error(messageForCheckoutError(checkoutError));
    const url = new URL(window.location.href);
    url.searchParams.delete("checkoutError");
    window.history.replaceState({}, "", `${url.pathname}${url.search}${url.hash}`);
  }, [checkoutError]);

  useEffect(() => {
    if (resumeStarted.current || checkoutError) return;
    if (buyPack && CREDIT_PACKS.some((p) => p.id === buyPack)) {
      resumeStarted.current = true;
      window.location.assign(creditPackCheckoutNavUrl(buyPack, returnTo));
      return;
    }
    if (buyPlan) {
      resumeStarted.current = true;
      window.location.assign(subscriptionCheckoutNavUrl(buyPlan, resumeInterval, returnTo));
      return;
    }
    if (buyAddon && FEATURE_ADDONS.some((a) => a.slug === buyAddon)) {
      resumeStarted.current = true;
      window.location.assign(addonCheckoutNavUrl(buyAddon, returnTo));
    }
  }, [buyPack, buyPlan, buyAddon, checkoutError, resumeInterval, returnTo]);

  const handleSubscribe = (plan: string) => {
    setSubscribing(plan);
  };

  const handleAddonPurchase = (slug: string) => {
    setPurchasingAddon(slug);
  };

  const handleCreditPurchase = (packId: string) => {
    setPurchasingPack(packId);
  };

  if (loading) {
    return (
      <div className="text-center py-16">
        <p style={{ color: embedded ? "var(--muted-foreground)" : undefined }} className={embedded ? "" : "text-slate-500 font-medium"}>{t("pricingLoading")}</p>
      </div>
    );
  }

  const plansToShow = plans.length > 0 ? plans : PUBLIC_PLANS_FALLBACK;

  const featureList = (p: PublicPlan) => {
    const items: string[] = [];
    items.push(limitLine(p.maxClients, "brand", "brands"));
    const credits = planCredits(p);
    if (credits != null) {
      items.push(`${credits} AI credits/mo`);
    } else if (p.plan === "enterprise") {
      items.push("Unlimited AI usage");
    }
    items.push(isUnlimited(p.maxContentPerMonth) ? "Unlimited content" : `${p.maxContentPerMonth} content/mo`);
    items.push(limitLine(p.maxCampaigns, "campaign", "campaigns"));
    items.push(limitLine(p.maxTeamMembers, "team member", "team members"));
    items.push(limitLine(p.maxPlatformConnections, "platform connection", "platform connections"));
    if (p.adManagement) items.push("Ad management");
    if (p.trendIntelligence) items.push("Trend intelligence");
    if (p.socialListening) items.push("Social listening");
    if (p.clientPortal) items.push("Client portal");
    if (p.apiAccess) items.push("API access");
    if (p.whiteLabel) items.push("White-label reports");
    if (p.prioritySupport) items.push("Priority support");
    if (p.webhooks) items.push("Webhooks");
    if (p.plan === "enterprise") {
      items.push("Bring your own AI keys");
      items.push("Custom terms & onboarding");
    }
    if (isFreePlan(p.plan)) {
      items.push("AI video trial: 2 short clips/mo (up to 5s)");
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
      const c = planCredits(plan);
      if (c != null) return String(c);
      return plan.plan === "enterprise" ? "Custom" : "—";
    }
    const val = (plan as Record<string, unknown>)[feat.key];
    if (feat.type === "boolean") return val ? "✓" : "—";
    return limitLabel(typeof val === "number" ? val : null);
  }

  const free = freePlan(plansToShow);
  const hasLaunchTrial = plansToShow.some((p) => isFreePlan(p.plan));
  const multiBrand = joinNames(multiBrandPlanNames(plansToShow));
  const videoIncludedIn = joinNames(
    planNames(FEATURE_ADDONS.find((a) => a.slug === "video_generation")?.includedInPlans ?? [], plansToShow),
  );
  const addonPlans = joinNames(
    planNames([...new Set(FEATURE_ADDONS.flatMap((a) => a.includedInPlans))], plansToShow),
  );
  const enhanceSub = addonPlans
    ? t("pricingEnhanceSub").replace("{plans}", addonPlans)
    : (t("pricingEnhanceSub").split(" — ")[0] ?? "");
  const annualSavings = maxAnnualSavingsPercent(plansToShow);
  const popularSlug = "pro";

  const FAQ_ITEMS = [
    { id: "switch", q: "Can I switch plans anytime?", a: "Yes. Upgrades take effect immediately. Downgrades apply at the end of your current billing period. You can switch between monthly and annual billing at any time." },
    { id: "brand", q: "What counts as a brand?", a: "A brand is a single business profile that you manage on the platform — whether it's your own business or a client's. Each brand has its own social handles, content calendar, strategy, and analytics." },
    { id: "credits", q: "What happens when I hit my AI credit limit?", a: "You'll see a warning when you're running low. Once you've used all your monthly credits, you can top up instantly with a credit pack — no need to upgrade your plan. Unused credits do not roll over." },
    ...(free
      ? [{ id: "card", q: "Do I need a credit card for the free plan?", a: `No. The ${free.displayName} plan is completely free — no credit card required. You can upgrade to a paid plan whenever you're ready.` }]
      : []),
    { id: "addons", q: "Can I add features without upgrading?", a: `Yes. Feature add-ons like SEO Tools, Google Integration, Client Portal, and AI Video Generation can be purchased separately on any plan. If the feature is already included in your plan${videoIncludedIn ? ` (for example ${videoIncludedIn} includes AI video)` : ""}, you won't be charged extra for the add-on.` },
    ...(hasLaunchTrial
      ? [{ id: "video", q: "How does AI video work on the Launch plan?", a: "Launch includes a small monthly trial of short AI clips (up to 5 seconds each) so you can try the feature. Full use is available with the AI Video add-on or on plans that include it; each generation consumes AI credits as shown in the credit table." }]
      : []),
    { id: "agency", q: "I only market my own business. Is this the right product?", a: `These plans are for agencies and teams running marketing for client brands.${multiBrand ? ` ${multiBrand} ${multiBrand.includes("&") ? "are" : "is"} designed for larger client rosters.` : ""} If you market a single business, Sabuji Social OS has its own Growth, Scale and Pro plans with a ${BUSINESS_TRIAL_DAYS}-day free trial: see business pricing at /business/pricing.` },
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
          {t("pricingMonthly")}
        </button>
        <button
          type="button"
          onClick={() => setInterval("annual")}
          className="px-5 py-2.5 rounded-lg text-sm font-semibold transition-all duration-200"
          style={intervalBtnStyle(interval === "annual")}
        >
          {t("pricingAnnual")}
          {annualSavings != null && (
            <span className="ml-1.5 text-[11px] font-medium opacity-80">(−{annualSavings}%)</span>
          )}
        </button>
      </div>

      {/* Plan Cards — responsive grid sized to the plans on sale */}
      <div
        id="plans"
        className={`grid gap-5 max-w-[1400px] mx-auto sm:grid-cols-2 ${
          plansToShow.length >= 5 ? "lg:grid-cols-3 xl:grid-cols-5" : plansToShow.length === 4 ? "lg:grid-cols-4" : "lg:grid-cols-3"
        }`}
      >
        {plansToShow.map((p) => {
          const price = planPrice(p, interval);
          const isFree = price.kind === "free";
          const isPopular = p.plan === popularSlug;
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
                ) : price.kind === "paid" ? (
                  <span style={{ fontFamily: embedded ? "var(--font-display)" : undefined }}>
                    <sup className="text-[15px] font-semibold" style={{ color: embedded ? "var(--foreground)" : "#0f172a" }}>$</sup>
                    <span className="text-[34px] font-bold tracking-tight" style={{ color: embedded ? "var(--foreground)" : "#0f172a" }}>
                      {formatDollars(price.perMonthCents).slice(1)}
                    </span>
                    <span className="text-[13px] font-normal" style={{ color: embedded ? "var(--subtle-foreground)" : "#94a3b8" }}>/mo</span>
                  </span>
                ) : (
                  <span className="text-[28px] font-bold" style={{ color: embedded ? "var(--foreground)" : "#0f172a" }}>Custom</span>
                )}
              </div>

              {price.kind === "paid" && price.billedYearlyCents != null && (
                <div
                  className="text-[11px] font-medium mb-4"
                  style={{ color: embedded ? "var(--subtle-foreground)" : "#94a3b8" }}
                >
                  Billed {formatDollars(price.billedYearlyCents)}/year
                  {price.savingsPercent != null && ` · save ${price.savingsPercent}%`}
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
                <a
                  href={subscriptionCheckoutNavUrl(p.plan, interval, returnTo)}
                  onClick={() => handleSubscribe(p.plan)}
                  className="mt-auto w-full py-[11px] rounded-lg text-[13px] font-semibold text-center no-underline block transition-all duration-200"
                  style={
                    embedded
                      ? { background: "var(--primary)", color: "#fff", boxShadow: "0 0 20px rgba(108,71,255,0.3)", border: "none", cursor: "pointer" }
                      : { background: "#4f46e5", color: "#fff", border: "none", cursor: "pointer" }
                  }
                >
                  {subscribing === p.plan
                    ? "Redirecting…"
                    : hasSession === false
                      ? "Sign in to subscribe"
                      : "Subscribe now"}
                </a>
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
              {t("pricingEnterpriseTitle")}
            </h3>
            <p className="text-sm sm:text-base mb-4 max-w-xl" style={{ color: embedded ? "var(--muted-foreground)" : "#475569" }}>
              {t("pricingEnterpriseSub")}
            </p>
            <ul
              className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[13px] font-medium max-w-xl"
              style={{ color: embedded ? "var(--foreground)" : "#334155" }}
            >
              {["White-label reports & client portal", "Priority support", "Bring your own AI keys", "Custom contract & onboarding"].map(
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
              href={enterprisePlanSalesHref()}
              {...SALES_COMPOSE_LINK_ATTRS}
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
              {t("pricingTalkToSales")}
            </a>
            <p className="text-xs text-center sm:text-left" style={{ color: embedded ? "var(--subtle-foreground)" : "#64748b" }}>
              Typical response within one business day.
            </p>
          </div>
        </div>
      </section>

      {/* Comparison Table */}
      <section id="compare" className="max-w-[1100px] mx-auto scroll-mt-24">
        <h2
          className="text-center text-[22px] font-bold mb-8"
          style={{ color: embedded ? "var(--foreground)" : "#0f172a" }}
        >
          {t("pricingCompare")}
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
      <section id="enhance" className="max-w-[900px] mx-auto">
        <h2
          className="text-center text-[22px] font-bold mb-2"
          style={{ color: embedded ? "var(--foreground)" : "#0f172a" }}
        >
          {t("pricingEnhance")}
        </h2>
        <p className="text-center text-sm mb-8" style={{ color: embedded ? "var(--muted-foreground)" : "#64748b" }}>
          {enhanceSub}
        </p>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {FEATURE_ADDONS.map((addon) => {
            const includedIn = planNames(addon.includedInPlans, plansToShow);
            return (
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
                {includedIn.length > 0 && (
                  <span className="text-[11px] px-2 py-0.5 rounded-full" style={{
                    background: embedded ? "rgba(0,229,160,0.1)" : "rgba(0,229,160,0.08)",
                    color: embedded ? "var(--primary-alt)" : "#00c896",
                  }}>
                    Free in {joinNames(includedIn)}
                  </span>
                )}
              </div>
              {["seo_tools", "google_integration", "client_portal", "video_generation"].includes(addon.slug) ? (
                <a
                  href={addonCheckoutNavUrl(addon.slug, returnTo)}
                  onClick={() => handleAddonPurchase(addon.slug)}
                  className="w-full py-2 rounded-lg text-[13px] font-semibold text-center no-underline block transition-all duration-200"
                  style={
                    embedded
                      ? { background: "var(--primary)", color: "#fff", border: "none", cursor: "pointer" }
                      : { background: "#4f46e5", color: "#fff", border: "none", cursor: "pointer" }
                  }
                >
                  {purchasingAddon === addon.slug
                    ? "Redirecting…"
                    : hasSession === false
                      ? "Sign in to purchase"
                      : "Add to plan"}
                </a>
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
                  {includedIn.length > 0 ? `Included in ${includedIn[0]}+` : "Compare plans"}
                </Link>
              )}
            </div>
            );
          })}
        </div>
      </section>

      {/* Credit Packs */}
      <section className="max-w-[900px] mx-auto">
        <h2
          className="text-center text-[22px] font-bold mb-2"
          style={{ color: embedded ? "var(--foreground)" : "#0f172a" }}
        >
          {t("pricingCredits")}
        </h2>
        <p className="text-center text-sm mb-8" style={{ color: embedded ? "var(--muted-foreground)" : "#64748b" }}>
          {t("pricingCreditsSub")}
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
              <a
                href={creditPackCheckoutNavUrl(pack.id, returnTo)}
                onClick={() => handleCreditPurchase(pack.id)}
                className="w-full py-2 rounded-lg text-[13px] font-semibold no-underline block transition-all duration-200"
                style={
                  embedded
                    ? { background: "var(--primary)", color: "#fff", border: "none", cursor: "pointer" }
                    : { background: "#4f46e5", color: "#fff", border: "none", cursor: "pointer" }
                }
              >
                {purchasingPack === pack.id
                  ? "Redirecting…"
                  : hasSession === false
                    ? "Sign in to buy"
                    : "Buy now"}
              </a>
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
          {t("pricingFaq")}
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
