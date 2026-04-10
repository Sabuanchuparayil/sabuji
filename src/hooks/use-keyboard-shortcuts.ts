"use client";

import { useEffect, useRef } from "react";

export interface Shortcut {
  keys: string;
  description: string;
  action: () => void;
  scope?: string;
}

/**
 * Registers multi-key shortcuts (e.g. "gd", "gb") that fire when
 * the user types the sequence within 1 s outside of text inputs.
 */
export function useKeyboardShortcuts(shortcuts: Shortcut[]) {
  const bufferRef = useRef("");
  const timerRef = useRef<ReturnType<typeof setTimeout>>();

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement).tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if ((e.target as HTMLElement).isContentEditable) return;

      clearTimeout(timerRef.current);
      bufferRef.current += e.key;

      const match = shortcuts.find((s) => s.keys === bufferRef.current);
      if (match) {
        e.preventDefault();
        match.action();
        bufferRef.current = "";
        return;
      }

      const hasPartial = shortcuts.some((s) =>
        s.keys.startsWith(bufferRef.current),
      );
      if (!hasPartial) {
        bufferRef.current = "";
        return;
      }

      timerRef.current = setTimeout(() => {
        bufferRef.current = "";
      }, 1000);
    };

    document.addEventListener("keydown", handler);
    return () => {
      document.removeEventListener("keydown", handler);
      clearTimeout(timerRef.current);
    };
  }, [shortcuts]);
}
