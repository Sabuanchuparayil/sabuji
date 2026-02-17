import type { PlatformAdapter } from "./types";
import { metaAdapter } from "./meta";
import { twitterAdapter } from "./twitter";
import { linkedinAdapter } from "./linkedin";
import { tiktokAdapter } from "./tiktok";
import { youtubeAdapter } from "./youtube";

const adapters: Record<string, PlatformAdapter> = {
  facebook: metaAdapter,
  instagram: metaAdapter,
  meta: metaAdapter,
  twitter: twitterAdapter,
  linkedin: linkedinAdapter,
  tiktok: tiktokAdapter,
  youtube: youtubeAdapter,
};

export function getAdapter(platform: string): PlatformAdapter | null {
  return adapters[platform.toLowerCase()] ?? null;
}

export { metaAdapter, twitterAdapter, linkedinAdapter, tiktokAdapter, youtubeAdapter };
export type { PlatformAdapter } from "./types";
