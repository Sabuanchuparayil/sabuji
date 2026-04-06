"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { messageFromApi } from "@/lib/errors";
import { enterprisePlanMailto } from "@/lib/sales-mailto";
import { toast } from "sonner";
import { isAgencyPlanSlug, PUBLIC_PLANS_FALLBACK } from "@/lib/plans-public-fallback";

type Segment = "business" | "agency";

interface Plan {
  plan: string;
  displayName: string;
  description: string | null;
  priceMonthlyCents: number | null;
  priceAnnualCents: number | null;
  stripePriceIdMonthly: string | null;
  stripePriceIdAnnual: string | null;
  maxClients: number | null;
  maxContentPerMonth: number | null;
  maxCampaigns: number | null;
  maxTeamMembers: number | null;
  adManagement: boolean;
  trendIntelligence: boolean;
  socialListening: boolean;
  apiAccess: boolean;
  whiteLabel: boolean;
}

interface PricingContentProps {
  variant?: "standalone" | "embedded";
}

export function PricingContent({ variant = "standalone" }: PricingContentProps) {
  const searchParams = useSearchParams();
  const [plans, setPlans] = useState<Plan[]>([]);
  const [loading, setLoading] = useState(true);
  const [subscribing, setSubscribing] = useState<string | null>(null);
  const [interval, setInterval] = useState<"monthly" | "annual">("monthly");
  const [segment, setSegment] = useState<Segment>("business");
  const [hasSession, setHasSession] = useState<boolean | null>(null);

  const embedded = variant === "embedded";

  useEffect(() => {
    fetch("/api/plans")
      .then(async (r) => {
        const data = r.ok ? await r.json().catch(() => null) : null;
        if (Array.isArray(data) && data.length > 0) return data as Plan[];
        return PUBLIC_PLANS_FALLBACK as Plan[];
      })
      .catch(() => PUBLIC_PLANS_FALLBACK as Plan[])
      .then(setPlans)
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    fetch("/api/auth/session", { credentials: "include" })
      .then((r) => r.ok)
      .then(setHasSession)
      .catch(() => setHasSession(false));
  }, []);

  useEffect(() => {
    if (searchParams.get("cancelled") === "1") {
      toast.message("Checkout was cancelled. You can subscribe anytime from this page.");
    }
  }, [searchParams]);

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
      } else {
        toast.error(messageFromApi(res.status, json?.error));
      }
    } catch {
      toast.error("Network error. Please try again.");
    } finally {
      setSubscribing(null);
    }
  };

  if (loading) {
    return (
      <div className="text-center py-16">
        <p style={{ color: embedded ? "var(--muted-foreground)" : undefined }} className={embedded ? "" : "text-slate-500 font-medium"}>Loading plans…</p>
      </div>
    );
  }

  if (plans.length === 0) {
    return (
      <div
        className={`text-center py-16 rounded-xl ${embedded ? "" : "border border-dashed border-slate-200 bg-slate-50/50"}`}
        style={embedded ? { border: "1px dashed var(--border)", background: "var(--background-card)" } : undefined}
      >
        <p style={{ color: embedded ? "var(--foreground)" : undefined }} className={embedded ? "mb-2" : "text-slate-600 mb-2"}>No plans available yet</p>
        <p style={{ color: embedded ? "var(--muted-foreground)" : undefined }} className={embedded ? "text-sm" : "text-sm text-slate-500"}>Contact your administrator or sign in to view plans.</p>
        <Link
          href="/auth/login"
          className={`mt-4 inline-block font-medium ${embedded ? "" : "text-indigo-600 hover:underline"}`}
          style={embedded ? { color: "var(--primary)" } : undefined}
        >
          Sign in
        </Link>
      </div>
    );
  }

  /** Agency plans use slugs prefixed with `agency_` (see seed-plans). Avoid hard-coded sets so renamed DB slugs still work. */
  const visiblePlans = plans.filter((p) => (segment === "agency" ? isAgencyPlanSlug(p.plan) : !isAgencyPlanSlug(p.plan)));
  const segmentMismatch = visiblePlans.length === 0 && plans.length > 0;
  const plansToShow = segmentMismatch ? plans : visiblePlans;

  const featureList = (p: Plan) => {
    const items: string[] = [];
    if (p.maxClients != null) {
      const label = segment === "agency" ? "clients" : "brands";
      items.push(p.maxClients === 0 ? `Unlimited ${label}` : `${p.maxClients} ${label}`);
    }
    if (p.maxContentPerMonth != null) items.push(`${p.maxContentPerMonth} content/mo`);
    if (p.maxCampaigns != null && p.maxCampaigns > 0) items.push(`${p.maxCampaigns} campaigns`);
    if (p.maxTeamMembers != null) items.push(`${p.maxTeamMembers} team member${p.maxTeamMembers === 1 ? "" : "s"}`);
    if (p.adManagement) items.push("Ad management");
    if (p.trendIntelligence) items.push("Trend intelligence");
    if (p.socialListening) items.push("Social listening");
    if (p.apiAccess) items.push("API access");
    if (p.whiteLabel) items.push("White-label reports");
    return items;
  };

  const segBtnStyle = (active: boolean) => {
    if (embedded) {
      return active
        ? { background: "var(--primary)", color: "#fff" }
        : { background: "var(--background-tertiary)", color: "var(--muted-foreground)", border: "1px solid var(--border)" };
    }
    return active
      ? { background: "#4f46e5", color: "#fff" }
      : { background: "#f1f5f9", color: "#64748b", border: "1px solid #e2e8f0" };
  };

  const intervalBtnClass = (active: boolean) =>
    `px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
      active
        ? embedded ? "" : "bg-indigo-600 text-white"
        : embedded ? "" : "bg-slate-100 text-slate-600 hover:bg-slate-200"
    }`;

  const intervalBtnStyle = (active: boolean) => {
    if (!embedded) return undefined;
    return active
      ? { background: "var(--primary)", color: "#fff" }
      : { background: "var(--background-tertiary)", color: "var(--muted-foreground)", border: "1px solid var(--border)" };
  };

  return (
    <div className="space-y-8">
      {/* Segment Toggle */}
      <div className="flex flex-col items-center gap-3">
        <p className="text-sm font-medium" style={{ color: embedded ? "var(--muted-foreground)" : "#64748b" }}>
          I am a…
        </p>
        <div className="inline-flex rounded-xl p-1" style={{ background: embedded ? "var(--background-tertiary)" : "#f1f5f9" }}>
          <button
            type="button"
            onClick={() => setSegment("business")}
            className="px-5 py-2.5 rounded-lg text-sm font-semibold transition-all duration-200"
            style={segBtnStyle(segment === "business")}
          >
            Business Owner
          </button>
          <button
            type="button"
            onClick={() => setSegment("agency")}
            className="px-5 py-2.5 rounded-lg text-sm font-semibold transition-all duration-200"
            style={segBtnStyle(segment === "agency")}
          >
            Agency / Freelancer
          </button>
        </div>
        <p className="text-xs max-w-md text-center" style={{ color: embedded ? "var(--subtle-foreground)" : "#94a3b8" }}>
          {segment === "business"
            ? "Plans designed for entrepreneurs and business owners managing their own brand."
            : "Plans built for agencies and freelancers managing multiple client brands."}
        </p>
      </div>

      {/* Interval Toggle */}
      <div className="flex justify-center gap-2">
        <button type="button" onClick={() => setInterval("monthly")} className={intervalBtnClass(interval === "monthly")} style={intervalBtnStyle(interval === "monthly")}>
          Monthly
        </button>
        <button type="button" onClick={() => setInterval("annual")} className={intervalBtnClass(interval === "annual")} style={intervalBtnStyle(interval === "annual")}>
          Annual (save 20%)
        </button>
      </div>

      {segmentMismatch && (
        <p className="text-center text-sm max-w-lg mx-auto rounded-xl px-4 py-3" style={{ color: embedded ? "var(--muted-foreground)" : "#64748b", background: embedded ? "var(--background-tertiary)" : "#f8fafc", border: embedded ? "1px solid var(--border)" : "1px solid #e2e8f0" }}>
          No plans match this audience in the catalog. Showing all available plans below.
        </p>
      )}

      {/* Plan Cards */}
      <div className="grid gap-5 max-w-[1000px] mx-auto md:grid-cols-2 lg:grid-cols-3">
        {plansToShow.map((p, idx) => {
          const price = interval === "annual" ? p.priceAnnualCents : p.priceMonthlyCents;
          const hasStripe = interval === "annual" ? !!p.stripePriceIdAnnual : !!p.stripePriceIdMonthly;
          const isFree = price != null && price === 0;
          const isPopular = idx === 1;
          const features = featureList(p);

          return (
            <div
              key={p.plan}
              className="rounded-[20px] p-6 transition-all duration-200 flex flex-col relative"
              style={
                embedded
                  ? {
                      background: "var(--background-card)",
                      border: isPopular ? "2px solid var(--primary)" : "1px solid var(--border)",
                      boxShadow: isPopular ? "0 0 30px rgba(108,71,255,0.15)" : undefined,
                    }
                  : {
                      background: "#fff",
                      border: isPopular ? "2px solid #4f46e5" : "1px solid #e2e8f0",
                      boxShadow: isPopular ? "0 4px 20px rgba(79,70,229,0.12)" : "0 1px 3px rgba(0,0,0,.06)",
                    }
              }
            >
              {isPopular && (
                <div
                  className="absolute -top-3 left-1/2 -translate-x-1/2 px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider"
                  style={
                    embedded
                      ? { background: "var(--primary)", color: "#fff" }
                      : { background: "#4f46e5", color: "#fff" }
                  }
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
                <p className="text-[13px] mb-3 leading-relaxed" style={{ color: embedded ? "var(--muted-foreground)" : "#64748b" }}>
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

              {interval === "annual" && !isFree && (
                <div
                  className="text-[11px] font-medium mb-4"
                  style={{
                    fontFamily: embedded ? "var(--font-mono)" : undefined,
                    color: embedded ? "var(--subtle-foreground)" : "#94a3b8",
                  }}
                >
                  Billed annually · save 20%
                </div>
              )}

              <div className="h-px mb-4" style={{ background: embedded ? "var(--border)" : "#e2e8f0" }} />

              <div className="flex flex-col gap-2.5 mb-6 flex-1">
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
                  href={`/auth/signup?mode=${segment}`}
                  className="block w-full py-[11px] rounded-lg text-[13px] font-semibold text-center no-underline transition-all duration-200"
                  style={
                    embedded
                      ? { background: "rgba(0,229,160,0.1)", color: "var(--primary-alt)", border: "1px solid rgba(0,229,160,0.25)" }
                      : { background: "#f1f5f9", color: "#475569" }
                  }
                >
                  Get started free
                </Link>
              )}
              {hasStripe && (
                <button
                  type="button"
                  onClick={() => handleSubscribe(p.plan)}
                  disabled={!!subscribing || hasSession === null}
                  className="w-full py-[11px] rounded-lg text-[13px] font-semibold text-center transition-all duration-200 disabled:opacity-50"
                  style={
                    embedded
                      ? { background: "var(--primary)", color: "#fff", boxShadow: "0 0 20px rgba(108,71,255,0.3)", border: "none", cursor: "pointer" }
                      : { background: "#4f46e5", color: "#fff", border: "none", cursor: "pointer" }
                  }
                >
                  {subscribing === p.plan ? "Redirecting…" : hasSession === true ? "Subscribe" : hasSession === false ? "Sign in to subscribe" : "Loading…"}
                </button>
              )}
              {!hasStripe && !isFree && (
                <Link
                  href={enterprisePlanMailto()}
                  className="block w-full py-[11px] rounded-lg text-[13px] font-semibold text-center no-underline transition-all duration-200"
                  style={
                    embedded
                      ? { background: "transparent", color: "var(--muted-foreground)", border: "1px solid var(--border)" }
                      : { background: "transparent", color: "#475569", border: "1px solid #e2e8f0" }
                  }
                >
                  Contact us
                </Link>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
