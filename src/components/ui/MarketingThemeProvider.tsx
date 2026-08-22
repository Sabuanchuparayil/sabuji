"use client";

import React, {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  useCallback,
} from "react";

type Theme = "dark" | "light";

interface ThemeContextValue {
  theme: Theme;
  toggleTheme: () => void;
  setTheme: (t: Theme) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

const MARKETING_STORAGE_KEY = "sabuji_marketing_theme";

export function MarketingThemeProvider({
  children,
  defaultTheme = "dark",
}: {
  children: React.ReactNode;
  defaultTheme?: Theme;
}) {
  const [theme, setThemeState] = useState<Theme>(defaultTheme);

  useEffect(() => {
    try {
      const marketingSaved = localStorage.getItem(MARKETING_STORAGE_KEY) as Theme | null;
      if (marketingSaved === "light" || marketingSaved === "dark") {
        setThemeState(marketingSaved);
        return;
      }
      const dashboardVal = localStorage.getItem("sabuji_theme");
      const legacy = localStorage.getItem("sabuji-theme") as Theme | null;
      if (dashboardVal === "light" || dashboardVal === "dark") {
        setThemeState(dashboardVal);
      } else if (dashboardVal === "system") {
        const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
        setThemeState(prefersDark ? "dark" : "light");
      } else if (legacy === "light" || legacy === "dark") {
        setThemeState(legacy);
      }
    } catch {
      // localStorage unavailable
    }
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === "light") {
      root.classList.add("light");
      root.classList.remove("dark");
    } else {
      root.classList.add("dark");
      root.classList.remove("light");
    }
    try {
      localStorage.setItem(MARKETING_STORAGE_KEY, theme);
    } catch {
      // ignore
    }
  }, [theme]);

  const setTheme = useCallback((t: Theme) => setThemeState(t), []);
  const toggleTheme = useCallback(
    () => setThemeState((prev) => (prev === "dark" ? "light" : "dark")),
    []
  );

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
