import { svcLog } from "@sabuji/shared";

interface WebhookPayload {
  event: string;
  clientId: string;
  timestamp: string;
  data: Record<string, unknown>;
}

/**
 * Dispatch a webhook event to configured endpoints for a client.
 * This is best-effort and should not block the main flow.
 */
export async function dispatchWebhook(
  clientId: string,
  event: string,
  data: Record<string, unknown>
): Promise<void> {
  const payload: WebhookPayload = {
    event,
    clientId,
    timestamp: new Date().toISOString(),
    data,
  };

  const webhookUrl = process.env.WEBHOOK_ENDPOINT_URL;
  if (!webhookUrl) {
    svcLog.debug(`[webhooks] No WEBHOOK_ENDPOINT_URL configured, skipping ${event}`);
    return;
  }

  try {
    const res = await fetch(webhookUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Webhook-Event": event,
        "X-Client-Id": clientId,
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(10_000),
    });

    if (!res.ok) {
      svcLog.warn(`[webhooks] ${event} dispatch failed:`, res.status, await res.text().catch(() => ""));
    } else {
      svcLog.debug(`[webhooks] ${event} dispatched for client ${clientId}`);
    }
  } catch (e) {
    svcLog.warn(`[webhooks] ${event} dispatch error:`, e instanceof Error ? e.message : e);
  }
}
