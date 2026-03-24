import { DEFAULT_CLAUDE_MODEL } from "@sabuji/shared";
import { internalFetch } from "./internal-fetch";

const DEFAULT_MODEL = DEFAULT_CLAUDE_MODEL;

export async function getAiConfig(): Promise<{ apiKey: string; model: string }> {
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
          return {
            apiKey,
            model:
              typeof data.AI_MODEL === "string" && data.AI_MODEL.trim()
                ? data.AI_MODEL.trim()
                : process.env.AI_MODEL?.trim() || DEFAULT_MODEL,
          };
        }
      }
    } catch {
      /* fall through */
    }
  }
  const apiKey = process.env.CLAUDE_API_KEY?.trim();
  if (!apiKey) throw new Error("CLAUDE_API_KEY not configured");
  return { apiKey, model: process.env.AI_MODEL?.trim() || DEFAULT_MODEL };
}
