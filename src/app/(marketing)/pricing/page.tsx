import { Suspense } from "react";
import type { Metadata } from "next";
import { CANONICAL_SITE_ORIGIN } from "@sabuji/shared";
import { PricingContent } from "./PricingContent";
import { PricingHero } from "./PricingHero";

export const metadata: Metadata = {
  title: "Plans & Pricing",
  description: "Simple pricing for every brand. Whether you manage your own brand or run an agency, there's a plan that scales with you.",
  alternates: { canonical: `${CANONICAL_SITE_ORIGIN}/pricing` },
  openGraph: {
    url: `${CANONICAL_SITE_ORIGIN}/pricing`,
    title: "Plans & Pricing — Sabuji",
    description:
      "Simple pricing for every brand. Whether you manage your own brand or run an agency, there's a plan that scales with you.",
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
        <PricingHero />
        <Suspense fallback={<div className="text-center py-16" style={{ color: "var(--muted-foreground)" }}>Loading plans…</div>}>
          <PricingContent variant="embedded" />
        </Suspense>
      </div>
    </section>
  );
}
