"use client";

import Link from "next/link";
import { useState } from "react";
import { useBusinessCatalog } from "@/hooks/useBusinessCatalog";
import {
  BUSINESS_TRIAL_PLAN_NAME,
  BUSINESS_ZONE_LABELS,
  formatCatalogPrice,
  type BusinessCatalogItem,
} from "@/lib/business-product";

const card = { border: "1px solid var(--border)", background: "var(--background-card)" } as const;
const heading = {
  fontFamily: "var(--font-display)",
  fontSize: "clamp(22px, 2.4vw, 28px)",
  fontWeight: 800,
  letterSpacing: "-0.5px",
  color: "var(--foreground)",
} as const;

function ItemGrid({ items }: { items: BusinessCatalogItem[] }) {
  return (
    <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {items.map((item) => (
        <div key={item.id} className="rounded-xl p-5" style={card}>
          <div className="flex items-start justify-between gap-3">
            <p className="font-semibold" style={{ color: "var(--foreground)" }}>{item.name}</p>
            <span className="shrink-0 rounded-full px-2.5 py-0.5 text-[12px] tabular-nums" style={{ border: "1px solid var(--border)", color: "var(--muted-foreground)" }}>
              {item.comingSoon ? "Coming soon" : formatCatalogPrice(item.price)}
            </span>
          </div>
          <p className="mt-2 text-[14px] leading-relaxed" style={{ color: "var(--muted-foreground)" }}>
            {item.description}
          </p>
        </div>
      ))}
    </div>
  );
}

export function BusinessPricingContent({ showExtras = true }: { showExtras?: boolean }) {
  const { catalog, loading, usingFallback } = useBusinessCatalog();
  const [annual, setAnnual] = useState(false);
  const addons = catalog.items.filter((item) => item.section === "addon");
  const payAsYouGo = catalog.items.filter((item) => item.section === "pay_as_you_go");

  return (
    <div>
      <div className="flex flex-col items-center gap-3">
        <p className="text-[13px]" style={{ color: "var(--muted-foreground)" }}>
          {loading
            ? "Checking prices for your region…"
            : usingFallback
              ? "Showing standard prices. Your regional price is shown at sign-up."
              : `${BUSINESS_ZONE_LABELS[catalog.zone]}${catalog.countryCode ? ` · ${catalog.countryCode}` : ""}`}
        </p>
        <div className="inline-flex rounded-full p-1" style={card} role="group" aria-label="Billing period">
          {[
            { id: false, label: "Monthly" },
            { id: true, label: "Annual · save ~20%" },
          ].map((option) => (
            <button
              key={option.label}
              type="button"
              aria-pressed={annual === option.id}
              onClick={() => setAnnual(option.id)}
              className="rounded-full px-4 py-1.5 text-[13px] font-medium"
              style={annual === option.id ? { background: "var(--primary)", color: "#fff" } : { color: "var(--muted-foreground)" }}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>

      <section aria-labelledby="business-plans-heading" className="mt-10">
        <h2 id="business-plans-heading" className="sr-only">Plans</h2>
        <div className={`grid grid-cols-1 gap-5 md:grid-cols-3 ${loading ? "opacity-70" : ""}`}>
          {catalog.plans.map((plan) => {
            const price = annual ? plan.annual : plan.monthly;
            return (
              <div
                key={plan.id}
                className="relative flex flex-col rounded-2xl p-6"
                style={{ ...card, ...(plan.popular ? { border: "1px solid var(--primary)", boxShadow: "0 0 40px rgba(108,71,255,0.2)" } : {}) }}
              >
                {plan.popular ? (
                  <span className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full px-3 py-0.5 text-[11px] font-semibold text-white" style={{ background: "var(--primary)" }}>
                    Most popular
                  </span>
                ) : null}
                <p className="text-[20px] font-bold" style={{ color: "var(--foreground)", fontFamily: "var(--font-display)" }}>
                  {plan.name}
                </p>
                <p className="mt-1 text-[14px]" style={{ color: "var(--muted-foreground)" }}>{plan.description}</p>
                <p className="mt-4 text-[32px] font-bold tabular-nums" style={{ color: "var(--foreground)" }}>
                  {formatCatalogPrice(price)}
                </p>
                <ul className="mt-4 flex-1 space-y-2 text-[14px]" style={{ color: "var(--foreground)" }}>
                  {plan.features.map((feature) => (
                    <li key={feature} className="flex gap-2">
                      <span aria-hidden style={{ color: "var(--primary-alt)" }}>✓</span>
                      {feature}
                    </li>
                  ))}
                </ul>
                <a
                  href={plan.signupUrl}
                  className="mt-6 block rounded-lg py-3 text-center text-[14px] font-semibold no-underline"
                  style={plan.popular ? { background: "var(--primary)", color: "#fff" } : { border: "1px solid var(--border)", color: "var(--foreground)" }}
                >
                  Start free trial
                </a>
              </div>
            );
          })}
        </div>
        <p className="mt-4 text-center text-[13px]" style={{ color: "var(--muted-foreground)" }}>
          Every new account gets {catalog.plans.find((plan) => plan.id === catalog.trial.plan)?.name ?? BUSINESS_TRIAL_PLAN_NAME} free for {catalog.trial.days} days, no card needed. Without a plan it moves to Free and keeps your data.
        </p>
      </section>

      {showExtras ? (
        <>
          <section aria-labelledby="business-addons-heading" className="mt-16">
            <h2 id="business-addons-heading" style={heading}>Add-ons</h2>
            <p className="mt-2 text-[14px]" style={{ color: "var(--muted-foreground)" }}>
              Optional monthly extras, billed with your plan.
            </p>
            <ItemGrid items={addons} />
          </section>

          <section aria-labelledby="business-payg-heading" className="mt-16">
            <h2 id="business-payg-heading" style={heading}>Pay as you go</h2>
            <p className="mt-2 text-[14px]" style={{ color: "var(--muted-foreground)" }}>
              One-time packs and services. Packs are cheaper than overage; overage only applies if you run out and have switched it on in Billing.
            </p>
            <ItemGrid items={payAsYouGo} />
            {catalog.overage.length > 0 ? (
              <div className="mt-4 rounded-xl p-5" style={card}>
                <p className="font-semibold" style={{ color: "var(--foreground)" }}>Overage (off by default)</p>
                <p className="mt-1 text-[14px]" style={{ color: "var(--muted-foreground)" }}>
                  Keep working after your monthly allowance runs out. Billed per use at the end of the month.
                </p>
                <ul className="mt-3 space-y-1 text-[14px]">
                  {catalog.overage.map((item) => (
                    <li key={item.id} className="flex justify-between gap-4">
                      <span style={{ color: "var(--foreground)" }}>{item.name}</span>
                      <span className="tabular-nums" style={{ color: "var(--muted-foreground)" }}>
                        {formatCatalogPrice(item.price)} per {item.unit}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </section>
        </>
      ) : (
        <p className="mt-8 text-center">
          <Link href="/business/pricing" className="text-[14px] font-semibold no-underline" style={{ color: "var(--primary)" }}>
            Full pricing, add-ons and pay as you go →
          </Link>
        </p>
      )}
    </div>
  );
}
