import type { Metadata } from "next";
import { CANONICAL_SITE_ORIGIN } from "@sabuji/shared";
import { ProductChooser } from "@/components/marketing/business/ProductChooser";
import { ProductComparison } from "@/components/marketing/business/ProductComparison";

const DESCRIPTION =
  "Sabuji Social OS is for one business marketing itself; Sabuji for agencies is for teams running client brands. Compare them side by side, or answer three questions for a recommendation.";

export const metadata: Metadata = {
  title: "Which Sabuji is right for you?",
  description: DESCRIPTION,
  alternates: { canonical: `${CANONICAL_SITE_ORIGIN}/compare` },
  openGraph: { url: `${CANONICAL_SITE_ORIGIN}/compare`, title: "Which Sabuji is right for you?", description: DESCRIPTION },
};

export default function ComparePage() {
  return (
    <section style={{ paddingTop: 120, paddingBottom: 80, minHeight: "100vh", background: "var(--background)" }}>
      <div className="mkt-container max-w-5xl">
        <div className="mb-10 text-center">
          <h1 style={{ fontFamily: "var(--font-display)", fontSize: "clamp(30px, 4vw, 48px)", fontWeight: 800, letterSpacing: "-1.5px", color: "var(--foreground)", lineHeight: 1.1 }}>
            Which Sabuji is right for you?
          </h1>
          <p className="mx-auto mt-3 max-w-2xl text-[17px]" style={{ color: "var(--muted-foreground)" }}>
            The short answer: if the brands are yours, use Sabuji Social OS. If they belong to your clients, use Sabuji for agencies.
          </p>
        </div>

        <section aria-labelledby="quiz-heading" className="mx-auto max-w-3xl">
          <h2 id="quiz-heading" className="mb-4 text-[20px] font-bold" style={{ color: "var(--foreground)" }}>
            Three quick questions
          </h2>
          <ProductChooser />
        </section>

        <section aria-labelledby="compare-heading" className="mt-16">
          <h2 id="compare-heading" className="mb-4 text-[20px] font-bold" style={{ color: "var(--foreground)" }}>
            Side by side
          </h2>
          <ProductComparison />
        </section>
      </div>
    </section>
  );
}
