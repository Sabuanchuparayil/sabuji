import { internalFetch } from "./internal-fetch";
import { TRANSACTIONAL_MAILER_SETTING_KEYS } from "@sabuji/shared";

const CACHE_TTL_MS = 5 * 60 * 1000;

let cache: { data: Record<string, string | null>; ts: number } | null = null;

const KEYS = [
  ...TRANSACTIONAL_MAILER_SETTING_KEYS,
  "SERPER_API_KEY",
  "NEWS_API_KEY",
  "YOUTUBE_DATA_API_KEY",
  "GOOGLE_PSI_API_KEY",
  "DATAFORSEO_LOGIN",
  "DATAFORSEO_PASSWORD",
  "APP_URL",
  "FAL_KEY",
  "META_API_KEY",
  "FAL_IMAGE_MODEL",
  "FAL_VIDEO_MODEL",
  "MUSE_IMAGE_MODEL",
  "MUSE_VIDEO_MODEL",
] as const;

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

/**
 * Resolve a setting value: DB (via platform-service) → env var → null.
 * Results are cached for 5 minutes to avoid per-request overhead.
 */
export async function resolveSetting(key: string): Promise<string | null> {
  const remote = await fetchAll();
  const fromRemote = remote[key];
  if (typeof fromRemote === "string" && fromRemote.trim()) return fromRemote.trim();
  return process.env[key]?.trim() ?? null;
}

/** Invalidate the cache so the next call fetches fresh values. */
export function invalidateSettingsCache(): void {
  cache = null;
}
