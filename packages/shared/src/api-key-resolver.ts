import { decrypt } from "./encryption";

const PROVIDER_ENV_KEYS: Record<string, string> = {
  anthropic: "CLAUDE_API_KEY",
  openai: "OPENAI_API_KEY",
  google: "GOOGLE_AI_KEY",
  gemini: "GOOGLE_AI_KEY",
  groq: "GROQ_API_KEY",
  deepseek: "DEEPSEEK_API_KEY",
  fal: "FAL_KEY",
  meta: "META_API_KEY",
};

export type ApiKeySource = "db" | "env";

export const providerPlatformEnvKey = (provider: string): string | undefined =>
  PROVIDER_ENV_KEYS[provider.toLowerCase()];

export type ResolveProviderApiKeyOptions = {
  model?: string;
  displayName?: string;
};

function unsplashEnvKey(provider: string, options?: ResolveProviderApiKeyOptions): string | undefined {
  const p = provider.toLowerCase();
  if (p === "unsplash") return "UNSPLASH_ACCESS_KEY";
  if (p !== "custom") return undefined;
  const hint = `${options?.model ?? ""} ${options?.displayName ?? ""}`.toLowerCase();
  return hint.includes("unsplash") ? "UNSPLASH_ACCESS_KEY" : undefined;
}

/**
 * Decrypt an admin-stored API key, falling back to the matching env var when
 * decryption fails (e.g. ENCRYPTION_KEY rotated after keys were saved).
 */
export function resolveProviderApiKey(
  encryptedKey: string,
  provider: string,
  options?: ResolveProviderApiKeyOptions,
): { apiKey: string; source: ApiKeySource } {
  try {
    return { apiKey: decrypt(encryptedKey), source: "db" };
  } catch {
    const envKey = PROVIDER_ENV_KEYS[provider.toLowerCase()] ?? unsplashEnvKey(provider, options);
    const fromEnv = envKey ? process.env[envKey]?.trim() : undefined;
    if (fromEnv) return { apiKey: fromEnv, source: "env" };
    throw new Error("Could not decrypt API key (wrong ENCRYPTION_KEY?)");
  }
}
