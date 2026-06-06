export type IdempotencyStatus = "duplicate" | "new" | "error";

export function parseIdempotencyCheckResponse(status: number, data: { duplicate?: boolean } | null): IdempotencyStatus {
  if (status !== 200) return "error";
  return data?.duplicate === true ? "duplicate" : "new";
}

export async function checkStripeWebhookIdempotency(
  eventId: string,
  deps: {
    platformUrl: string;
    internalToken?: string;
    fetchFn?: typeof fetch;
  }
): Promise<IdempotencyStatus> {
  const fetchFn = deps.fetchFn ?? fetch;
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (deps.internalToken) headers["x-internal-token"] = deps.internalToken;
  try {
    const res = await fetchFn(`${deps.platformUrl.replace(/\/$/, "")}/internal/webhook-event/check`, {
      method: "POST",
      headers,
      body: JSON.stringify({ eventId }),
    });
    const data = res.ok ? ((await res.json()) as { duplicate?: boolean }) : null;
    return parseIdempotencyCheckResponse(res.status, data);
  } catch {
    return "error";
  }
}

export async function markStripeWebhookProcessed(
  eventId: string,
  eventType: string,
  deps: {
    platformUrl: string;
    internalToken?: string;
    fetchFn?: typeof fetch;
  }
): Promise<boolean> {
  const fetchFn = deps.fetchFn ?? fetch;
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (deps.internalToken) headers["x-internal-token"] = deps.internalToken;
  try {
    const res = await fetchFn(`${deps.platformUrl.replace(/\/$/, "")}/internal/webhook-event/mark`, {
      method: "POST",
      headers,
      body: JSON.stringify({ eventId, eventType }),
    });
    return res.ok;
  } catch {
    return false;
  }
}
