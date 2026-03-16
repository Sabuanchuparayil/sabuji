export type SupportedLocale = "en" | "ar" | "hi" | "ur" | "bn" | "ta" | "te" | "ml";

export const SUPPORTED_LOCALES: SupportedLocale[] = ["en", "ar", "hi", "ur", "bn", "ta", "te", "ml"];

export const RTL_LOCALES: SupportedLocale[] = ["ar", "ur"];

export const LOCALE_NAMES: Record<SupportedLocale, { name: string; nativeName: string }> = {
  en: { name: "English", nativeName: "English" },
  ar: { name: "Arabic", nativeName: "العربية" },
  hi: { name: "Hindi", nativeName: "हिन्दी" },
  ur: { name: "Urdu", nativeName: "اردو" },
  bn: { name: "Bengali", nativeName: "বাংলা" },
  ta: { name: "Tamil", nativeName: "தமிழ்" },
  te: { name: "Telugu", nativeName: "తెలుగు" },
  ml: { name: "Malayalam", nativeName: "മലയാളം" },
};

export function isRtl(locale: string): boolean {
  return RTL_LOCALES.includes(locale as SupportedLocale);
}

export function getDirection(locale: string): "ltr" | "rtl" {
  return isRtl(locale) ? "rtl" : "ltr";
}

export function isSupportedLocale(locale: string): locale is SupportedLocale {
  return SUPPORTED_LOCALES.includes(locale as SupportedLocale);
}

export function detectLocaleFromHeader(acceptLanguage?: string | null): SupportedLocale {
  if (!acceptLanguage) return "en";
  const parts = acceptLanguage.split(",").map((p) => {
    const [lang, q] = p.trim().split(";q=");
    return { lang: lang.trim().split("-")[0].toLowerCase(), q: q ? parseFloat(q) : 1 };
  });
  parts.sort((a, b) => b.q - a.q);
  for (const { lang } of parts) {
    if (isSupportedLocale(lang)) return lang;
  }
  return "en";
}
