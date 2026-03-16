"use client";

import { useLocale } from "@/components/providers/LocaleProvider";

export function LanguageSwitcher({ className }: { className?: string }) {
  const { locale, setLocale, supportedLocales, localeNames } = useLocale();

  return (
    <select
      value={locale}
      onChange={(e) => setLocale(e.target.value as typeof locale)}
      className={`input-base max-w-[200px] text-sm ${className ?? ""}`}
      aria-label="Select language"
    >
      {supportedLocales.map((code) => (
        <option key={code} value={code}>
          {localeNames[code].nativeName} ({localeNames[code].name})
        </option>
      ))}
    </select>
  );
}
