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

export function MarketingThemeProvider({
  children,
  defaultTheme = "dark",
  storageKey = "sabuji_theme",
}: {
  children: React.ReactNode;
  defaultTheme?: Theme;
  storageKey?: string;
}) {
  const [theme, setThemeState] = useState<Theme>(defaultTheme);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(storageKey) as Theme | null;
      const legacy = localStorage.getItem("sabuji-theme") as Theme | null;
      const resolved = saved === "light" || saved === "dark" ? saved : legacy;
      if (resolved === "light" || resolved === "dark") {
        setThemeState(resolved);
      }
    } catch {
      // localStorage unavailable
    }
  }, [storageKey]);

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
      localStorage.setItem(storageKey, theme);
    } catch {
      // ignore
    }
  }, [theme, storageKey]);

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
