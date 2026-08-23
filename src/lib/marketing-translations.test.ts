import { describe, expect, it } from "vitest";
import { SUPPORTED_LOCALES } from "./i18n";
import { MARKETING_COPY, translateMarketing } from "./marketing-translations";

describe("translateMarketing", () => {
  it("returns English copy for en", () => {
    expect(translateMarketing("en", "pricingTitle")).toBe(MARKETING_COPY.pricingTitle);
  });

  it("translates Arabic pricing and nav copy", () => {
    expect(translateMarketing("ar", "pricingTitle")).toBe("أسعار بسيطة لكل علامة تجارية");
    expect(translateMarketing("ar", "navPricing")).toBe("الأسعار");
  });

  it.each(["ar", "hi", "ur", "bn", "ta", "te", "ml"] as const)(
    "does not leave %s tagline in English",
    (locale) => {
      expect(translateMarketing(locale, "tagline")).not.toBe(MARKETING_COPY.tagline);
      expect(translateMarketing(locale, "pricingTitle")).not.toBe(MARKETING_COPY.pricingTitle);
    },
  );

  it("covers every supported locale for every key", () => {
    const keys = Object.keys(MARKETING_COPY) as (keyof typeof MARKETING_COPY)[];
    for (const locale of SUPPORTED_LOCALES) {
      for (const key of keys) {
        expect(translateMarketing(locale, key).length).toBeGreaterThan(0);
      }
    }
  });
});
