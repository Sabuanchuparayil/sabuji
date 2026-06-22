import { NextRequest, NextResponse } from "next/server";
import Stripe from "stripe";
import { getServiceBaseUrl } from "@/lib/env";
import { PLAN_MONTHLY_CREDITS } from "@/lib/plans-public-fallback";
import { resolveStripeSettings } from "@/lib/resolve-stripe-settings";
import {
  checkStripeWebhookIdempotency,
  markStripeWebhookProcessed,
  type IdempotencyStatus,
} from "@/lib/billing-webhook-idempotency";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  const { secretKey: stripeKey, webhookSecret } = await resolveStripeSettings();
  if (!webhookSecret) {
    console.error("STRIPE_WEBHOOK_SECRET not set");
    return NextResponse.json({ error: "Webhook not configured" }, { status: 503 });
  }

  const rawBody = await req.text();
  const signature = req.headers.get("stripe-signature");
  if (!signature) {
    return NextResponse.json({ error: "Missing stripe-signature" }, { status: 400 });
  }

  if (!stripeKey) {
    console.error("STRIPE_SECRET_KEY not set");
    return NextResponse.json({ error: "Billing not configured" }, { status: 503 });
  }

  let event: Stripe.Event;
  try {
    const stripe = new Stripe(stripeKey);
    event = stripe.webhooks.constructEvent(rawBody, signature, webhookSecret);
  } catch (e: unknown) {
    const err = e as { message?: string };
    console.error("Stripe webhook signature verification failed:", err?.message ?? e);
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  const platformUrl = getServiceBaseUrl("platform").replace(/\/$/, "");
  const internalToken = process.env.INTERNAL_SERVICE_TOKEN?.trim();
  const idempotencyStatus: IdempotencyStatus = await checkStripeWebhookIdempotency(event.id, {
    platformUrl,
    internalToken,
  });
  if (idempotencyStatus === "error") {
    console.error("[stripe-webhook] Idempotency check failed for event", event.id);
    return NextResponse.json({ error: "Idempotency check failed" }, { status: 500 });
  }
  if (idempotencyStatus === "duplicate") {
    return NextResponse.json({ received: true, duplicate: true });
  }

  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (internalToken) headers["x-internal-token"] = internalToken;

  const callPlatform = async (path: string, body: object) => {
    const res = await fetch(`${platformUrl}${path}`, {
      method: "POST",
      headers,
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      const text = await res.text();
      console.error("Platform call failed:", path, res.status, text);
      throw new Error(`Platform ${path} failed: ${res.status}`);
    }
  };

  const callPlatformJson = async (path: string, body: object): Promise<Record<string, unknown>> => {
    const res = await fetch(`${platformUrl}${path}`, {
      method: "POST",
      headers,
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      const text = await res.text();
      console.error("Platform call failed:", path, res.status, text);
      throw new Error(`Platform ${path} failed: ${res.status}`);
    }
    return (await res.json()) as Record<string, unknown>;
  };

  const finishEvent = async (): Promise<NextResponse> => {
    const marked = await markStripeWebhookProcessed(event.id, event.type, {
      platformUrl,
      internalToken,
    });
    if (!marked) {
      console.error("[stripe-webhook] Failed to mark event processed:", event.id);
      return NextResponse.json({ error: "Failed to record idempotency" }, { status: 500 });
    }
    return NextResponse.json({ received: true });
  };

  if (event.type === "checkout.session.completed") {
    const session = event.data.object as Stripe.Checkout.Session;
    const agencyId = session.metadata?.agencyId;
    if (!agencyId) {
      console.error("Webhook metadata missing agencyId:", session.metadata);
      return NextResponse.json({ error: "Invalid metadata" }, { status: 400 });
    }
    try {
      const isAddon = session.metadata?.type === "addon";

      if (isAddon && session.metadata?.addonSlug) {
        await callPlatform("/internal/addon/activate", {
          agencyId,
          addonSlug: session.metadata.addonSlug,
        });
      } else if (session.mode === "subscription" && session.subscription) {
        const stripe = new Stripe(stripeKey);
        const sub = await stripe.subscriptions.retrieve(session.subscription as string);
        const plan = session.metadata?.plan ?? "launch";
        let customerId: string | null = null;
        if (typeof session.customer === "string") {
          customerId = session.customer;
        } else if (session.customer && typeof session.customer === "object" && "id" in session.customer) {
          customerId = session.customer.id;
        }
        await callPlatform("/internal/subscription/sync", {
          agencyId,
          stripeCustomerId: customerId,
          stripeSubscriptionId: sub.id,
          plan,
        });

        if (session.metadata?.couponCode) {
          await fetch(`${platformUrl}/coupons/redeem`, {
            method: "POST",
            headers,
            body: JSON.stringify({
              code: session.metadata.couponCode,
              agencyId,
              appliedTo: `subscription:${plan}`,
            }),
          }).catch((e) => console.warn("Coupon redemption tracking failed:", e));

          const couponUpper = session.metadata.couponCode.trim().toUpperCase();
          if (couponUpper === "LAUNCH19" || couponUpper === "REFERRAL19") {
            await callPlatform("/internal/lifecycle/launch-start", { agencyId }).catch((e) =>
              console.warn("Launch start tracking failed:", e),
            );
          }
        }

        if (session.metadata?.bundleSeo === "true") {
          await callPlatform("/internal/addon/activate", {
            agencyId,
            addonSlug: "seo_tools",
          }).catch((e) => console.warn("Bundle SEO activation failed:", e));
        }

        await callPlatform("/internal/subscriber/welcome", { agencyId }).catch((e) =>
          console.warn("Welcome subscriber email failed:", e),
        );

        try {
          let referrerAgencyId: string | null = null;

          const agencyRes = await fetch(`${platformUrl}/internal/agency/${encodeURIComponent(agencyId)}`, { headers });
          if (agencyRes.ok) {
            const agencyData = (await agencyRes.json()) as { referredBy?: string | null };
            const fromReferredBy = agencyData.referredBy?.trim();
            if (fromReferredBy && fromReferredBy !== agencyId) {
              referrerAgencyId = fromReferredBy;
            }
          }

          // Fallback only when agency.referredBy is unset — never reward twice for one subscription.
          if (!referrerAgencyId && session.metadata?.ref) {
            const refAgency = await fetch(
              `${platformUrl}/internal/agency-by-slug/${encodeURIComponent(session.metadata.ref)}`,
              { headers },
            );
            if (refAgency.ok) {
              const referrer = (await refAgency.json()) as { id?: string };
              if (referrer?.id && referrer.id !== agencyId) {
                referrerAgencyId = referrer.id;
              }
            }
          }

          if (referrerAgencyId) {
            const reward = await callPlatformJson("/internal/referral/reward", {
              referrerAgencyId,
              referredAgencyId: agencyId,
              plan,
            });
            const creditCents = typeof reward.stripeCreditCents === "number" ? reward.stripeCreditCents : 0;
            const stripeCustomerId =
              typeof reward.stripeCustomerId === "string" ? reward.stripeCustomerId : null;
            if (creditCents > 0 && stripeCustomerId) {
              await stripe.customers.createBalanceTransaction(stripeCustomerId, {
                amount: -creditCents,
                currency: "usd",
                description: "Referral reward — free month credit",
              });
            }
          }
        } catch (e) {
          console.warn("Referral reward on subscription failed:", e);
        }
      } else {
        const creditsStr = session.metadata?.credits;
        const credits = creditsStr ? parseInt(creditsStr, 10) : 25;
        if (!Number.isInteger(credits) || credits <= 0) {
          console.error("Webhook metadata missing credits:", session.metadata);
          return NextResponse.json({ error: "Invalid metadata" }, { status: 400 });
        }
        await callPlatform("/internal/credits/add", { agencyId, amount: credits });
      }
    } catch (e) {
      console.error("checkout.session.completed processing failed:", e instanceof Error ? e.message : e);
      return NextResponse.json({ error: "Processing failed" }, { status: 502 });
    }
    return finishEvent();
  }

  if (event.type === "customer.subscription.updated" || event.type === "customer.subscription.deleted") {
    const sub = event.data.object as Stripe.Subscription;
    const agencyId = sub.metadata?.agencyId;
    if (!agencyId) {
      console.warn("Subscription metadata missing agencyId:", sub.metadata);
      return finishEvent();
    }

    const isAddonSub = sub.metadata?.type === "addon" && sub.metadata?.addonSlug;

    try {
      if (isAddonSub) {
        if (event.type === "customer.subscription.deleted" || sub.status === "canceled" || sub.status === "unpaid") {
          await callPlatform("/internal/addon/deactivate", {
            agencyId,
            addonSlug: sub.metadata!.addonSlug,
          });
        } else if (sub.status === "active") {
          await callPlatform("/internal/addon/activate", {
            agencyId,
            addonSlug: sub.metadata!.addonSlug,
          });
        }
      } else if (event.type === "customer.subscription.deleted" || sub.status === "canceled" || sub.status === "unpaid") {
        await callPlatform("/internal/subscription/sync", {
          agencyId,
          stripeSubscriptionId: null,
          plan: "launch",
        });
      } else if (sub.status === "active") {
        const plan = sub.metadata?.plan ?? "launch";
        await callPlatform("/internal/subscription/sync", {
          agencyId,
          stripeSubscriptionId: sub.id,
          plan,
        });
        const allowance = PLAN_MONTHLY_CREDITS[plan];
        if (allowance != null) {
          await callPlatform("/internal/credits/monthly-reset-single", { agencyId, credits: allowance });
        }
      }
    } catch (e) {
      console.error("Subscription sync failed:", e instanceof Error ? e.message : e);
      return NextResponse.json({ error: "Subscription sync failed" }, { status: 502 });
    }
    return finishEvent();
  }

  return finishEvent();
}
