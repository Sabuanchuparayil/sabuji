import { getServiceUrl } from "./env";
import { internalFetch } from "./internal-fetch";

function getClientsServiceUrl(): string {
  return getServiceUrl("CLIENTS_SERVICE_URL", "http://localhost:4003");
}

export type UserForAccess = {
  agencyId?: string | null;
  isPlatformAdmin?: boolean;
  stakeholderClients?: { clientId: string }[];
};

/**
 * Verify that the user can access the client. For agency users, verifies with Clients service that the client belongs to their agency.
 */
export async function verifyClientAccess(
  user: UserForAccess,
  clientId: string
): Promise<boolean> {
  if (user.isPlatformAdmin) return true;
  if (user.stakeholderClients?.some((s) => s.clientId === clientId)) return true;
  if (!user.agencyId) return false;
  try {
    const url = `${getClientsServiceUrl()}/internal/clients/${clientId}/owner`;
    const res = await internalFetch(url);
    if (!res.ok) return false;
    const data = (await res.json()) as { agencyId: string };
    return data.agencyId === user.agencyId;
  } catch {
    return false;
  }
}
