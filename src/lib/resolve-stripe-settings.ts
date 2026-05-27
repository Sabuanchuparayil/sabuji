import { getServiceBaseUrl } from "@/lib/env";
import { bffInternalServiceToken } from "@/lib/bff-service-secrets";

type StripeSettings = {
  secretKey: string | null;
  webhookSecret: string | null;
};

/** Resolve Stripe keys with DB-first precedence (admin panel is source of truth). */
export async function resolveStripeSettings(): Promise<StripeSettings> {
  const envSecret = process.env.STRIPE_SECRET_KEY?.trim() || null;
  const envWebhook = process.env.STRIPE_WEBHOOK_SECRET?.trim() || null;

  const token = bffInternalServiceToken();
  if (!token) {
    return { secretKey: envSecret, webhookSecret: envWebhook };
  }

  try {
    const base = getServiceBaseUrl("platform").replace(/\/$/, "");
    const res = await fetch(`${base}/internal/settings/STRIPE_SECRET_KEY,STRIPE_WEBHOOK_SECRET`, {
      headers: { "x-internal-token": token },
      cache: "no-store",
    });
    if (!res.ok) {
      return { secretKey: envSecret, webhookSecret: envWebhook };
    }
    const data = (await res.json()) as Record<string, string | null>;
    return {
      secretKey: data.STRIPE_SECRET_KEY?.trim() || envSecret,
      webhookSecret: data.STRIPE_WEBHOOK_SECRET?.trim() || envWebhook,
    };
  } catch {
    return { secretKey: envSecret, webhookSecret: envWebhook };
  }
}
