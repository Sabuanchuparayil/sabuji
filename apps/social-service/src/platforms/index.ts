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
};

export function getAdapter(platform: string): PlatformAdapter | null {
  return adapters[platform.toLowerCase()] ?? null;
}

export { metaAdapter, twitterAdapter, linkedinAdapter, tiktokAdapter, youtubeAdapter, whatsappAdapter, gbpAdapter, threadsAdapter, blueskyAdapter };
export type { PlatformAdapter } from "./types";
