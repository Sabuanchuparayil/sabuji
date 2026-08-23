import { NextRequest, NextResponse } from "next/server";
import { extractToken } from "@/lib/extract-token";
import jwt from "jsonwebtoken";
import Stripe from "stripe";
import { getBaseUrl, getServiceBaseUrl } from "@/lib/env";
import { bffJwtSecret } from "@/lib/bff-service-secrets";
import { checkRateLimitAsync, getClientIp } from "@/lib/rateLimit";
import { resolveStripeSettings } from "@/lib/resolve-stripe-settings";
import { navigationalCheckout } from "@/lib/billing-nav-checkout";

interface JwtPayload {
  sub: string;
  agencyId: string | null;
}

export async function POST(req: NextRequest) {
  const ip = getClientIp(req);
  const { allowed, retryAfter } = await checkRateLimitAsync(ip, "billing");
  if (!allowed) {
    return NextResponse.json(
      { error: "Too many requests. Try again later." },
      { status: 429, headers: retryAfter ? { "Retry-After": String(retryAfter) } : undefined }
    );
  }
  const token = extractToken(req);
  if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const secret = bffJwtSecret();
  if (!secret) return NextResponse.json({ error: "Server configuration error" }, { status: 500 });
  let agencyId: string | null;
  try {
    const payload = jwt.verify(token, secret, { algorithms: ["HS256"] }) as JwtPayload;
    agencyId = payload.agencyId ?? null;
  } catch {
    return NextResponse.json({ error: "Invalid session" }, { status: 401 });
  }
  if (!agencyId) {
    return NextResponse.json(
      { error: "Partner account required to subscribe" },
      { status: 403 }
    );
  }

  const { secretKey: stripeSecret } = await resolveStripeSettings();
  if (!stripeSecret) {
    return NextResponse.json(
      { error: "Billing is not configured. Contact your administrator." },
      { status: 503 }
    );
  }

  const body = await req.json().catch(() => ({}));
  const {
    plan,
    interval = "monthly",
    couponCode,
    bundleSeo,
    ref: refFromBody,
  } = body as {
    plan?: string;
    interval?: "monthly" | "annual";
    couponCode?: string;
    bundleSeo?: boolean;
    ref?: string;
  };
  if (!plan || typeof plan !== "string") {
    return NextResponse.json({ error: "plan required" }, { status: 400 });
  }

  let platformUrl: string;
  try {
    platformUrl = getServiceBaseUrl("platform").replace(/\/$/, "");
  } catch {
    return NextResponse.json({ error: "Service unavailable" }, { status: 503 });
  }
  let plans: Array<{ plan: string; stripePriceIdMonthly: string | null; stripePriceIdAnnual: string | null }>;
  try {
    const plansRes = await fetch(`${platformUrl}/plans`, { signal: AbortSignal.timeout(10_000) });
    if (!plansRes.ok) {
      return NextResponse.json({ error: "Failed to fetch plans" }, { status: 502 });
    }
    const plansRaw = await plansRes.json();
    plans = Array.isArray(plansRaw) ? plansRaw : [];
  } catch {
    return NextResponse.json({ error: "Failed to fetch plans" }, { status: 502 });
  }
  const p = plans.find((x) => x.plan === plan);
  const priceId = interval === "annual" ? p?.stripePriceIdAnnual : p?.stripePriceIdMonthly;
  if (!priceId) {
    return NextResponse.json(
      { error: "Plan not found or subscription not available for this plan/interval" },
      { status: 400 }
    );
  }

  const stripe = new Stripe(stripeSecret);
  const baseUrl = getBaseUrl().replace(/\/$/, "");

  let refSlug = typeof refFromBody === "string" ? refFromBody.trim() : "";
  if (!refSlug) {
    try {
      const internalToken = process.env.INTERNAL_SERVICE_TOKEN?.trim();
      const agencyHeaders: Record<string, string> = {};
      if (internalToken) agencyHeaders["x-internal-token"] = internalToken;
      const agencyRes = await fetch(`${platformUrl}/internal/agency/${encodeURIComponent(agencyId)}`, {
        headers: agencyHeaders,
        signal: AbortSignal.timeout(8000),
      });
      if (agencyRes.ok) {
        const agencyData = (await agencyRes.json()) as { referredBy?: string | null };
        if (agencyData.referredBy) {
          const refAgencyRes = await fetch(
            `${platformUrl}/internal/agency/${encodeURIComponent(agencyData.referredBy)}`,
            { headers: agencyHeaders, signal: AbortSignal.timeout(8000) },
          );
          if (refAgencyRes.ok) {
            const refAgency = (await refAgencyRes.json()) as { slug?: string };
            if (refAgency.slug) refSlug = refAgency.slug;
          }
        }
      }
    } catch {
      /* optional attribution metadata */
    }
  }

  const isLaunchCoupon = (code: string) =>
    code.trim().toUpperCase() === "LAUNCH19" || code.trim().toUpperCase() === "REFERRAL19";

  try {
    const checkoutParams: Stripe.Checkout.SessionCreateParams = {
      mode: "subscription",
      payment_method_types: ["card"],
      line_items: [{ price: priceId, quantity: 1 }],
      metadata: {
        agencyId,
        plan,
        interval,
        ...(couponCode ? { couponCode } : {}),
        ...(refSlug ? { ref: refSlug } : {}),
        ...(bundleSeo ? { bundleSeo: "true" } : {}),
      },
      success_url: `${baseUrl}/dashboard/usage?subscription=success`,
      cancel_url: `${baseUrl}/pricing?cancelled=1`,
      subscription_data: { metadata: { agencyId, plan } },
      allow_promotion_codes: !couponCode,
    };
    if (couponCode) {
      const platformUrl2 = getServiceBaseUrl("platform").replace(/\/$/, "");
      const valRes = await fetch(`${platformUrl2}/coupons/validate/${encodeURIComponent(couponCode.trim().toUpperCase())}`);
      if (valRes.ok) {
        const couponData = await valRes.json();

        const applicableTo = couponData.applicableTo ?? "all";
        if (applicableTo !== "all" && applicableTo !== "subscription") {
          return NextResponse.json({ error: "This coupon cannot be applied to subscriptions" }, { status: 400 });
        }
        if (couponData.applicablePlans) {
          const allowed = couponData.applicablePlans.split(",").map((s: string) => s.trim().toLowerCase());
          if (!allowed.includes(plan.toLowerCase())) {
            return NextResponse.json({ error: `This coupon is not valid for the ${plan} plan` }, { status: 400 });
          }
        }

        const couponCycle = couponData.billingCycle ?? "all";
        if (couponCycle !== "all") {
          const expected = couponCycle === "annual" ? "annual" : "monthly";
          if (interval !== expected) {
            return NextResponse.json(
              { error: `This coupon is only valid for ${expected} subscriptions` },
              { status: 400 }
            );
          }
        }

        if (couponData.valid && couponData.discountType === "percent") {
          const isLaunch = isLaunchCoupon(couponCode);
          const stripeCoupon = await stripe.coupons.create({
            percent_off: couponData.discountValue,
            duration: isLaunch ? "repeating" : "once",
            ...(isLaunch ? { duration_in_months: 3 } : {}),
            name: `Coupon ${couponCode}`,
          });
          checkoutParams.discounts = [{ coupon: stripeCoupon.id }];
          checkoutParams.allow_promotion_codes = false;
        } else if (couponData.valid && couponData.discountType === "fixed_amount") {
          const isLaunch = isLaunchCoupon(couponCode);
          const stripeCoupon = await stripe.coupons.create({
            amount_off: Math.round(couponData.discountValue),
            currency: "usd",
            duration: isLaunch ? "repeating" : "once",
            ...(isLaunch ? { duration_in_months: 3 } : {}),
            name: `Coupon ${couponCode}`,
          });
          checkoutParams.discounts = [{ coupon: stripeCoupon.id }];
          checkoutParams.allow_promotion_codes = false;
        } else if (couponData.valid && couponData.discountType === "credits") {
          checkoutParams.allow_promotion_codes = true;
        } else if (!couponData.valid) {
          return NextResponse.json({ error: "Invalid or expired coupon" }, { status: 400 });
        }
      }
    }

    if (bundleSeo && couponCode && isLaunchCoupon(couponCode)) {
      const platformName =
        process.env.NEUTRAL_PLATFORM_NAME?.trim() || process.env.DEFAULT_PLATFORM_NAME?.trim() || "Sabuji";
      checkoutParams.line_items = [
        ...(checkoutParams.line_items ?? []),
        {
          quantity: 1,
          price_data: {
            currency: "usd",
            product_data: {
              name: `${platformName} — SEO Tools (Launch bundle)`,
              description: "SEO Tools add-on at Launch bundle price ($5/mo instead of $9)",
            },
            unit_amount: 500,
            recurring: { interval: "month" },
          },
        },
      ];
    }

    const session = await stripe.checkout.sessions.create(checkoutParams);
    if (!session.url) return NextResponse.json({ error: "Failed to create checkout session" }, { status: 500 });
    return NextResponse.json({ url: session.url });
  } catch (e: unknown) {
    const err = e as { message?: string };
    console.error("Stripe subscription checkout error:", err?.message ?? e);
    return NextResponse.json({ error: "Checkout failed. Please try again." }, { status: 502 });
  }
}

export async function GET(req: NextRequest) {
  const plan = (req.nextUrl.searchParams.get("plan") ?? "").trim();
  const interval = req.nextUrl.searchParams.get("interval") === "annual" ? "annual" : "monthly";
  return navigationalCheckout(req, {
    resumeParams: { buyPlan: plan, interval },
    postBody: { plan, interval },
    postHandler: POST,
  });
}