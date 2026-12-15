import { describe, expect, it } from "vitest";
import type { PublicPlan } from "@/lib/plans-public-fallback";
import {
  freePlan,
  joinNames,
  limitLabel,
  limitLine,
  maxAnnualSavingsPercent,
  multiBrandPlanNames,
  planNames,
  planPrice,
} from "./pricing-display";

const plan = (overrides: Partial<PublicPlan>): PublicPlan => ({
  plan: "starter",
  displayName: "Starter",
  description: null,
  priceMonthlyCents: 3900,
  priceAnnualCents: 39000,
  stripePriceIdMonthly: null,
  stripePriceIdAnnual: null,
  maxClients: 5,
  maxContentPerMonth: 50,
  maxCampaigns: 5,
  maxTeamMembers: 2,
  maxPlatformConnections: 10,
  adManagement: false,
  trendIntelligence: false,
  socialListening: false,
  apiAccess: false,
  whiteLabel: false,
  prioritySupport: false,
  webhooks: false,
  clientPortal: false,
  monthlyCreditsIncluded: null,
  ...overrides,
});

// The live sabujipro.com plans as of December 2026.
const live = [
  plan({ plan: "free", displayName: "Free", priceMonthlyCents: 0, priceAnnualCents: 0, maxClients: 1, maxCampaigns: 0, maxPlatformConnections: 0 }),
  plan({}),
  plan({ plan: "pro", displayName: "Pro", priceMonthlyCents: 8900, priceAnnualCents: 89000, maxClients: 10 }),
  plan({ plan: "enterprise", displayName: "Enterprise", priceMonthlyCents: 19900, priceAnnualCents: 190900, maxClients: 30, maxCampaigns: null }),
];

describe("planPrice", () => {
  it("shows the annual total as a monthly equivalent, not ×12 per month", () => {
    expect(planPrice(live[1], "annual")).toEqual({
      kind: "paid",
      perMonthCents: 3250,
      billedYearlyCents: 39000,
      savingsPercent: 17,
    });
    expect(planPrice(live[3], "annual")).toMatchObject({ perMonthCents: 15908, savingsPercent: 20 });
  });

  it("keeps monthly prices as they are", () => {
    expect(planPrice(live[1], "monthly")).toEqual({ kind: "paid", perMonthCents: 3900 });
  });

  it("handles free and custom plans", () => {
    expect(planPrice(live[0], "annual")).toEqual({ kind: "free" });
    expect(planPrice(plan({ priceMonthlyCents: null, priceAnnualCents: null }), "annual")).toEqual({
      kind: "custom",
    });
  });

  it("omits a saving when the annual price is not cheaper", () => {
    const price = planPrice(plan({ priceAnnualCents: 3900 * 12 }), "annual");
    expect(price).not.toHaveProperty("savingsPercent");
  });

  it("reports the best real saving for the toggle", () => {
    expect(maxAnnualSavingsPercent(live)).toBe(20);
    expect(maxAnnualSavingsPercent([live[0]])).toBeNull();
  });
});

describe("limits", () => {
  it("matches service enforcement: null and 0 are unlimited", () => {
    expect(limitLabel(null)).toBe("Unlimited");
    expect(limitLabel(0)).toBe("Unlimited");
    expect(limitLabel(5)).toBe("5");
  });

  it("writes card lines that agree with the table", () => {
    expect(limitLine(1, "brand", "brands")).toBe("1 brand");
    expect(limitLine(5, "brand", "brands")).toBe("5 brands");
    expect(limitLine(0, "campaign", "campaigns")).toBe("Unlimited campaigns");
    expect(limitLine(null, "campaign", "campaigns")).toBe("Unlimited campaigns");
  });
});

describe("plan names", () => {
  it("names only plans that are on sale", () => {
    expect(planNames(["scale", "enterprise"], live)).toEqual(["Enterprise"]);
    expect(planNames(["launch"], live)).toEqual([]);
    expect(freePlan(live)?.displayName).toBe("Free");
  });

  it("joins names readably", () => {
    expect(joinNames([])).toBe("");
    expect(joinNames(["Pro"])).toBe("Pro");
    expect(joinNames(["Starter", "Pro", "Enterprise"])).toBe("Starter, Pro & Enterprise");
  });

  it("picks the two highest-brand plans for multi-brand work", () => {
    expect(multiBrandPlanNames(live)).toEqual(["Pro", "Enterprise"]);
  });
});
