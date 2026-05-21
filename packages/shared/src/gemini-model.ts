/**
 * Legacy Gemini model IDs stored in settings or docs often 404 on
 * `v1beta/.../generateContent` after Google retires unversioned names.
 * Map them to current stable IDs (see https://ai.google.dev/gemini-api/docs/models/gemini ).
 */
const LEGACY_GEMINI_MODEL_ALIASES: Record<string, string> = {
  "gemini-1.5-flash-8b": "gemini-1.5-flash",
  "gemini-1.5-flash-latest": "gemini-1.5-flash",
  "gemini-1.5-pro-latest": "gemini-1.5-pro",
  "gemini-2.0-flash-lite": "gemini-2.0-flash-exp",
  // Map non-existent 2.5 models back to actual models
  "gemini-2.5-flash": "gemini-1.5-flash",
  "gemini-2.5-pro": "gemini-1.5-pro",
};

/** Default when no model is configured (stable Flash). */
export const DEFAULT_GEMINI_API_MODEL = "gemini-1.5-flash";

export function normalizeGeminiModelId(model: string): string {
  const t = model.trim();
  if (!t) return DEFAULT_GEMINI_API_MODEL;
  return LEGACY_GEMINI_MODEL_ALIASES[t] ?? t;
}
