import { NextRequest, NextResponse } from "next/server";
import { getToken } from "@/lib/bff-token";
import { getServiceBaseUrl } from "@/lib/bff-proxy";
import jwt from "jsonwebtoken";
import Stripe from "stripe";

const CREDITS_PER_PACK = 10;
const UNIT_AMOUNT_CENTS = 500; // $5.00

interface JwtPayload {
  sub: string;
  agencyId: string | null;
}

export async function POST(req: NextRequest) {
  const token = await getToken();
  if (!token) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    return NextResponse.json({ error: "Server configuration error" }, { status: 500 });
  }
  let agencyId: string | null;
  try {
    const payload = jwt.verify(token, secret) as JwtPayload;
    agencyId = payload.agencyId ?? null;
  } catch {
    return NextResponse.json({ error: "Invalid session" }, { status: 401 });
  }
  if (!agencyId) {
    return NextResponse.json(
      { error: "Agency account required to purchase credits" },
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

  const stripe = new Stripe(stripeSecret);
  const baseUrl = process.env.NEXTAUTH_URL?.trim() || "http://localhost:3000";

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
              name: "Sabuji credits pack",
              description: `${CREDITS_PER_PACK} credits for AI strategy, content generation, and more.`,
            },
            unit_amount: UNIT_AMOUNT_CENTS,
          },
        },
      ],
      metadata: {
        agencyId,
        credits: String(CREDITS_PER_PACK),
      },
      success_url: `${baseUrl.replace(/\/$/, "")}/dashboard/usage?topup=success`,
      cancel_url: `${baseUrl.replace(/\/$/, "")}/dashboard/usage?topup=cancelled`,
    });

    if (!session.url) {
      return NextResponse.json({ error: "Failed to create checkout session" }, { status: 500 });
    }
    return NextResponse.json({ url: session.url });
  } catch (e: unknown) {
    const err = e as { message?: string };
    console.error("Stripe checkout error:", err?.message ?? e);
    return NextResponse.json(
      { error: err?.message ?? "Checkout failed" },
      { status: 502 }
    );
  }
}
