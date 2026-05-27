import { NextRequest, NextResponse } from "next/server";
import { extractToken } from "@/lib/extract-token";
import jwt from "jsonwebtoken";
import Stripe from "stripe";
import { getBaseUrl, getServiceBaseUrl } from "@/lib/env";
import { bffJwtSecret } from "@/lib/bff-service-secrets";
import { checkRateLimitAsync, getClientIp } from "@/lib/rateLimit";
import { resolveStripeSettings } from "@/lib/resolve-stripe-settings";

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
    return NextResponse.json({ error: "Partner account required" }, { status: 403 });
  }

  const { secretKey: stripeSecret } = await resolveStripeSettings();
  if (!stripeSecret) {
    return NextResponse.json(
      { error: "Billing is not configured. Contact your administrator." },
      { status: 503 }
    );
  }

  // Fetch the Stripe customer ID from the platform service
  const platformUrl = getServiceBaseUrl("platform").replace(/\/$/, "");
  const internalToken = process.env.INTERNAL_SERVICE_TOKEN?.trim();
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (internalToken) headers["x-internal-token"] = internalToken;

  let stripeCustomerId: string | null = null;
  try {
    const agencyRes = await fetch(`${platformUrl}/internal/agency/${agencyId}`, { headers });
    if (agencyRes.ok) {
      const agencyData = await agencyRes.json();
      stripeCustomerId = agencyData.stripeCustomerId ?? null;
    }
  } catch (e) {
    console.error("[billing/portal] Failed to fetch agency:", e);
  }

  if (!stripeCustomerId) {
    return NextResponse.json(
      { error: "No billing account found. Subscribe to a plan first." },
      { status: 400 }
    );
  }

  const stripe = new Stripe(stripeSecret);
  const baseUrl = getBaseUrl().replace(/\/$/, "");

  try {
    const portalSession = await stripe.billingPortal.sessions.create({
      customer: stripeCustomerId,
      return_url: `${baseUrl}/dashboard/usage`,
    });

    return NextResponse.json({ url: portalSession.url });
  } catch (e: unknown) {
    const err = e as { message?: string };
    console.error("Stripe billing portal error:", err?.message ?? e);
    return NextResponse.json({ error: "Failed to open billing portal. Please try again." }, { status: 502 });
  }
}
