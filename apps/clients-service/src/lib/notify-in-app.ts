import { internalFetch } from "./internal-fetch";
import { getServiceUrl } from "./env";

export async function createNotifications(params: {
  userIds: string[];
  type: string;
  title: string;
  body?: string;
  link?: string;
  metadata?: Record<string, unknown>;
  agencyId?: string;
}): Promise<void> {
  if (params.userIds.length === 0) return;
  const platformUrl = getServiceUrl("PLATFORM_SERVICE_URL", "http://localhost:4002");
  try {
    const res = await internalFetch(`${platformUrl}/internal/notifications`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(params),
    });
    if (!res.ok) console.warn("[notify-in-app] Failed to create notifications:", await res.text());
  } catch (e) {
    console.warn("[notify-in-app] Error:", e);
  }
}
