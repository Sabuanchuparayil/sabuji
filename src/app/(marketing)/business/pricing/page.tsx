import type { Metadata } from "next";
import Link from "next/link";
import { CANONICAL_SITE_ORIGIN } from "@sabuji/shared";
import { AudienceSwitch } from "@/components/marketing/business/AudienceSwitch";
import { BusinessPricingContent } from "@/components/marketing/business/BusinessPricingContent";
import { BUSINESS_TRIAL_DAYS } from "@/lib/business-product";

const DESCRIPTION = `Sabuji Social OS pricing for a single business: Growth, Scale and Pro plans with regional pricing, monthly add-ons and pay-as-you-go packs. ${BUSINESS_TRIAL_DAYS}-day free trial, no card.`;

export const metadata: Metadata = {
  title: "Business Pricing",
  description: DESCRIPTION,
  alternates: { canonical: `${CANONICAL_SITE_ORIGIN}/business/pricing` },
  openGraph: {
    url: `${CANONICAL_SITE_ORIGIN}/business/pricing`,
    title: "Business Pricing — Sabuji Social OS",
    description: DESCRIPTION,
  },
};

const FAQ = [
  {
    q: "What is regional pricing?",
    a: "Prices are adjusted to purchasing power where you do business (Zones A, B and C). Every zone gets the same features.",
  },
  {
    q: "How does the free trial work?",
    a: `Every new account gets the Scale plan free for ${BUSINESS_TRIAL_DAYS} days, no card needed. Before the trial ends, choose a plan and add a card to keep going.`,
  },
  {
    q: "What happens if I don't upgrade?",
    a: "Your account moves to the free plan. Your data stays, and you keep Pulse scans, marketplace access and lead previews. Upgrade any time to unlock the rest again.",
  },
  {
    q: "What's the difference between add-ons and pay as you go?",
    a: "Add-ons are monthly extras billed with your plan, like an extra brand or inbox seat. Pay as you go covers one-time packs and services. Lead and email packs top up this month's allowance and cost less than overage.",
  },
  {
    q: "Is this the right product for an agency?",
    a: "Sabuji Social OS is built for a single business. If you run marketing for client brands, Sabuji for agencies adds client workspaces, approvals, white-label reports and client portals.",
  },
  {
    q: "Can I switch plans later?",
    a: "Yes. Upgrade or downgrade any time from Settings → Billing. Changes take effect on your next billing cycle.",
  },
];

export default function BusinessPricingPage() {
  return (
    <section style={{ paddingTop: 120, paddingBottom: 80, minHeight: "100vh", background: "var(--background)" }}>
      <div className="mkt-container">
        <AudienceSwitch active="business" />
        <div className="mb-12 text-center">
          <p className="text-[12px] font-semibold uppercase tracking-[0.12em]" style={{ color: "var(--primary)" }}>
            Sabuji Social OS · for a single business
          </p>
          <h1
            className="mt-3"
            style={{ fontFamily: "var(--font-display)", fontSize: "clamp(30px, 4vw, 48px)", fontWeight: 800, letterSpacing: "-1.5px", color: "var(--foreground)", lineHeight: 1.1 }}
          >
            Try Scale free for {BUSINESS_TRIAL_DAYS} days.
          </h1>
          <p className="mx-auto mt-3 max-w-xl text-[17px]" style={{ color: "var(--muted-foreground)" }}>
            No card to start. Prices are adjusted for where you do business, with the same features everywhere.
          </p>
        </div>

        <BusinessPricingContent />

        <section aria-labelledby="business-faq-heading" className="mx-auto mt-20 max-w-3xl">
          <h2
            id="business-faq-heading"
            style={{ fontFamily: "var(--font-display)", fontSize: "clamp(22px, 2.4vw, 28px)", fontWeight: 800, color: "var(--foreground)" }}
          >
            Frequently asked questions
          </h2>
          <div className="mt-6 space-y-3">
            {FAQ.map((item) => (
              <details key={item.q} className="rounded-xl p-5" style={{ border: "1px solid var(--border)", background: "var(--background-card)" }}>
                <summary className="cursor-pointer font-semibold" style={{ color: "var(--foreground)" }}>
                  {item.q}
                </summary>
                <p className="mt-3 text-[14px] leading-relaxed" style={{ color: "var(--muted-foreground)" }}>
                  {item.a}
                </p>
              </details>
            ))}
          </div>
          <p className="mt-8 text-center text-[14px]" style={{ color: "var(--muted-foreground)" }}>
            Not sure which Sabuji fits?{" "}
            <Link href="/compare" className="font-medium no-underline" style={{ color: "var(--primary)" }}>
              Compare both →
            </Link>
          </p>
        </section>
      </div>
    </section>
  );
}
