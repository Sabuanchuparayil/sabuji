export type BillingReturnTo = "/" | "/pricing" | "/dashboard/usage";

export const BILLING_CHECKOUT_ERROR_MESSAGES: Record<string, string> = {
  invalid_pack: "That credit pack is not available.",
  invalid_request: "Checkout could not be started. Please check your selection and try again.",
  partner_required: "Sign in with a partner account to continue checkout.",
  billing_unavailable: "Billing is not available right now. Please try again later or contact support.",
  checkout_failed: "Checkout could not be started. Please try again.",
  rate_limited: "Too many attempts. Please wait a moment and try again.",
};

export function safeBillingReturnTo(raw: string | null | undefined): BillingReturnTo {
  const t = (raw ?? "").trim();
  if (t === "/" || t === "/pricing" || t === "/dashboard/usage") return t;
  return "/pricing";
}

export function withSearchParams(path: string, params: Record<string, string>): string {
  const url = new URL(path, "http://local.invalid");
  for (const [key, value] of Object.entries(params)) {
    if (value) url.searchParams.set(key, value);
  }
  return `${url.pathname}${url.search}`;
}

export function checkoutErrorCode(status: number, bodyError?: string): string {
  const err = (bodyError ?? "").toLowerCase();
  if (status === 403) return "partner_required";
  if (status === 429) return "rate_limited";
  if (status === 400 && err.includes("pack")) return "invalid_pack";
  if (status === 400) return "invalid_request";
  if (status === 503) return "billing_unavailable";
  return "checkout_failed";
}

export function messageForCheckoutError(code: string | null | undefined): string {
  if (!code) return BILLING_CHECKOUT_ERROR_MESSAGES.checkout_failed;
  return BILLING_CHECKOUT_ERROR_MESSAGES[code] ?? BILLING_CHECKOUT_ERROR_MESSAGES.checkout_failed;
}

export function creditPackCheckoutNavUrl(packId: string, returnTo: BillingReturnTo): string {
  const q = new URLSearchParams({ packId, returnTo });
  return `/api/billing/checkout-session?${q.toString()}`;
}

export function subscriptionCheckoutNavUrl(
  plan: string,
  interval: "monthly" | "annual",
  returnTo: BillingReturnTo,
): string {
  const q = new URLSearchParams({ plan, interval, returnTo });
  return `/api/billing/subscription-checkout?${q.toString()}`;
}

export function addonCheckoutNavUrl(addonSlug: string, returnTo: BillingReturnTo): string {
  const q = new URLSearchParams({ addonSlug, returnTo });
  return `/api/billing/addon-checkout?${q.toString()}`;
}

export function billingLoginPath(resumePath: string): string {
  const q = new URLSearchParams({ callbackUrl: resumePath, reason: "purchase" });
  return `/auth/login?${q.toString()}`;
}

export type PurchaseIntent = "addon" | "credits" | "plan";

export function purchaseIntentFromCallback(callbackPath: string | null | undefined): PurchaseIntent | null {
  if (!callbackPath) return null;
  try {
    const url = new URL(callbackPath, "http://local.invalid");
    if (url.searchParams.get("buyAddon")) return "addon";
    if (url.searchParams.get("buyPack")) return "credits";
    if (url.searchParams.get("buyPlan")) return "plan";
  } catch {
    return null;
  }
  return null;
}

export function purchaseLoginMessage(intent: PurchaseIntent | null): string | null {
  if (intent === "addon") {
    return "Sign in to add this feature to your plan. If you don’t have an account yet, create one first.";
  }
  if (intent === "credits") {
    return "Sign in to buy AI credits. If you don’t have an account yet, create one first.";
  }
  if (intent === "plan") {
    return "Sign in to continue checkout. If you don’t have an account yet, create one first.";
  }
  return null;
}
