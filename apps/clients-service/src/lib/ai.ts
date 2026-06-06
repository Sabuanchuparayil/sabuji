import { getAiConfig as sharedGetAiConfig, getServiceUrl, filterValidProviders, type AiAction, type AiConfig } from "@sabuji/shared";
import { internalFetch } from "./internal-fetch";
import { createAiClient, type UnifiedAiClient } from "./ai-client";

export type { AiAction };

export type AiConfigProvider = { apiKey: string; model: string; provider: string };
export type AiResolvedConfig = AiConfig;

/** Thrown when no AI provider is configured (e.g. no API key). Use to return 503 in routes. */
export class AiConfigError extends Error {
  readonly code = "AI_NOT_CONFIGURED" as const;
  constructor(message: string = "AI not configured") {
    super(message);
    this.name = "AiConfigError";
  }
}

/** Fetch full list of providers for fallback (e.g. on 429). Returns null if not available. */
export async function getAiConfigProviders(
  agencyId: string | null,
  action: AiAction
): Promise<AiConfigProvider[] | null> {
  const platformUrl = getServiceUrl("PLATFORM_SERVICE_URL", "http://localhost:4002");
  try {
    let path: string;
    if (agencyId) {
      path = `/internal/agency/${agencyId}/ai-config?action=${encodeURIComponent(action)}`;
    } else if (action === "pulse_chat") {
      path = `/internal/system/ai-config?action=${encodeURIComponent(action)}`;
    } else {
      return null;
    }
    const res = await internalFetch(`${platformUrl}${path}`);
    const data = (await res.json()) as { useSystemApi?: boolean; providers?: AiConfigProvider[] };
    if (data.useSystemApi && Array.isArray(data.providers) && data.providers.length > 0) {
      const valid = filterValidProviders(data.providers);
      if (valid.length === 0) {
        console.warn("[getAiConfigProviders] platform returned providers but all have empty API keys");
        return null;
      }
      return valid;
    }
  } catch (err) {
    console.warn("[getAiConfigProviders] fetch failed:", err);
  }
  return null;
}

export async function getAiConfig(
  agencyId: string | null,
  action: AiAction = "content"
) {
  const platformUrl = getServiceUrl("PLATFORM_SERVICE_URL", "http://localhost:4002");
  console.log(`[getAiConfig] agencyId=${agencyId}, action=${action}, platformUrl=${platformUrl}`);
  const config = await sharedGetAiConfig(agencyId, action, platformUrl, internalFetch);
  console.log(`[getAiConfig] result — provider: ${config.provider ?? "none"}, model: ${config.model}, keyLen: ${config.apiKey?.length ?? 0}`);
  return config;
}

/** Resolve ordered provider chain from Admin UI assignments, or system fallback. Throws AiConfigError when no config. */
export async function getAiConfigChain(
  agencyId: string | null,
  action: AiAction = "content"
): Promise<AiResolvedConfig[]> {
  const providers = await getAiConfigProviders(agencyId, action);
  if (Array.isArray(providers) && providers.length > 0) {
    const valid = filterValidProviders(providers);
    if (valid.length > 0) return valid.map((p) => ({ apiKey: p.apiKey, model: p.model, provider: p.provider }));
  }
  try {
    const primary = await getAiConfig(agencyId, action);
    if (!primary.apiKey?.trim()) throw new Error("AI API key is empty");
    return [{ apiKey: primary.apiKey, model: primary.model, provider: primary.provider }];
  } catch (err) {
    throw new AiConfigError(err instanceof Error ? err.message : "AI not configured");
  }
}

/**
 * Execute an AI operation with seamless provider failover based on Admin UI order.
 * Tries each provider in chain until one succeeds.
 */
export async function runWithAiFallback<T>(
  agencyId: string | null,
  action: AiAction,
  run: (ctx: {
    client: UnifiedAiClient;
    model: string;
    provider?: string;
    attempt: number;
    total: number;
  }) => Promise<T>
): Promise<T> {
  const chain = await getAiConfigChain(agencyId, action);
  if (chain.length === 0) {
    throw new AiConfigError("No AI provider configured");
  }
  let lastErr: unknown = null;
  for (let i = 0; i < chain.length; i++) {
    const cfg = chain[i];
    const client = createAiClient(cfg.apiKey, cfg.provider);
    try {
      console.log(`[ai-fallback] action=${action} try ${i + 1}/${chain.length} provider=${cfg.provider ?? "default"} model=${cfg.model}`);
      return await run({ client, model: cfg.model, provider: cfg.provider, attempt: i + 1, total: chain.length });
    } catch (err) {
      lastErr = err;
      const errMsg = err instanceof Error ? err.message : String(err);
      if (i < chain.length - 1) {
        console.warn(`[ai-fallback] action=${action} provider=${cfg.provider ?? "default"} failed (${errMsg.slice(0, 120)}), trying next`);
        continue;
      }
      console.error(`[ai-fallback] action=${action} all ${chain.length} providers exhausted. Last error:`, errMsg.slice(0, 200));
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error("All AI providers failed");
}
