const CACHE_TTL_MS = 60_000;

type CacheEntry = { revoked: boolean; expiresAt: number };

const revocationCache = new Map<string, CacheEntry>();

export async function isAccessTokenRevoked(jti: string): Promise<boolean> {
  const authUrl = process.env.AUTH_SERVICE_URL?.trim();
  const internalToken = process.env.INTERNAL_SERVICE_TOKEN?.trim();
  if (!authUrl || !internalToken) return false;

  const cached = revocationCache.get(jti);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.revoked;
  }

  try {
    const base = authUrl.replace(/\/$/, "");
    const res = await fetch(`${base}/internal/tokens/${encodeURIComponent(jti)}/denied`, {
      headers: { "x-internal-token": internalToken },
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return false;
    const data = (await res.json()) as { denied?: boolean };
    const revoked = data.denied === true;
    revocationCache.set(jti, { revoked, expiresAt: Date.now() + CACHE_TTL_MS });
    return revoked;
  } catch {
    return false;
  }
}
