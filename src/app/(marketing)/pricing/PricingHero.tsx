"use client";

import { useLocale } from "@/components/providers/LocaleProvider";

export function PricingHero() {
  const { t } = useLocale();
  return (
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
        {t("pricingTitle")}
      </h1>
      <p style={{ fontSize: 17, color: "var(--muted-foreground)", maxWidth: 560, margin: "0 auto" }}>
        {t("pricingSubtitle")}
      </p>
    </div>
  );
}
