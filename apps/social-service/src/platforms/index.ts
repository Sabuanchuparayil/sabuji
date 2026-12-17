import type { PlatformAdapter } from "./types";
import { metaAdapter } from "./meta";
import { twitterAdapter } from "./twitter";
import { linkedinAdapter } from "./linkedin";
import { tiktokAdapter } from "./tiktok";
import { youtubeAdapter } from "./youtube";
import { whatsappAdapter } from "./whatsapp";
import { gbpAdapter } from "./gbp";
import { threadsAdapter } from "./threads";
import { blueskyAdapter } from "./bluesky";
import { googleAdsAdapter } from "./google-ads";
import { tiktokAdsAdapter } from "./tiktok-ads";

const adapters: Record<string, PlatformAdapter> = {
  facebook: metaAdapter,
  instagram: metaAdapter,
  meta: metaAdapter,
  twitter: twitterAdapter,
  linkedin: linkedinAdapter,
  tiktok: tiktokAdapter,
  youtube: youtubeAdapter,
  whatsapp: whatsappAdapter,
  google_business: gbpAdapter,
  gbp: gbpAdapter,
  threads: threadsAdapter,
  bluesky: blueskyAdapter,
  google_ads: googleAdsAdapter,
  tiktok_ads: tiktokAdsAdapter,
};

export function getAdapter(platform: string): PlatformAdapter | null {
  return adapters[platform.toLowerCase()] ?? null;
}

/** True when the platform adapter can create paid campaigns. */
export function supportsAdLaunch(platform: string | null | undefined): boolean {
  if (!platform) return false;
  return typeof getAdapter(platform)?.createCampaign === "function";
}

/** Campaign-level platforms create and launch the campaign; creatives stay in the native ad manager. */
export function adLevelFor(platform: string | null | undefined): "campaign" | "full" {
  if (!platform) return "full";
  return getAdapter(platform)?.adLevel ?? "full";
}

export const ADS_PLATFORM_UNSUPPORTED = {
  error: "Paid campaigns are not supported for this platform yet",
  detail:
    "Ad campaigns can be launched on Meta (Facebook and Instagram), Google Ads, and TikTok Ads connections.",
  code: "ADS_PLATFORM_UNSUPPORTED",
} as const;

/** UI connection rows aligned with Channels tab — OAuth wiring per deployment. */
const CONNECTION_UI_PLATFORM_IDS = [
  "facebook",
  "instagram",
  "twitter",
  "linkedin",
  "tiktok",
  "youtube",
  "threads",
  "google_business",
  "whatsapp",
  "bluesky",
] as const;

export type ConnectionUiPlatformId = (typeof CONNECTION_UI_PLATFORM_IDS)[number];

export function getConnectionUiPlatformStatuses(): Array<{
  id: ConnectionUiPlatformId;
  hasAdapter: boolean;
  configured: boolean;
}> {
  return CONNECTION_UI_PLATFORM_IDS.map((id) => {
    const adapter = getAdapter(id);
    return {
      id,
      hasAdapter: adapter != null,
      configured: adapter?.isConfigured() ?? false,
    };
  });
}

export { metaAdapter, twitterAdapter, linkedinAdapter, tiktokAdapter, youtubeAdapter, whatsappAdapter, gbpAdapter, threadsAdapter, blueskyAdapter };
export type { PlatformAdapter } from "./types";
