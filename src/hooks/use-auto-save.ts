"use client";

import { useCallback, useEffect, useRef, useState } from "react";

interface UseAutoSaveOptions<T> {
  key: string;
  data: T;
  debounceMs?: number;
  enabled?: boolean;
}

const STALE_DAYS = 7;

export function useAutoSave<T>({
  key,
  data,
  debounceMs = 2000,
  enabled = true,
}: UseAutoSaveOptions<T>) {
  const [lastSaved, setLastSaved] = useState<Date | null>(null);
  const timeoutRef = useRef<ReturnType<typeof setTimeout>>();

  useEffect(() => {
    if (!enabled) return;
    clearTimeout(timeoutRef.current);
    timeoutRef.current = setTimeout(() => {
      try {
        localStorage.setItem(
          key,
          JSON.stringify({ data, savedAt: new Date().toISOString() }),
        );
        setLastSaved(new Date());
      } catch {
        /* quota exceeded */
      }
    }, debounceMs);
    return () => clearTimeout(timeoutRef.current);
  }, [key, data, debounceMs, enabled]);

  const loadDraft = useCallback((): T | null => {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as { data: T; savedAt?: string };
      if (parsed.savedAt) {
        const age =
          (Date.now() - new Date(parsed.savedAt).getTime()) /
          (1000 * 60 * 60 * 24);
        if (age > STALE_DAYS) {
          localStorage.removeItem(key);
          return null;
        }
      }
      return parsed.data;
    } catch {
      return null;
    }
  }, [key]);

  const clearDraft = useCallback(() => {
    localStorage.removeItem(key);
    setLastSaved(null);
  }, [key]);

  return { lastSaved, loadDraft, clearDraft };
}
