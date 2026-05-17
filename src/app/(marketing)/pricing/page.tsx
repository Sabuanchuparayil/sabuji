import { Suspense } from "react";
import type { Metadata } from "next";
import { CANONICAL_SITE_ORIGIN } from "@sabuji/shared";
import { PricingContent } from "./PricingContent";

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
        <div className="text-center mb-12">
          <h1
            style={{
              fontFamily: "var(--font-display)",
              fontSize: "clamp(30px, 4vw, 48px)",
              fontWeight: 800,
              letterSpacing: "-1.5px",
              color: "var(--foreground)",
              lineHeight: 1.1,
              marginBottom: 14,
            }}
          >
            Simple pricing for every brand
          </h1>
          <p style={{ fontSize: 17, color: "var(--muted-foreground)", maxWidth: 560, margin: "0 auto" }}>
            Whether you're managing your own brand or running a full agency, there's a plan that scales with you. No long-term contracts.
          </p>
        </div>
        <Suspense fallback={<div className="text-center py-16" style={{ color: "var(--muted-foreground)" }}>Loading plans…</div>}>
          <PricingContent variant="embedded" />
        </Suspense>
      </div>
    </section>
  );
}
