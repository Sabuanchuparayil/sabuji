import { Suspense } from "react";
import type { Metadata } from "next";
import { CANONICAL_SITE_ORIGIN } from "@sabuji/shared";
import { PricingContent } from "./PricingContent";
import { PricingHero } from "./PricingHero";
import { AudienceSwitch } from "@/components/marketing/business/AudienceSwitch";

export const metadata: Metadata = {
  title: "Plans & Pricing",
  description: "Sabuji for agencies pricing: Launch, Solo, Team and Enterprise plans for teams running client brands. Marketing a single business? See Sabuji Social OS business pricing.",
  alternates: { canonical: `${CANONICAL_SITE_ORIGIN}/pricing` },
  openGraph: {
    url: `${CANONICAL_SITE_ORIGIN}/pricing`,
    title: "Plans & Pricing — Sabuji",
    description:
      "Sabuji for agencies pricing: Launch, Solo, Team and Enterprise plans for teams running client brands.",
  },
};

export default function PricingPage() {
  return (
    <section
      style={{
        paddingTop: 120,
        paddingBottom: 80,
        minHeight: "100vh",
        background: "var(--background)",
      }}
    >
      <div className="mkt-container">
        <AudienceSwitch active="agency" />
        <PricingHero />
        <Suspense fallback={<div className="text-center py-16" style={{ color: "var(--muted-foreground)" }}>Loading plans…</div>}>
          <PricingContent variant="embedded" />
        </Suspense>
      </div>
    </section>
  );
}
