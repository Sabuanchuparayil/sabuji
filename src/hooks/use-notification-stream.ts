"use client";

import { useEffect, useRef, useCallback } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "@/lib/query-client";

const MIN_RETRY_MS = 5_000;
const MAX_RETRY_MS = 60_000;

/**
 * Subscribes to the SSE notification stream (/api/notifications/stream).
 * On `unread` events, invalidates the notification-unread query so the
 * NotificationBell updates in real time.
 *
 * Handles Railway HTTP/2 protocol errors with exponential backoff.
 */
export function useNotificationStream() {
  const qc = useQueryClient();
  const esRef = useRef<EventSource | null>(null);
  const retryRef = useRef<ReturnType<typeof setTimeout>>();
  const backoffRef = useRef(MIN_RETRY_MS);

  const connect = useCallback(() => {
    if (typeof window === "undefined") return;
    try {
      const es = new EventSource("/api/notifications/stream");
      esRef.current = es;

      es.onopen = () => {
        backoffRef.current = MIN_RETRY_MS;
      };

      es.addEventListener("unread", () => {
        qc.invalidateQueries({ queryKey: queryKeys.notificationUnread() });
      });

      es.onerror = () => {
        es.close();
        esRef.current = null;
        const delay = backoffRef.current;
        backoffRef.current = Math.min(delay * 2, MAX_RETRY_MS);
        retryRef.current = setTimeout(connect, delay);
      };
    } catch {
      const delay = backoffRef.current;
      backoffRef.current = Math.min(delay * 2, MAX_RETRY_MS);
      retryRef.current = setTimeout(connect, delay);
    }
  }, [qc]);

  useEffect(() => {
    connect();
    return () => {
      esRef.current?.close();
      esRef.current = null;
      clearTimeout(retryRef.current);
    };
  }, [connect]);
}
