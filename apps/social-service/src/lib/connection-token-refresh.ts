/** Platforms that refresh via Meta's fb_exchange_token using the stored access token. */
const META_TOKEN_EXCHANGE_PLATFORMS = new Set(["meta", "facebook", "instagram", "whatsapp"]);

/**
 * Encrypted token to pass to adapter.refreshAccessToken().
 * Meta/Facebook page connections often have refreshToken=null; exchange the access token instead.
 */
export function resolveEncryptedTokenForRefresh(conn: {
  platform: string;
  accessToken: string;
  refreshToken: string | null;
}): string | null {
  if (conn.refreshToken) return conn.refreshToken;
  if (META_TOKEN_EXCHANGE_PLATFORMS.has(conn.platform.toLowerCase())) return conn.accessToken;
  return null;
}
