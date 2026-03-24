import { getServiceBaseUrl } from "@/lib/env";

const INTERNAL_KEYS =
  "PLATFORM_NAME,PLATFORM_LOGO_URL,PLATFORM_FAVICON_URL,PLATFORM_PRIMARY_COLOR,PLATFORM_TAGLINE,APP_URL";

export type ServerBranding = {
  name: string;
  logoUrl: string | null;
  faviconUrl: string | null;
  primaryColor: string | null;
  tagline: string | null;
  appUrl: string | null;
};

const TTL_MS = 5 * 60 * 1000;
let cache: { at: number; data: ServerBranding } | null = null;

function envFallback(): ServerBranding {
  const name =
    process.env.DEFAULT_PLATFORM_NAME?.trim() ||
    process.env.NEUTRAL_PLATFORM_NAME?.trim() ||
    process.env.PLATFORM_NAME?.trim() ||
    "Your Platform";
  return {
    name,
    logoUrl: process.env.PLATFORM_LOGO_URL?.trim() || null,
    faviconUrl: process.env.PLATFORM_FAVICON_URL?.trim() || null,
    primaryColor: process.env.PLATFORM_PRIMARY_COLOR?.trim() || null,
    tagline: process.env.PLATFORM_TAGLINE?.trim() || null,
    appUrl:
      process.env.APP_URL?.trim() ||
      process.env.NEXT_PUBLIC_APP_URL?.trim() ||
      null,
  };
}

/**
 * Cached platform branding from platform-service internal API (or env fallbacks).
 * Safe to call from Server Components / generateMetadata.
 */
export async function getServerBranding(): Promise<ServerBranding> {
  if (cache && Date.now() - cache.at < TTL_MS) {
    return cache.data;
  }

  const token = process.env.INTERNAL_SERVICE_TOKEN?.trim();
  if (!token) {
    const data = envFallback();
    cache = { at: Date.now(), data };
    return data;
  }

  try {
    const base = getServiceBaseUrl("platform").replace(/\/$/, "");
    const res = await fetch(`${base}/internal/settings/${INTERNAL_KEYS}`, {
      headers: { "x-internal-token": token },
      next: { revalidate: 300 },
    });
    if (!res.ok) {
      const data = envFallback();
      cache = { at: Date.now(), data };
      return data;
    }
    const row = (await res.json()) as Record<string, string | null>;
    const data: ServerBranding = {
      name:
        row.PLATFORM_NAME?.trim() ||
        process.env.DEFAULT_PLATFORM_NAME?.trim() ||
        process.env.NEUTRAL_PLATFORM_NAME?.trim() ||
        "Your Platform",
      logoUrl: row.PLATFORM_LOGO_URL?.trim() || null,
      faviconUrl: row.PLATFORM_FAVICON_URL?.trim() || null,
      primaryColor: row.PLATFORM_PRIMARY_COLOR?.trim() || null,
      tagline: row.PLATFORM_TAGLINE?.trim() || null,
      appUrl:
        row.APP_URL?.trim() ||
        process.env.NEXT_PUBLIC_APP_URL?.trim() ||
        process.env.APP_URL?.trim() ||
        null,
    };
    cache = { at: Date.now(), data };
    return data;
  } catch {
    const data = envFallback();
    cache = { at: Date.now(), data };
    return data;
  }
}

/** For tests / admin actions that need to invalidate cache after settings change */
export function invalidateServerBrandingCache(): void {
  cache = null;
}
