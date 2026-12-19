import { describe, expect, it } from "vitest";
import {
  BUSINESS_CATALOG_FALLBACK,
  BUSINESS_CATALOG_URL,
  businessSignupUrl,
  formatCatalogPrice,
  parseBusinessCatalog,
} from "./business-product";

describe("parseBusinessCatalog", () => {
  it("accepts the shape the business app publishes", () => {
    const parsed = parseBusinessCatalog(JSON.parse(JSON.stringify(BUSINESS_CATALOG_FALLBACK)));
    expect(parsed?.plans.map((p) => p.id)).toEqual(["growth", "scale", "pro"]);
  });

  it("rejects other versions, product lines and malformed feeds", () => {
    expect(parseBusinessCatalog(null)).toBeNull();
    expect(parseBusinessCatalog({ ...BUSINESS_CATALOG_FALLBACK, version: 2 })).toBeNull();
    expect(parseBusinessCatalog({ ...BUSINESS_CATALOG_FALLBACK, productLine: "agency" })).toBeNull();
    expect(parseBusinessCatalog({ ...BUSINESS_CATALOG_FALLBACK, plans: [] })).toBeNull();
    expect(parseBusinessCatalog({ ...BUSINESS_CATALOG_FALLBACK, zone: "Z" })).toBeNull();
    expect(
      parseBusinessCatalog({ ...BUSINESS_CATALOG_FALLBACK, items: [{ id: "x", name: "X", section: "plan" }] }),
    ).toBeNull();
  });
});

describe("formatCatalogPrice", () => {
  it("formats whole, fractional and missing prices", () => {
    expect(formatCatalogPrice({ amount: 3900, currency: "usd", available: true, interval: "month" })).toBe("$39/mo");
    expect(formatCatalogPrice({ amount: 37400, currency: "usd", available: true, interval: "year" })).toBe("$374/yr");
    expect(formatCatalogPrice({ amount: 10, currency: "usd", available: true, interval: null })).toBe("$0.10");
    expect(formatCatalogPrice(null)).toBe("—");
  });
});

describe("launch catalog", () => {
  it("asks the business app for the worldwide list price", () => {
    expect(BUSINESS_CATALOG_URL).toBe("https://app.sabujipro.com/api/public/plans?zone=A");
    expect(BUSINESS_CATALOG_FALLBACK.zone).toBe("A");
    expect(BUSINESS_CATALOG_FALLBACK.plans.map((plan) => plan.monthly?.amount)).toEqual([3900, 8900, 14900]);
  });
});

describe("businessSignupUrl", () => {
  it("adds the plan only when given", () => {
    expect(businessSignupUrl()).toBe("https://app.sabujipro.com/signup");
    expect(businessSignupUrl("pro")).toBe("https://app.sabujipro.com/signup?plan=pro");
  });
});
