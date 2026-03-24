import { decrypt } from "./encryption";
import type { ConnectionForAdapter } from "../platforms/types";

/** Map DB connection row to adapter input (decrypt tokens). */
export function connectionForAdapter(row: {
  id: string;
  clientId: string;
  agencyId: string;
  platform: string;
  accountName: string;
  accountHandle: string;
  platformUserId: string;
  accessToken: string;
  refreshToken: string | null;
  tokenExpiresAt: Date | null;
  metadata: unknown;
}): ConnectionForAdapter {
  return {
    id: row.id,
    clientId: row.clientId,
    agencyId: row.agencyId,
    platform: row.platform,
    accountName: row.accountName,
    accountHandle: row.accountHandle,
    platformUserId: row.platformUserId,
    accessToken: decrypt(row.accessToken),
    refreshToken: row.refreshToken ? decrypt(row.refreshToken) : null,
    tokenExpiresAt: row.tokenExpiresAt,
    metadata: row.metadata && typeof row.metadata === "object" ? (row.metadata as Record<string, unknown>) : null,
  };
}
