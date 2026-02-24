import { NextRequest, NextResponse } from "next/server";
import Stripe from "stripe";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET?.trim();
  if (!webhookSecret) {
    console.error("STRIPE_WEBHOOK_SECRET not set");
    return NextResponse.json({ error: "Webhook not configured" }, { status: 503 });
  }

  const rawBody = await req.text();
  const signature = req.headers.get("stripe-signature");
  if (!signature) {
    return NextResponse.json({ error: "Missing stripe-signature" }, { status: 400 });
  }

  let event: Stripe.Event;
  try {
    const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!.trim());
    event = stripe.webhooks.constructEvent(rawBody, signature, webhookSecret);
  } catch (e: unknown) {
    const err = e as { message?: string };
    console.error("Stripe webhook signature verification failed:", err?.message ?? e);
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  if (event.type !== "checkout.session.completed") {
    return NextResponse.json({ received: true });
  }

  const session = event.data.object as Stripe.Checkout.Session;
  const agencyId = session.metadata?.agencyId;
  const creditsStr = session.metadata?.credits;
  const credits = creditsStr ? parseInt(creditsStr, 10) : 10;
  if (!agencyId || !Number.isInteger(credits) || credits <= 0) {
    console.error("Webhook metadata missing agencyId or credits:", session.metadata);
    return NextResponse.json({ error: "Invalid metadata" }, { status: 400 });
  }

  const platformUrl = process.env.PLATFORM_SERVICE_URL?.trim() || "http://localhost:4002";
  const internalToken = process.env.INTERNAL_SERVICE_TOKEN?.trim();
  const addUrl = `${platformUrl.replace(/\/$/, "")}/internal/credits/add`;
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (internalToken) headers["x-internal-token"] = internalToken;

  try {
    const res = await fetch(addUrl, {
      method: "POST",
      headers,
      body: JSON.stringify({ agencyId, amount: credits }),
    });
    if (!res.ok) {
      const text = await res.text();
      console.error("Platform credits/add failed:", res.status, text);
      return NextResponse.json(
        { error: "Failed to add credits" },
        { status: 502 }
      );
    }
  } catch (e) {
    console.error("Platform service unreachable:", e);
    return NextResponse.json(
      { error: "Service unavailable" },
      { status: 502 }
    );
  }

  return NextResponse.json({ received: true });
}
