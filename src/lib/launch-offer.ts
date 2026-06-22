/** Launch offer: $19/mo for 3 months (Pro features), then standard Pro pricing. */

export const LAUNCH_OFFER_COUPON = "LAUNCH19";
export const REFERRAL_OFFER_COUPON = "REFERRAL19";
export const LAUNCH_BUNDLE_SEO_PRICE_USD = 5;
export const LAUNCH_BUNDLE_TOTAL_USD = 24;
export const LAUNCH_OFFER_PRICE_USD = 19;
export const LAUNCH_OFFER_REGULAR_PRICE_USD = 29;
export const LAUNCH_OFFER_TARGET_PLAN = "pro";
export const LAUNCH_OFFER_DURATION_MONTHS = 3;
export const LAUNCH_OFFER_VALIDITY_DAYS = 7;

const LAUNCH_COUPONS = new Set([LAUNCH_OFFER_COUPON, REFERRAL_OFFER_COUPON]);

export function isLaunchOfferCoupon(code: string | null | undefined): boolean {
  return LAUNCH_COUPONS.has((code ?? "").trim().toUpperCase());
}

export function signupCouponForSource(opts: { ref?: string | null; plan?: string | null; coupon?: string | null }): string {
  if (opts.ref?.trim()) return REFERRAL_OFFER_COUPON;
  if (isLaunchOfferParam(opts.plan, opts.coupon)) return LAUNCH_OFFER_COUPON;
  return (opts.coupon ?? "").trim().toUpperCase();
}

export function isLaunchOfferParam(plan: string | null | undefined, coupon: string | null | undefined): boolean {
  const p = (plan ?? "").trim().toLowerCase();
  const c = (coupon ?? "").trim().toUpperCase();
  return p === "launch" || c === LAUNCH_OFFER_COUPON || c === REFERRAL_OFFER_COUPON;
}

export function launchOfferSignupUrl(opts?: { ref?: string; scanId?: string; coupon?: string }): string {
  const params = new URLSearchParams();
  params.set("plan", "launch");
  const coupon =
    opts?.coupon ?? (opts?.ref?.trim() ? REFERRAL_OFFER_COUPON : LAUNCH_OFFER_COUPON);
  params.set("coupon", coupon);
  if (opts?.ref?.trim()) params.set("ref", opts.ref.trim());
  if (opts?.scanId?.trim()) params.set("scanId", opts.scanId.trim());
  return `/auth/signup?${params.toString()}`;
}

export function launchOfferExpiryLabel(fromDate: Date = new Date()): string {
  const expiry = new Date(fromDate);
  expiry.setDate(expiry.getDate() + LAUNCH_OFFER_VALIDITY_DAYS);
  return expiry.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
}
