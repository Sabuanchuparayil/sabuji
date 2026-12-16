import type Stripe from "stripe";
import { planDisplayName } from "@/lib/plan-names";

export type BillingInterval = "monthly" | "annual";

/** The subset of a platform `/plans` row that checkout needs. */
export type CheckoutPlan = {
  plan: string;
  displayName?: string | null;
  priceMonthlyCents?: number | null;
  priceAnnualCents?: number | null;
  stripePriceIdMonthly?: string | null;
  stripePriceIdAnnual?: string | null;
};

type StripePrices = Pick<Stripe, "prices">;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const optionalNumber = (value: unknown): number | null =>
  typeof value === "number" && Number.isFinite(value) ? value : null;

const optionalString = (value: unknown): string | null =>
  typeof value === "string" && value.trim() ? value.trim() : null;

export function parseCheckoutPlans(value: unknown): CheckoutPlan[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((row): CheckoutPlan[] => {
    if (!isRecord(row) || typeof row.plan !== "string" || !row.plan.trim()) return [];
    return [
      {
        plan: row.plan.trim(),
        displayName: optionalString(row.displayName),
        priceMonthlyCents: optionalNumber(row.priceMonthlyCents),
        priceAnnualCents: optionalNumber(row.priceAnnualCents),
        stripePriceIdMonthly: optionalString(row.stripePriceIdMonthly),
        stripePriceIdAnnual: optionalString(row.stripePriceIdAnnual),
      },
    ];
  });
}

/** The amount is part of the key, so changing a plan price in Admin creates a new Stripe price. */
export function planPriceLookupKey(plan: string, interval: BillingInterval, amountCents: number): string {
  return `sabuji_agency_${plan}_${interval}_${amountCents}`;
}

export function planAmountCents(plan: CheckoutPlan, interval: BillingInterval): number | null {
  const amount = interval === "annual" ? plan.priceAnnualCents : plan.priceMonthlyCents;
  if (amount == null || !Number.isInteger(amount) || amount <= 0) return null;
  return amount;
}

async function findPriceByLookupKey(stripe: StripePrices, lookupKey: string): Promise<string | null> {
  const existing = await stripe.prices.list({ lookup_keys: [lookupKey], active: true, limit: 1 });
  return existing.data[0]?.id ?? null;
}

/**
 * Stripe price for a plan checkout: the ID configured in Admin when set, otherwise a price
 * created (once) from the plan's DB amount. Returns null for free or unpriced plans.
 */
export async function resolvePlanPriceId(
  stripe: StripePrices,
  plan: CheckoutPlan,
  interval: BillingInterval,
  platformName: string,
): Promise<string | null> {
  const configured = interval === "annual" ? plan.stripePriceIdAnnual : plan.stripePriceIdMonthly;
  if (configured) return configured;

  const amount = planAmountCents(plan, interval);
  if (amount == null) return null;

  const lookupKey = planPriceLookupKey(plan.plan, interval, amount);
  const found = await findPriceByLookupKey(stripe, lookupKey);
  if (found) return found;

  const name = plan.displayName?.trim() || planDisplayName(plan.plan);
  const metadata = { product_line: "agency", catalog_section: "plan", sabuji_plan: plan.plan, interval };
  try {
    const created = await stripe.prices.create({
      currency: "usd",
      unit_amount: amount,
      recurring: { interval: interval === "annual" ? "year" : "month" },
      lookup_key: lookupKey,
      // An archived price keeps its lookup key; move the key here instead of failing for good.
      transfer_lookup_key: true,
      product_data: { name: `${platformName} — ${name} plan`, metadata },
      metadata,
    });
    return created.id;
  } catch (err) {
    // A concurrent checkout may have created the same lookup key first.
    const raced = await findPriceByLookupKey(stripe, lookupKey);
    if (raced) return raced;
    throw err;
  }
}
