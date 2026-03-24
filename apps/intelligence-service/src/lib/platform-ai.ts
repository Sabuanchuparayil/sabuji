import { DEFAULT_CLAUDE_MODEL } from "@sabuji/shared";
import { internalFetch } from "./internal-fetch";

const DEFAULT_MODEL = DEFAULT_CLAUDE_MODEL;

/** Resolve Claude key/model: platform DB/env via internal API, then process env. */
export async function getAnthropicKeyAndModel(): Promise<{ apiKey: string; model: string } | null> {
  const platformUrl = process.env.PLATFORM_SERVICE_URL?.trim();
  if (platformUrl) {
    try {
      const res = await internalFetch(
        `${platformUrl.replace(/\/$/, "")}/internal/settings/CLAUDE_API_KEY,AI_MODEL`
      );
      if (res.ok) {
        const data = (await res.json()) as Record<string, string | null>;
        const apiKey = data.CLAUDE_API_KEY?.trim();
        if (apiKey) {
          const model =
            typeof data.AI_MODEL === "string" && data.AI_MODEL.trim()
              ? data.AI_MODEL.trim()
              : process.env.AI_MODEL?.trim() || DEFAULT_MODEL;
          return { apiKey, model };
        }
      }
    } catch {
      /* fall through */
    }
  }
  const key = process.env.CLAUDE_API_KEY?.trim();
  if (!key) return null;
  return { apiKey: key, model: process.env.AI_MODEL?.trim() || DEFAULT_MODEL };
}
