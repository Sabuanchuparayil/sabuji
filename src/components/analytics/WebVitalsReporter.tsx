"use client";

import { useEffect } from "react";
import { onCLS, onINP, onLCP, onFCP, onTTFB } from "web-vitals";

/**
 * Sends Core Web Vitals to the console in development. In production, forward to analytics here if needed.
 */
export function WebVitalsReporter() {
  useEffect(() => {
    const send = (metric: { name: string; value: number; id: string }) => {
      if (process.env.NODE_ENV === "development") {
        console.debug(`[web-vitals] ${metric.name}`, Math.round(metric.value * 100) / 100, metric.id);
      }
    };
    onCLS(send);
    onINP(send);
    onLCP(send);
    onFCP(send);
    onTTFB(send);
  }, []);
  return null;
}
