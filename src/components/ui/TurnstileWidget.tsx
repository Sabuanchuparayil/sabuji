"use client";

import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef } from "react";

declare global {
  interface Window {
    turnstile?: {
      render: (container: HTMLElement, options: Record<string, unknown>) => string;
      execute: (widgetId: string) => void;
      remove: (widgetId: string) => void;
      reset: (widgetId: string) => void;
    };
  }
}

export type TurnstileWidgetHandle = {
  /** Returns empty string when Turnstile is not configured (dev). */
  execute: () => Promise<string>;
};

type Props = {
  className?: string;
};

/**
 * Turnstile widget with interaction-only appearance. The container must be
 * visible in the DOM so that Cloudflare can display an interactive challenge
 * when needed — do NOT wrap it with sr-only or overflow:hidden.
 */
export const TurnstileWidget = forwardRef<TurnstileWidgetHandle, Props>(function TurnstileWidget({ className }, ref) {
  const containerRef = useRef<HTMLDivElement>(null);
  const widgetIdRef = useRef<string | null>(null);
  const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim() ?? "";
  const pendingRef = useRef<{ resolve: (t: string) => void; reject: (e: Error) => void } | null>(null);

  const tryRender = useCallback(() => {
    if (!siteKey || !containerRef.current || widgetIdRef.current || !window.turnstile) return;
    widgetIdRef.current = window.turnstile.render(containerRef.current, {
      sitekey: siteKey,
      size: "flexible",
      appearance: "interaction-only",
      execution: "execute",
      callback: (token: string) => {
        pendingRef.current?.resolve(token);
        pendingRef.current = null;
      },
      "error-callback": (errorCode: string) => {
        console.warn("[Turnstile] challenge error:", errorCode);
        pendingRef.current?.reject(new Error(`Security check failed (code: ${errorCode}). Please try again.`));
        pendingRef.current = null;
      },
      "expired-callback": () => {
        if (widgetIdRef.current && window.turnstile) {
          window.turnstile.reset(widgetIdRef.current);
        }
      },
    });
  }, [siteKey]);

  useEffect(() => {
    if (!siteKey) return;

    const loadAndRender = () => tryRender();

    if (window.turnstile) {
      loadAndRender();
      return () => {
        if (widgetIdRef.current && window.turnstile) {
          window.turnstile.remove(widgetIdRef.current);
          widgetIdRef.current = null;
        }
      };
    }

    let script = document.querySelector<HTMLScriptElement>('script[src*="challenges.cloudflare.com/turnstile/v0/api.js"]');
    if (!script) {
      script = document.createElement("script");
      script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
      script.async = true;
      script.onload = loadAndRender;
      document.head.appendChild(script);
    } else {
      script.addEventListener("load", loadAndRender, { once: true });
      if (window.turnstile) loadAndRender();
    }

    return () => {
      if (widgetIdRef.current && window.turnstile) {
        window.turnstile.remove(widgetIdRef.current);
        widgetIdRef.current = null;
      }
    };
  }, [siteKey, tryRender]);

  useImperativeHandle(
    ref,
    () => ({
      execute: () => {
        if (!siteKey) return Promise.resolve("");
        if (widgetIdRef.current && window.turnstile) {
          window.turnstile.reset(widgetIdRef.current);
        }
        return new Promise((resolve, reject) => {
          if (!window.turnstile || !widgetIdRef.current) {
            reject(new Error("Turnstile is not ready yet. Please try again."));
            return;
          }
          pendingRef.current = { resolve, reject };
          try {
            window.turnstile.execute(widgetIdRef.current);
          } catch (e) {
            pendingRef.current = null;
            reject(e instanceof Error ? e : new Error("Turnstile execute failed"));
          }
        });
      },
    }),
    [siteKey]
  );

  if (!siteKey) return null;
  return <div ref={containerRef} className={className} />;
});
