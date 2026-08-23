"use client";

import { createContext, useContext, useState, useCallback, useEffect, useMemo, type ReactNode } from "react";
import { type SupportedLocale, SUPPORTED_LOCALES, RTL_LOCALES, LOCALE_NAMES } from "@/lib/i18n";
import { translateMarketing, type MarketingCopyKey } from "@/lib/marketing-translations";

interface LocaleContextValue {
  locale: SupportedLocale;
  direction: "ltr" | "rtl";
  isRtl: boolean;
  setLocale: (locale: SupportedLocale) => void;
  t: (key: MarketingCopyKey) => string;
  localeNames: typeof LOCALE_NAMES;
  supportedLocales: typeof SUPPORTED_LOCALES;
}

const LocaleContext = createContext<LocaleContextValue>({
  locale: "en",
  direction: "ltr",
  isRtl: false,
  setLocale: () => {},
  t: (key) => translateMarketing("en", key),
  localeNames: LOCALE_NAMES,
  supportedLocales: SUPPORTED_LOCALES,
});

export function useLocale() {
  return useContext(LocaleContext);
}

function getStoredLocale(): SupportedLocale {
  if (typeof window === "undefined") return "en";
  const stored = localStorage.getItem("sabuji-locale");
  if (stored && SUPPORTED_LOCALES.includes(stored as SupportedLocale)) {
    return stored as SupportedLocale;
  }
  return "en";
}

export function LocaleProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<SupportedLocale>("en");

  useEffect(() => {
    setLocaleState(getStoredLocale());
  }, []);

  const isRtl = RTL_LOCALES.includes(locale);
  const direction = isRtl ? "rtl" : "ltr";

  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = direction;
  }, [locale, direction]);

  const setLocale = useCallback((newLocale: SupportedLocale) => {
    if (!SUPPORTED_LOCALES.includes(newLocale)) return;
    setLocaleState(newLocale);
    try {
      localStorage.setItem("sabuji-locale", newLocale);
    } catch {
      /* private mode */
    }
    document.documentElement.lang = newLocale;
    document.documentElement.dir = RTL_LOCALES.includes(newLocale) ? "rtl" : "ltr";
  }, []);

  const t = useCallback((key: MarketingCopyKey) => translateMarketing(locale, key), [locale]);

  const value = useMemo<LocaleContextValue>(
    () => ({ locale, direction, isRtl, setLocale, t, localeNames: LOCALE_NAMES, supportedLocales: SUPPORTED_LOCALES }),
    [locale, direction, isRtl, setLocale, t],
  );

  return (
    <LocaleContext.Provider value={value}>
      {children}
    </LocaleContext.Provider>
  );
}
