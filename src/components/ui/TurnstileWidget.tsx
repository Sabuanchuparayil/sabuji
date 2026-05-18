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
 * Turnstile widget (Managed mode). Container must stay visible when a challenge
 * appears — do NOT wrap with sr-only or overflow:hidden.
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
      size: "normal",
      execution: "execute",
      callback: (token: string) => {
        // #region agent log
        fetch("http://127.0.0.1:7883/ingest/031de23c-3efa-475c-b982-0a85a9551b26", {
          method: "POST",
          headers: { "Content-Type": "application/json", "X-Debug-Session-Id": "071f74" },
          body: JSON.stringify({
            sessionId: "071f74",
            hypothesisId: "E",
            location: "TurnstileWidget.tsx:callback",
            message: "turnstile token issued",
            data: { tokenLen: token?.length ?? 0 },
            timestamp: Date.now(),
          }),
        }).catch(() => {});
        // #endregion
        pendingRef.current?.resolve(token);
        pendingRef.current = null;
      },
      "error-callback": (errorCode: string) => {
        // #region agent log
        fetch("http://127.0.0.1:7883/ingest/031de23c-3efa-475c-b982-0a85a9551b26", {
          method: "POST",
          headers: { "Content-Type": "application/json", "X-Debug-Session-Id": "071f74" },
          body: JSON.stringify({
            sessionId: "071f74",
            hypothesisId: "E",
            location: "TurnstileWidget.tsx:error-callback",
            message: "turnstile challenge error",
            data: { errorCode },
            timestamp: Date.now(),
          }),
        }).catch(() => {});
        // #endregion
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
