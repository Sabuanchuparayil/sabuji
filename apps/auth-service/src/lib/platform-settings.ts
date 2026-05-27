import { internalFetch } from "./internal-fetch";
import { baseLogger } from "@sabuji/shared";

const CACHE_TTL_MS = 5 * 60 * 1000;

let cache: { data: Record<string, string | null>; ts: number } | null = null;
let lastWarnTs = 0;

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
] as const;

async function fetchAll(): Promise<Record<string, string | null>> {
  if (cache && Date.now() - cache.ts < CACHE_TTL_MS) return cache.data;

  const platformUrl = process.env.PLATFORM_SERVICE_URL?.trim();
  if (!platformUrl) {
    if (Date.now() - lastWarnTs > 60_000) {
      baseLogger.warn("[platform-settings] PLATFORM_SERVICE_URL not set — OAuth settings unavailable from platform");
      lastWarnTs = Date.now();
    }
    return {};
  }

  try {
    const res = await internalFetch(
      `${platformUrl.replace(/\/$/, "")}/internal/settings/${KEYS.join(",")}`
    );
    if (res.ok) {
      const data = await res.json();
      cache = { data, ts: Date.now() };
      return data;
    }
    if (Date.now() - lastWarnTs > 60_000) {
      baseLogger.warn({ status: res.status, url: platformUrl }, "[platform-settings] failed to fetch settings from platform-service");
      lastWarnTs = Date.now();
    }
  } catch (err) {
    if (Date.now() - lastWarnTs > 60_000) {
      baseLogger.warn({ err: err instanceof Error ? err.message : err, url: platformUrl }, "[platform-settings] platform-service unreachable");
      lastWarnTs = Date.now();
    }
  }
  return {};
}

export async function resolveSetting(key: string): Promise<string | null> {
  const remote = await fetchAll();
  const fromRemote = remote[key];
  if (typeof fromRemote === "string" && fromRemote.trim()) return fromRemote.trim();
  return process.env[key]?.trim() ?? null;
}
