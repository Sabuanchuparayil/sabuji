import { internalFetch } from "./internal-fetch";
import { getServiceUrl } from "./env";

/**
 * Stakeholder Brand Portal enabled for this agency (plan, add-on, enterprise, grandfather).
 */
export async function clientPortalEnabledForAgencyId(agencyId: string): Promise<boolean> {
  const platformUrl = getServiceUrl("PLATFORM_SERVICE_URL", "http://localhost:4002").replace(/\/$/, "");
  try {
    const res = await internalFetch(`${platformUrl}/internal/agency/${agencyId}/client-portal`);
    if (!res.ok) return false;
    const j = (await res.json()) as { enabled?: boolean };
    return j.enabled === true;
  } catch {
    return false;
  }
}
