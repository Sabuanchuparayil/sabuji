/** ISO-ish codes and display labels for content generation UI. */
export const LANGUAGE_LABELS: Record<string, string> = {
  en: "English",
  es: "Spanish",
  fr: "French",
  de: "German",
  it: "Italian",
  pt: "Portuguese",
  nl: "Dutch",
  ja: "Japanese",
  ko: "Korean",
  hi: "Hindi",
  bn: "Bengali",
  ar: "Arabic",
  ml: "Malayalam",
  ta: "Tamil",
  te: "Telugu",
  ur: "Urdu",
  zh: "Chinese",
};

/** Typos and full names from discovery → canonical code */
const LANGUAGE_ALIASES: Record<string, string> = {
  rnglish: "en",
  engish: "en",
  englis: "en",
  english: "en",
  spanish: "es",
  french: "fr",
  german: "de",
  italian: "it",
  portuguese: "pt",
  dutch: "nl",
  japanese: "ja",
  korean: "ko",
  hindi: "hi",
  bengali: "bn",
  arabic: "ar",
  malayalam: "ml",
  tamil: "ta",
  telugu: "te",
  urdu: "ur",
  chinese: "zh",
};

export function normalizeLanguageCode(raw: string): string {
  const t = raw.trim().toLowerCase();
  if (!t) return "en";
  // Aliases before labels so full names / legacy keys (e.g. malayalam) map to canonical codes (ml).
  if (LANGUAGE_ALIASES[t]) return LANGUAGE_ALIASES[t];
  if (LANGUAGE_LABELS[t]) return t;
  return t;
}

export function getLanguageLabel(codeOrRaw: string): string {
  const code = normalizeLanguageCode(codeOrRaw);
  return LANGUAGE_LABELS[code] ?? codeOrRaw.trim();
}

export function resolveLanguageOptions(languages?: string[]): Array<{ code: string; label: string }> {
  const raw = languages?.length ? languages : ["en"];
  const seen = new Set<string>();
  const out: Array<{ code: string; label: string }> = [];
  for (const item of raw) {
    const code = normalizeLanguageCode(item);
    if (seen.has(code)) continue;
    seen.add(code);
    out.push({ code, label: getLanguageLabel(code) });
  }
  if (out.length === 0) {
    out.push({ code: "en", label: "English" });
  }
  return out;
}
