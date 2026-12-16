import { NextRequest, NextResponse } from "next/server";
import { extractToken } from "@/lib/extract-token";
import jwt from "jsonwebtoken";
import Stripe from "stripe";
import { getBaseUrl } from "@/lib/env";
import { bffJwtSecret } from "@/lib/bff-service-secrets";
import { CREDIT_PACKS, type CreditPack } from "@/lib/plans-public-fallback";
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

/** Only in-app dashboard paths can be Stripe return URLs. */
function safeDashboardReturn(raw: unknown): string {
  if (typeof raw !== "string" || raw.length > 500 || raw.includes("\\") || raw.includes("://")) {
    return "/dashboard/usage";
  }
  const path = raw.split("#")[0] ?? "";
  if (path !== "/dashboard" && !path.startsWith("/dashboard/") && !path.startsWith("/dashboard?")) {
    return "/dashboard/usage";
  }
  return path;
}

function withQuery(path: string, key: string, value: string): string {
  const url = new URL(path, "http://local");
  url.searchParams.set(key, value);
  return `${url.pathname}${url.search}`;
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
    return NextResponse.json(
      { error: "Partner account required to purchase credits" },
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

  let body: { packId?: string; returnPath?: string } = {};
  try {
    body = await req.json();
  } catch {
    /* no body — fall back to default pack */
  }

  let pack: CreditPack;
  if (body.packId) {
    const found = CREDIT_PACKS.find((p) => p.id === body.packId);
    if (!found) {
      return NextResponse.json({ error: "Invalid credit pack" }, { status: 400 });
    }
    pack = found;
  } else {
    pack = CREDIT_PACKS[0];
  }

  const stripe = new Stripe(stripeSecret);
  const baseUrl = getBaseUrl().replace(/\/$/, "");
  const returnPath = safeDashboardReturn(body.returnPath);
  const platformName = process.env.NEUTRAL_PLATFORM_NAME?.trim() || process.env.DEFAULT_PLATFORM_NAME?.trim() || "Sabuji";

  try {
    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      payment_method_types: ["card"],
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency: "usd",
            product_data: {
              name: `${platformName} — ${pack.name}`,
              description: `${pack.credits} AI credits (${pack.perCreditCost}/credit)`,
              metadata: { product_line: "agency", catalog_section: "pay_as_you_go" },
            },
            unit_amount: pack.priceCents,
          },
        },
      ],
      metadata: {
        agencyId,
        credits: String(pack.credits),
        packId: pack.id,
      },
      success_url: `${baseUrl}${withQuery(returnPath, "topup", "success")}`,
      cancel_url: `${baseUrl}${withQuery(returnPath, "topup", "cancelled")}`,
    });

    if (!session.url) {
      return NextResponse.json({ error: "Failed to create checkout session" }, { status: 500 });
    }
    return NextResponse.json({ url: session.url });
  } catch (e: unknown) {
    const err = e as { message?: string };
    console.error("Stripe checkout error:", err?.message ?? e);
    return NextResponse.json(
      { error: "Checkout failed. Please try again." },
      { status: 502 }
    );
  }
}

/** Browser navigation from marketing "Buy now" — cookies are sent; guests go to login. */
export async function GET(req: NextRequest) {
  const packId = req.nextUrl.searchParams.get("packId") ?? "";
  if (!CREDIT_PACKS.some((p) => p.id === packId)) {
    return checkoutErrorRedirect(req, "invalid_pack");
  }
  return navigationalCheckout(req, {
    resumeParams: { buyPack: packId },
    postBody: { packId },
    postHandler: POST,
  });
}
