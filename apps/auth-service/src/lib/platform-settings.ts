import { internalFetch } from "./internal-fetch";

const CACHE_TTL_MS = 5 * 60 * 1000;

let cache: { data: Record<string, string | null>; ts: number } | null = null;

const KEYS = [
  "PLUNK_API_KEY",
  "PLUNK_API_BASE_URL",
  "EMAIL_FROM",
  "PLATFORM_NAME",
  "GOOGLE_CLIENT_ID",
  "GOOGLE_CLIENT_SECRET",
  "GOOGLE_OAUTH_SCOPES",
  "FACEBOOK_APP_ID",
  "FACEBOOK_APP_SECRET",
  "FACEBOOK_LOGIN_SCOPES",
  "FACEBOOK_GRAPH_VERSION",
  "META_APP_ID",
  "META_APP_SECRET",
  "TURNSTILE_SECRET_KEY",
] as const;

async function fetchAll(): Promise<Record<string, string | null>> {
  if (cache && Date.now() - cache.ts < CACHE_TTL_MS) return cache.data;

  const platformUrl = process.env.PLATFORM_SERVICE_URL?.trim();
  if (!platformUrl) return {};

  try {
    const res = await internalFetch(
      `${platformUrl.replace(/\/$/, "")}/internal/settings/${KEYS.join(",")}`
    );
    if (res.ok) {
      const data = await res.json();
      cache = { data, ts: Date.now() };
      return data;
    }
  } catch { /* fall through */ }
  return {};
}

export async function resolveSetting(key: string): Promise<string | null> {
  const remote = await fetchAll();
  const fromRemote = remote[key];
  if (typeof fromRemote === "string" && fromRemote.trim()) return fromRemote.trim();
  return process.env[key]?.trim() ?? null;
}
