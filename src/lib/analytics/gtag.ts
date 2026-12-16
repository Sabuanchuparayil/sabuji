/** Google Analytics 4 conversion events for GTM funnel tracking. */

export const GA_MEASUREMENT_ID = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID?.trim() ?? "";

export type GtagEventName =
  | "pulse_check_start"
  | "pulse_check_complete"
  | "registration_complete"
  | "demo_request"
  | "paid_conversion"
  | "referral_link_click"
  | "pulse_scan_audience";

declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void;
    dataLayer?: unknown[];
  }
}

export function isGaEnabled(): boolean {
  return GA_MEASUREMENT_ID.length > 0 && typeof window !== "undefined";
}

export function gtagEvent(
  name: GtagEventName,
  params?: Record<string, string | number | boolean | undefined>,
): void {
  if (!isGaEnabled() || typeof window.gtag !== "function") return;
  const clean: Record<string, string | number | boolean> = {};
  if (params) {
    for (const [k, v] of Object.entries(params)) {
      if (v !== undefined && v !== "") clean[k] = v;
    }
  }
  window.gtag("event", name, clean);
}
