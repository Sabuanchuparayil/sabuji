"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { messageFromApi } from "@/lib/errors";
import { enterprisePlanMailto } from "@/lib/sales-mailto";
import { toast } from "sonner";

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
  apiAccess: boolean;
  whiteLabel: boolean;
}

export function PricingContent() {
  const searchParams = useSearchParams();
  const [plans, setPlans] = useState<Plan[]>([]);
  const [loading, setLoading] = useState(true);
  const [subscribing, setSubscribing] = useState<string | null>(null);
  const [interval, setInterval] = useState<"monthly" | "annual">("monthly");
  const [hasSession, setHasSession] = useState<boolean | null>(null);

  useEffect(() => {
    fetch("/api/plans")
      .then((r) => (r.ok ? r.json() : []))
      .then(setPlans)
      .catch(() => setPlans([]))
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
    if (!hasSession) {
      window.location.href = `/auth/login?next=/pricing&plan=${plan}`;
      return;
    }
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
    } finally {
      setSubscribing(null);
    }
  };

  if (loading) {
    return (
      <div className="text-center py-16">
        <p className="text-slate-500 font-medium">Loading plans…</p>
      </div>
    );
  }

  if (plans.length === 0) {
    return (
      <div className="text-center py-16 border border-dashed border-slate-200 rounded-xl bg-slate-50/50">
        <p className="text-slate-600 mb-2">No plans available yet</p>
        <p className="text-sm text-slate-500">Contact your administrator or sign in to view plans.</p>
        <Link href="/auth/login" className="mt-4 inline-block text-indigo-600 hover:underline font-medium">
          Sign in
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="flex justify-center gap-2">
        <button
          type="button"
          onClick={() => setInterval("monthly")}
          className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
            interval === "monthly"
              ? "bg-indigo-600 text-white"
              : "bg-slate-100 text-slate-600 hover:bg-slate-200"
          }`}
        >
          Monthly
        </button>
        <button
          type="button"
          onClick={() => setInterval("annual")}
          className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
            interval === "annual"
              ? "bg-indigo-600 text-white"
              : "bg-slate-100 text-slate-600 hover:bg-slate-200"
          }`}
        >
          Annual (2 months free)
        </button>
      </div>

      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
        {plans.map((p) => {
          const price = interval === "annual" ? p.priceAnnualCents : p.priceMonthlyCents;
          const hasStripe = interval === "annual" ? !!p.stripePriceIdAnnual : !!p.stripePriceIdMonthly;
          return (
            <div
              key={p.plan}
              className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm hover:shadow-md transition-shadow"
            >
              <h3 className="text-lg font-semibold text-slate-900">{p.displayName}</h3>
              {p.description && (
                <p className="text-sm text-slate-500 mt-1">{p.description}</p>
              )}
              <div className="mt-4">
                {price != null && price > 0 ? (
                  <span className="text-2xl font-bold text-slate-900">
                    ${(price / 100).toFixed(0)}
                    <span className="text-sm font-normal text-slate-500">/{interval === "annual" ? "yr" : "mo"}</span>
                  </span>
                ) : (
                  <span className="text-2xl font-bold text-slate-900">Custom</span>
                )}
              </div>
              <ul className="mt-4 space-y-2 text-sm text-slate-600">
                {p.maxClients != null && <li>{p.maxClients === 0 ? "∞" : p.maxClients} brands</li>}
                {p.maxContentPerMonth != null && <li>{p.maxContentPerMonth} content/mo</li>}
                {p.maxCampaigns != null && <li>{p.maxCampaigns} campaigns</li>}
                {p.maxTeamMembers != null && <li>{p.maxTeamMembers} team members</li>}
                {p.adManagement && <li>Ad management</li>}
                {p.trendIntelligence && <li>Trend intelligence</li>}
                {p.apiAccess && <li>API access</li>}
                {p.whiteLabel && <li>White-label</li>}
              </ul>
              {hasStripe && (
                <button
                  type="button"
                  onClick={() => handleSubscribe(p.plan)}
                  disabled={!!subscribing}
                  className="mt-6 w-full px-4 py-2.5 rounded-lg bg-indigo-600 text-white font-medium hover:bg-indigo-700 disabled:opacity-50 transition-colors"
                >
                  {subscribing === p.plan ? "Redirecting…" : hasSession === true ? "Subscribe" : hasSession === false ? "Sign in to subscribe" : "Loading…"}
                </button>
              )}
              {!hasStripe && price != null && price === 0 && p.plan === "free" && (
                <Link
                  href="/auth/signup"
                  className="mt-6 block w-full text-center px-4 py-2.5 rounded-lg bg-slate-100 text-slate-700 font-medium hover:bg-slate-200 transition-colors"
                >
                  Get started
                </Link>
              )}
              {!hasStripe && (price == null || price > 0) && p.plan !== "free" && (
                <Link
                  href={enterprisePlanMailto()}
                  className="mt-6 block w-full text-center px-4 py-2.5 rounded-lg border border-slate-300 text-slate-700 font-medium hover:bg-slate-50 transition-colors"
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
