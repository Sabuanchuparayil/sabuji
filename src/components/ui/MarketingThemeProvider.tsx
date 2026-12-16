"use client";

import React, {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  useCallback,
} from "react";
import {
  DEFAULT_MARKETING_THEME,
  MARKETING_THEME_STORAGE_KEY,
  type MarketingTheme,
} from "@/lib/marketing-theme";

type Theme = MarketingTheme;

interface ThemeContextValue {
  theme: Theme;
  toggleTheme: () => void;
  setTheme: (t: Theme) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

const readSavedTheme = (): Theme | null => {
  try {
    const saved = localStorage.getItem(MARKETING_THEME_STORAGE_KEY);
    return saved === "light" || saved === "dark" ? saved : null;
  } catch {
    return null;
  }
};

const saveTheme = (theme: Theme) => {
  try {
    localStorage.setItem(MARKETING_THEME_STORAGE_KEY, theme);
  } catch {
    // localStorage unavailable
  }
};

export function MarketingThemeProvider({
  children,
  defaultTheme = DEFAULT_MARKETING_THEME,
}: {
  children: React.ReactNode;
  defaultTheme?: Theme;
}) {
  const [theme, setThemeState] = useState<Theme>(defaultTheme);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    const saved = readSavedTheme();
    if (saved) setThemeState(saved);
    setHydrated(true);
  }, []);

  /** The boot script already themed the first frame; wait for the saved choice to avoid a flash. */
  useEffect(() => {
    if (!hydrated) return;
    const root = document.documentElement;
    root.classList.toggle("light", theme === "light");
    root.classList.toggle("dark", theme === "dark");
    root.style.colorScheme = theme;
  }, [theme, hydrated]);

  /** Only an explicit choice is saved, so the light default applies until a visitor picks dark. */
  const setTheme = useCallback((t: Theme) => {
    saveTheme(t);
    setThemeState(t);
  }, []);
  const toggleTheme = useCallback(() => {
    setThemeState((prev) => {
      const next = prev === "dark" ? "light" : "dark";
      saveTheme(next);
      return next;
    });
  }, []);

  const value = useMemo(
    () => ({ theme, toggleTheme, setTheme }),
    [theme, toggleTheme, setTheme],
  );

  return (
    <ThemeContext.Provider value={value}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useMarketingTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error("useMarketingTheme must be used inside <MarketingThemeProvider>");
  }
  return ctx;
}
