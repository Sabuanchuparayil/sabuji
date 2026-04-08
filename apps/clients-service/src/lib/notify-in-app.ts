import { internalFetch } from "./internal-fetch";
import { getServiceUrl } from "./env";

export async function notifyPlatformAdmins(params: {
  type: string;
  title: string;
  body?: string;
  link?: string;
  metadata?: Record<string, unknown>;
}): Promise<void> {
  const authUrl = getServiceUrl("AUTH_SERVICE_URL", "http://localhost:4001").replace(/\/$/, "");
  try {
    const res = await internalFetch(`${authUrl}/internal/platform-admin-ids`);
    if (!res.ok) {
      console.warn("[notify-in-app] platform-admin-ids failed:", await res.text());
      return;
    }
    const data = (await res.json()) as { userIds?: string[] };
    const userIds = Array.isArray(data.userIds) ? data.userIds : [];
    if (userIds.length === 0) return;
    await createNotifications({ ...params, userIds });
  } catch (e) {
    console.warn("[notify-in-app] notifyPlatformAdmins:", e);
  }
}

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
