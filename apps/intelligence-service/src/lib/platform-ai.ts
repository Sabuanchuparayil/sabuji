import {
  DEFAULT_CLAUDE_MODEL,
  getAiConfig,
  getServiceUrl,
  getSystemAiConfig,
  type AiAction,
} from "@sabuji/shared";
import { internalFetch } from "./internal-fetch";

const DEFAULT_MODEL = DEFAULT_CLAUDE_MODEL;

/** Legacy platform settings endpoint (Admin → API Settings). */
async function getLegacyPlatformClaudeKey(): Promise<{ apiKey: string; model: string } | null> {
  const platformUrl = process.env.PLATFORM_SERVICE_URL?.trim();
  if (!platformUrl) return null;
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
  return null;
}

/**
 * Resolve AI credentials for intelligence routes (same chain as clients-service).
 * Agency routing via platform → system env (CLAUDE / OPENAI / GOOGLE) → legacy platform settings.
 */
export async function resolveIntelligenceAi(
  agencyId: string | null,
  action: AiAction = "intelligence"
): Promise<{ apiKey: string; model: string; provider?: string } | null> {
  const platformUrl = getServiceUrl("PLATFORM_SERVICE_URL", "http://localhost:4002");
  try {
    const config = await getAiConfig(agencyId, action, platformUrl, internalFetch);
    if (config.apiKey?.trim()) return config;
  } catch (err) {
    console.warn("[resolveIntelligenceAi] getAiConfig failed:", err instanceof Error ? err.message : err);
  }

  try {
    return getSystemAiConfig();
  } catch {
    /* fall through */
  }

  const legacy = await getLegacyPlatformClaudeKey();
  if (legacy) return { ...legacy, provider: "anthropic" };

  const key = process.env.CLAUDE_API_KEY?.trim();
  if (key) {
    return { apiKey: key, model: process.env.AI_MODEL?.trim() || DEFAULT_MODEL, provider: "anthropic" };
  }

  return null;
}

/** @deprecated Use resolveIntelligenceAi */
export async function getAnthropicKeyAndModel(): Promise<{ apiKey: string; model: string } | null> {
  const cfg = await resolveIntelligenceAi(null);
  if (!cfg) return null;
  return { apiKey: cfg.apiKey, model: cfg.model };
}
