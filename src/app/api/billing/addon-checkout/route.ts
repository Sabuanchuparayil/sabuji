import { NextRequest, NextResponse } from "next/server";
import { extractToken } from "@/lib/extract-token";
import jwt from "jsonwebtoken";
import Stripe from "stripe";
import { getBaseUrl } from "@/lib/env";
import { bffJwtSecret } from "@/lib/bff-service-secrets";
import { FEATURE_ADDONS } from "@/lib/plans-public-fallback";
import { checkRateLimitAsync, getClientIp } from "@/lib/rateLimit";
import { resolveStripeSettings } from "@/lib/resolve-stripe-settings";
import {
  checkoutErrorRedirect,
  navigationalCheckout,
} from "@/lib/billing-nav-checkout";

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
  if (!token) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const secret = bffJwtSecret();
  if (!secret) {
    return NextResponse.json({ error: "Server configuration error" }, { status: 500 });
  }
  let agencyId: string | null;
  try {
    const payload = jwt.verify(token, secret, { algorithms: ["HS256"] }) as JwtPayload;
    agencyId = payload.agencyId ?? null;
  } catch {
    return NextResponse.json({ error: "Invalid session" }, { status: 401 });
  }
  if (!agencyId) {
    return NextResponse.json({ error: "Partner account required" }, { status: 403 });
  }

  const { secretKey: stripeSecret } = await resolveStripeSettings();
  if (!stripeSecret) {
    return NextResponse.json({ error: "Billing is not configured. Contact your administrator." }, { status: 503 });
  }

  let body: { addonSlug?: string } = {};
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "addonSlug required" }, { status: 400 });
  }

  const addon = FEATURE_ADDONS.find((a) => a.slug === body.addonSlug);
  if (!addon) {
    return NextResponse.json({ error: "Invalid add-on" }, { status: 400 });
  }

  const stripe = new Stripe(stripeSecret);
  const baseUrl = getBaseUrl();
  const platformName = process.env.NEUTRAL_PLATFORM_NAME?.trim() || process.env.DEFAULT_PLATFORM_NAME?.trim() || "Sabuji";

  try {
    const session = await stripe.checkout.sessions.create({
      mode: "subscription",
      payment_method_types: ["card"],
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency: "usd",
            product_data: {
              name: `${platformName} — ${addon.displayName} Add-on`,
              description: addon.description,
              metadata: { product_line: "agency", catalog_section: "addon" },
            },
            unit_amount: addon.priceMonthlyCents,
            recurring: { interval: "month" },
          },
        },
      ],
      subscription_data: {
        metadata: {
          agencyId,
          addonSlug: addon.slug,
          type: "addon",
          product_line: "agency",
        },
      },
      metadata: {
        agencyId,
        addonSlug: addon.slug,
        type: "addon",
      },
      success_url: `${baseUrl.replace(/\/$/, "")}/dashboard/usage?addon=success&slug=${addon.slug}`,
      cancel_url: `${baseUrl.replace(/\/$/, "")}/dashboard/usage?addon=cancelled`,
    });

    if (!session.url) {
      return NextResponse.json({ error: "Failed to create checkout session" }, { status: 500 });
    }
    return NextResponse.json({ url: session.url });
  } catch (e: unknown) {
    const err = e as { message?: string };
    console.error("Stripe addon checkout error:", err?.message ?? e);
    return NextResponse.json({ error: "Checkout failed. Please try again." }, { status: 502 });
  }
}

export async function GET(req: NextRequest) {
  const addonSlug = req.nextUrl.searchParams.get("addonSlug") ?? "";
  if (!FEATURE_ADDONS.some((a) => a.slug === addonSlug)) {
    return checkoutErrorRedirect(req, "invalid_request");
  }
  return navigationalCheckout(req, {
    resumeParams: { buyAddon: addonSlug },
    postBody: { addonSlug },
    postHandler: POST,
  });
}
