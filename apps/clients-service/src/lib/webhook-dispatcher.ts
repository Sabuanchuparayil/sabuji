import crypto from "crypto";
import { prisma } from "./db";
import { validateExternalUrlWithDns } from "./url-validator";

type WebhookEvent =
  | "content.published"
  | "approval.status_changed"
  | "alert.triggered"
  | "strategy.generated"
  | "content.created"
  | "content.scheduled"
  | "crisis.detected"
  | "pulse.score_dropped";

export async function dispatchWebhook(
  clientIdOrAgencyId: string,
  event: WebhookEvent,
  payload: Record<string, unknown>
): Promise<void> {
  const client = await prisma.client.findUnique({
    where: { id: clientIdOrAgencyId },
    select: { agencyId: true },
  });
  const agencyId = client?.agencyId ?? clientIdOrAgencyId;

  const endpoints = await prisma.webhookEndpoint.findMany({
    where: {
      agencyId,
      isActive: true,
      events: { has: event },
    },
  });

  if (endpoints.length === 0) return;

  const body = JSON.stringify({ event, timestamp: new Date().toISOString(), data: payload });

  for (const ep of endpoints) {
    const urlCheck = await validateExternalUrlWithDns(ep.url);
    if (!urlCheck.valid) continue;

    try {
      const signature = crypto
        .createHmac("sha256", ep.secret)
        .update(body)
        .digest("hex");

      const res = await fetch(ep.url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Sabuji-Signature": signature,
          "X-Sabuji-Event": event,
        },
        body,
        signal: AbortSignal.timeout(10_000),
      });

      if (!res.ok) {
        const updated = await prisma.webhookEndpoint.update({
          where: { id: ep.id },
          data: { failCount: { increment: 1 }, lastSentAt: new Date() },
        });
        if (updated.failCount >= 10) {
          await prisma.webhookEndpoint.update({
            where: { id: ep.id },
            data: { isActive: false },
          });
        }
      } else {
        await prisma.webhookEndpoint.update({
          where: { id: ep.id },
          data: { failCount: 0, lastSentAt: new Date() },
        });
      }
    } catch {
      const updated = await prisma.webhookEndpoint.update({
        where: { id: ep.id },
        data: { failCount: { increment: 1 }, lastSentAt: new Date() },
      }).catch(() => null);
      if (updated && updated.failCount >= 10) {
        await prisma.webhookEndpoint.update({
          where: { id: ep.id },
          data: { isActive: false },
        }).catch(() => {});
      }
    }
  }
}
