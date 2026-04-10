"use client";

import { useEffect, useRef, useCallback } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "@/lib/query-client";

/**
 * Subscribes to the SSE notification stream (/api/notifications/stream).
 * On `unread` events, invalidates the notification-unread query so the
 * NotificationBell updates in real time.
 */
export function useNotificationStream() {
  const qc = useQueryClient();
  const esRef = useRef<EventSource | null>(null);
  const retryRef = useRef<ReturnType<typeof setTimeout>>();

  const connect = useCallback(() => {
    if (typeof window === "undefined") return;
    try {
      const es = new EventSource("/api/notifications/stream");
      esRef.current = es;

      es.addEventListener("unread", () => {
        qc.invalidateQueries({ queryKey: queryKeys.notificationUnread() });
      });

      es.onerror = () => {
        es.close();
        esRef.current = null;
        retryRef.current = setTimeout(connect, 15_000);
      };
    } catch {
      retryRef.current = setTimeout(connect, 15_000);
    }
  }, [qc]);

  useEffect(() => {
    connect();
    return () => {
      esRef.current?.close();
      clearTimeout(retryRef.current);
    };
  }, [connect]);
}
