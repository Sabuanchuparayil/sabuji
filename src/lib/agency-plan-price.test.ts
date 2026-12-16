import { describe, expect, it, vi } from "vitest";
import type Stripe from "stripe";
import {
  parseCheckoutPlans,
  planPriceLookupKey,
  resolvePlanPriceId,
  type CheckoutPlan,
} from "./agency-plan-price";

const team: CheckoutPlan = {
  plan: "pro",
  displayName: "Team",
  priceMonthlyCents: 8900,
  priceAnnualCents: 89000,
  stripePriceIdMonthly: null,
  stripePriceIdAnnual: null,
};

const fakeStripe = (existing: string[] = [], createId = "price_new") => {
  const list = vi.fn(async () => ({ data: existing.map((id) => ({ id })) }));
  const create = vi.fn(async () => ({ id: createId }));
  const stripe = { prices: { list, create } } as unknown as Pick<Stripe, "prices">;
  return { stripe, list, create };
};

describe("resolvePlanPriceId", () => {
  it("uses the price ID configured in Admin", async () => {
    const { stripe, list } = fakeStripe();
    const id = await resolvePlanPriceId(stripe, { ...team, stripePriceIdAnnual: "price_admin" }, "annual", "Sabuji");
    expect(id).toBe("price_admin");
    expect(list).not.toHaveBeenCalled();
  });

  it("reuses the price already created for this plan, interval and amount", async () => {
    const { stripe, list, create } = fakeStripe(["price_existing"]);
    const id = await resolvePlanPriceId(stripe, team, "monthly", "Sabuji");
    expect(id).toBe("price_existing");
    expect(list).toHaveBeenCalledWith({ lookup_keys: ["sabuji_agency_pro_monthly_8900"], active: true, limit: 1 });
    expect(create).not.toHaveBeenCalled();
  });

  it("creates a tagged recurring price from the plan amount", async () => {
    const { stripe, create } = fakeStripe();
    const id = await resolvePlanPriceId(stripe, team, "annual", "Sabuji");
    expect(id).toBe("price_new");
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        currency: "usd",
        unit_amount: 89000,
        recurring: { interval: "year" },
        lookup_key: "sabuji_agency_pro_annual_89000",
        transfer_lookup_key: true,
        product_data: expect.objectContaining({
          name: "Sabuji — Team plan",
          metadata: expect.objectContaining({ product_line: "agency", sabuji_plan: "pro" }),
        }),
      }),
    );
  });

  it("returns null for free plans and plans without a price", async () => {
    const { stripe, create } = fakeStripe();
    expect(await resolvePlanPriceId(stripe, { plan: "free", priceMonthlyCents: 0 }, "monthly", "Sabuji")).toBeNull();
    expect(await resolvePlanPriceId(stripe, { plan: "enterprise" }, "annual", "Sabuji")).toBeNull();
    expect(create).not.toHaveBeenCalled();
  });

  it("picks up the price a concurrent checkout created first", async () => {
    const list = vi
      .fn()
      .mockResolvedValueOnce({ data: [] })
      .mockResolvedValueOnce({ data: [{ id: "price_raced" }] });
    const create = vi.fn(async () => {
      throw new Error("lookup_key already in use");
    });
    const stripe = { prices: { list, create } } as unknown as Pick<Stripe, "prices">;
    expect(await resolvePlanPriceId(stripe, team, "monthly", "Sabuji")).toBe("price_raced");
  });
});

describe("parseCheckoutPlans", () => {
  it("keeps valid rows and drops malformed ones", () => {
    const plans = parseCheckoutPlans([
      { plan: "starter", displayName: "Solo", priceMonthlyCents: 3900, stripePriceIdMonthly: "" },
      { plan: 7 },
      null,
    ]);
    expect(plans).toEqual([
      {
        plan: "starter",
        displayName: "Solo",
        priceMonthlyCents: 3900,
        priceAnnualCents: null,
        stripePriceIdMonthly: null,
        stripePriceIdAnnual: null,
      },
    ]);
    expect(parseCheckoutPlans({})).toEqual([]);
  });

  it("builds lookup keys that change with the amount", () => {
    expect(planPriceLookupKey("starter", "monthly", 3900)).not.toBe(planPriceLookupKey("starter", "monthly", 4900));
  });
});
