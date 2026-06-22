/** Launch offer: $19/mo for 3 months (Pro features), then standard Pro pricing. */

export const LAUNCH_OFFER_COUPON = "LAUNCH19";
export const LAUNCH_OFFER_PRICE_USD = 19;
export const LAUNCH_OFFER_REGULAR_PRICE_USD = 39;
export const LAUNCH_OFFER_TARGET_PLAN = "pro";
export const LAUNCH_OFFER_DURATION_MONTHS = 3;
export const LAUNCH_OFFER_VALIDITY_DAYS = 7;

export function isLaunchOfferParam(plan: string | null | undefined, coupon: string | null | undefined): boolean {
  const p = (plan ?? "").trim().toLowerCase();
  const c = (coupon ?? "").trim().toUpperCase();
  return p === "launch" || c === LAUNCH_OFFER_COUPON;
}

export function launchOfferSignupUrl(opts?: { ref?: string; scanId?: string; coupon?: string }): string {
  const params = new URLSearchParams();
  params.set("plan", "launch");
  params.set("coupon", opts?.coupon ?? LAUNCH_OFFER_COUPON);
  if (opts?.ref?.trim()) params.set("ref", opts.ref.trim());
  if (opts?.scanId?.trim()) params.set("scanId", opts.scanId.trim());
  return `/auth/signup?${params.toString()}`;
}

export function launchOfferExpiryLabel(fromDate: Date = new Date()): string {
  const expiry = new Date(fromDate);
  expiry.setDate(expiry.getDate() + LAUNCH_OFFER_VALIDITY_DAYS);
  return expiry.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
}
