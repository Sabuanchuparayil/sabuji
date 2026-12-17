import { prisma } from "./db";
import { decrypt, encrypt } from "./encryption";
import { getAdapter } from "../platforms";

const TOKEN_REFRESH_BUFFER_MS = 5 * 60 * 1000;

type TokenRow = {
  id: string;
  platform: string;
  accessToken: string;
  refreshToken: string | null;
  tokenExpiresAt: Date | null;
};

/** Refreshes a short-lived access token before an ads call. Returns encrypted tokens. */
export const ensureFreshConnection = async <T extends TokenRow>(conn: T): Promise<T> => {
  const adapter = getAdapter(conn.platform);
  if (!adapter?.refreshAccessToken || !conn.refreshToken) return conn;
  const expiresAt = conn.tokenExpiresAt?.getTime() ?? 0;
  if (expiresAt > Date.now() + TOKEN_REFRESH_BUFFER_MS) return conn;
  const tokens = await adapter.refreshAccessToken(decrypt(conn.refreshToken));
  const accessToken = encrypt(tokens.accessToken);
  const refreshToken = tokens.refreshToken ? encrypt(tokens.refreshToken) : conn.refreshToken;
  const tokenExpiresAt = tokens.tokenExpiresAt ?? null;
  await prisma.platformConnection.update({
    where: { id: conn.id },
    data: { accessToken, refreshToken, tokenExpiresAt },
  });
  return { ...conn, accessToken, refreshToken, tokenExpiresAt };
};
