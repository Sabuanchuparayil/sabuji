import { NextRequest, NextResponse } from "next/server";
import { extractToken } from "@/lib/extract-token";
import jwt from "jsonwebtoken";
import Stripe from "stripe";
import { getBaseUrl, getServiceBaseUrl } from "@/lib/env";
import { bffJwtSecret } from "@/lib/bff-service-secrets";

interface JwtPayload {
  sub: string;
  agencyId: string | null;
}

export async function POST(req: NextRequest) {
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

  const stripeSecret = process.env.STRIPE_SECRET_KEY?.trim();
  if (!stripeSecret) {
    return NextResponse.json(
      { error: "Billing is not configured. Contact your administrator." },
      { status: 503 }
    );
  }

  const body = await req.json().catch(() => ({}));
  const { plan, interval = "monthly" } = body as { plan?: string; interval?: "monthly" | "annual" };
  if (!plan || typeof plan !== "string") {
    return NextResponse.json({ error: "plan required" }, { status: 400 });
  }

  const platformUrl = getServiceBaseUrl("platform").replace(/\/$/, "");
  const plansRes = await fetch(`${platformUrl}/plans`);
  if (!plansRes.ok) {
    return NextResponse.json({ error: "Failed to fetch plans" }, { status: 502 });
  }
  const plans = (await plansRes.json()) as Array<{
    plan: string;
    stripePriceIdMonthly: string | null;
    stripePriceIdAnnual: string | null;
  }>;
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

  try {
    const session = await stripe.checkout.sessions.create({
      mode: "subscription",
      payment_method_types: ["card"],
      line_items: [{ price: priceId, quantity: 1 }],
      metadata: { agencyId, plan, interval },
      success_url: `${baseUrl}/dashboard/usage?subscription=success`,
      cancel_url: `${baseUrl}/pricing?cancelled=1`,
      subscription_data: { metadata: { agencyId, plan } },
    });
    if (!session.url) return NextResponse.json({ error: "Failed to create checkout session" }, { status: 500 });
    return NextResponse.json({ url: session.url });
  } catch (e: unknown) {
    const err = e as { message?: string };
    console.error("Stripe subscription checkout error:", err?.message ?? e);
    return NextResponse.json({ error: err?.message ?? "Checkout failed" }, { status: 502 });
  }
}
