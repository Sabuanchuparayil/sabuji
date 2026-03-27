import { NextRequest, NextResponse } from "next/server";
import { extractToken } from "@/lib/extract-token";
import jwt from "jsonwebtoken";
import Stripe from "stripe";
import { getBaseUrl, getServiceBaseUrl } from "@/lib/env";
import { bffInternalServiceToken, bffJwtSecret } from "@/lib/bff-service-secrets";

const DEFAULT_CREDITS_PER_PACK = 10;
const DEFAULT_UNIT_AMOUNT_CENTS = 500;

/** Parse a positive integer from platform settings; invalid or zero falls back to default. */
function parsePackInt(raw: unknown, fallback: number): number {
  if (raw == null || raw === "") return fallback;
  const n = Number(raw);
  if (!Number.isFinite(n) || n <= 0) return fallback;
  return Math.floor(n);
}

async function resolveCreditsConfig(): Promise<{ credits: number; priceCents: number; platformName: string }> {
  let platformUrl: string;
  const neutralName =
    process.env.NEUTRAL_PLATFORM_NAME?.trim() ||
    process.env.DEFAULT_PLATFORM_NAME?.trim() ||
    "Your workspace";
  try { platformUrl = getServiceBaseUrl("platform"); } catch { return { credits: DEFAULT_CREDITS_PER_PACK, priceCents: DEFAULT_UNIT_AMOUNT_CENTS, platformName: neutralName }; }
  try {
    const token = bffInternalServiceToken();
    const headers: Record<string, string> = {};
    if (token) headers["x-internal-token"] = token;
    const res = await fetch(
      `${platformUrl.replace(/\/$/, "")}/internal/settings/CREDITS_PER_PACK,CREDIT_PACK_PRICE_CENTS,PLATFORM_NAME`,
      { headers, signal: AbortSignal.timeout(3000) }
    );
    if (res.ok) {
      const data = await res.json();
      return {
        credits: parsePackInt(data.CREDITS_PER_PACK, DEFAULT_CREDITS_PER_PACK),
        priceCents: parsePackInt(data.CREDIT_PACK_PRICE_CENTS, DEFAULT_UNIT_AMOUNT_CENTS),
        platformName: typeof data.PLATFORM_NAME === "string" && data.PLATFORM_NAME.trim() ? data.PLATFORM_NAME.trim() : neutralName,
      };
    }
  } catch { /* fall through */ }
  return { credits: DEFAULT_CREDITS_PER_PACK, priceCents: DEFAULT_UNIT_AMOUNT_CENTS, platformName: neutralName };
}

interface JwtPayload {
  sub: string;
  agencyId: string | null;
}

export async function POST(req: NextRequest) {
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

  const stripeSecret = process.env.STRIPE_SECRET_KEY?.trim();
  if (!stripeSecret) {
    return NextResponse.json(
      { error: "Billing is not configured. Contact your administrator." },
      { status: 503 }
    );
  }

  const stripe = new Stripe(stripeSecret);
  const baseUrl = getBaseUrl();
  const { credits, priceCents, platformName } = await resolveCreditsConfig();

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
              name: `${platformName} credits pack`,
              description: `${credits} credits for AI strategy, content generation, and more.`,
            },
            unit_amount: priceCents,
          },
        },
      ],
      metadata: {
        agencyId,
        credits: String(credits),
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
