import { messageFromApi } from "@/lib/errors";

type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

export type CreditTopUpFailure = { status: number; message: string };

/** Starts Stripe checkout for a credit pack and leaves the current page. Returns a failure when it cannot. */
export async function startCreditTopUp(
  apiFetch: FetchLike,
  packId: string,
  returnPath: string,
): Promise<CreditTopUpFailure | null> {
  try {
    const res = await apiFetch("/api/billing/checkout-session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ packId, returnPath }),
    });
    const json = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
    if (res.ok && json.url) {
      window.location.href = json.url;
      return null;
    }
    return { status: res.status, message: messageFromApi(res.status, json.error) };
  } catch {
    return { status: 0, message: "Could not start checkout. Check your connection and try again." };
  }
}

export function loginRedirectFor(returnPath: string): string {
  return `/auth/login?callbackUrl=${encodeURIComponent(returnPath)}`;
}
