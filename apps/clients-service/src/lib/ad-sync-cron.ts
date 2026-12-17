import { internalFetch } from "./internal-fetch";
import { getServiceUrl } from "./env";

/** Asks social-service to enqueue metrics sync for live campaigns. Schedule about every 6 hours. */
export async function runAdSyncCron(): Promise<{ queued: number }> {
  const socialUrl = getServiceUrl("SOCIAL_SERVICE_URL", "http://localhost:4004").replace(/\/$/, "");
  const response = await internalFetch(`${socialUrl}/internal/cron/enqueue-ad-sync`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: "{}",
    signal: AbortSignal.timeout(30_000),
  });
  if (!response.ok) {
    const text = await response.text().catch(() => "");
    throw new Error(`ad-sync enqueue failed (${response.status}) ${text.slice(0, 200)}`);
  }
  const data = (await response.json()) as { queued?: number };
  return { queued: typeof data.queued === "number" ? data.queued : 0 };
}
