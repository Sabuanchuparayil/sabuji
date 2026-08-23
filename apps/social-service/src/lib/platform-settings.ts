import { internalFetch } from "./internal-fetch";
import { TRANSACTIONAL_MAILER_SETTING_KEYS } from "@sabuji/shared";

const CACHE_TTL_MS = 5 * 60 * 1000;
let cache: { data: Record<string, string | null>; ts: number } | null = null;

const KEYS = [
  ...TRANSACTIONAL_MAILER_SETTING_KEYS,
  "META_AD_LIBRARY_TOKEN",
  "TWITTER_BEARER_TOKEN",
  "NEWS_API_KEY",
  "META_APP_ID",
  "META_APP_SECRET",
  "META_WEBHOOK_VERIFY_TOKEN",
  "WHATSAPP_WEBHOOK_VERIFY_TOKEN",
] as const;

/** Keys that the social-service hydrates into `process.env` at startup so that
 *  module-level reads in platform adapters (meta, threads, whatsapp) and webhook
 *  signature verification continue to work without per-call refactoring. Env
 *  variables that are already set always win. */
export const STARTUP_HYDRATED_KEYS = [
  "META_APP_ID",
  "META_APP_SECRET",
  "META_WEBHOOK_VERIFY_TOKEN",
  "WHATSAPP_WEBHOOK_VERIFY_TOKEN",
  "THREADS_APP_ID",
  "THREADS_APP_SECRET",
  "TWITTER_CLIENT_ID",
  "TWITTER_CLIENT_SECRET",
  "LINKEDIN_CLIENT_ID",
  "LINKEDIN_CLIENT_SECRET",
] as const;

/** Fetch hydration keys from platform-service and write them into `process.env`
 *  for any key that isn't already set. Safe to call on startup; failures are
 *  swallowed (the service will simply fall back to whatever env was provided). */
export async function hydrateProcessEnvFromPlatform(): Promise<void> {
  const platformUrl = process.env.PLATFORM_SERVICE_URL?.trim();
  if (!platformUrl) return;
  const missing = STARTUP_HYDRATED_KEYS.filter((k) => !process.env[k]?.trim());
  if (missing.length === 0) return;
  try {
    const res = await internalFetch(
      `${platformUrl.replace(/\/$/, "")}/internal/settings/${missing.join(",")}`,
      { signal: AbortSignal.timeout(5000) }
    );
    if (!res.ok) return;
    const data = (await res.json()) as Record<string, string | null>;
    for (const key of missing) {
      const value = data[key];
      if (value && typeof value === "string" && !process.env[key]?.trim()) {
        process.env[key] = value;
      }
    }
  } catch { /* best-effort; fall back to env */ }
}

async function fetchAll(): Promise<Record<string, string | null>> {
  if (cache && Date.now() - cache.ts < CACHE_TTL_MS) return cache.data;
  const platformUrl = process.env.PLATFORM_SERVICE_URL?.trim();
  if (!platformUrl) return {};
  try {
    const res = await internalFetch(
      `${platformUrl.replace(/\/$/, "")}/internal/settings/${KEYS.join(",")}`,
      { signal: AbortSignal.timeout(5000) }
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
