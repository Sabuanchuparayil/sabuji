import { getServiceBaseUrl } from "@/lib/env";

const DEFAULT_FROM = "Sabuji — The Digital Pulse Glob <noreply@sabuji.com>";

export type EmailBranding = {
  resendKey: string | null;
  from: string;
  brand: string;
};

/** Resolve Resend + branding for server-side emails (platform DB → env). */
export async function resolveEmailBranding(): Promise<EmailBranding> {
  const fallback: EmailBranding = {
    resendKey: process.env.RESEND_API_KEY?.trim() ?? null,
    from: process.env.EMAIL_FROM?.trim() || DEFAULT_FROM,
    brand: "Sabuji",
  };

  let platformUrl: string;
  try {
    platformUrl = getServiceBaseUrl("platform");
  } catch {
    return fallback;
  }

  try {
    const token = process.env.INTERNAL_SERVICE_TOKEN;
    const headers: Record<string, string> = {};
    if (token) headers["x-internal-token"] = token;
    const res = await fetch(
      `${platformUrl.replace(/\/$/, "")}/internal/settings/RESEND_API_KEY,EMAIL_FROM,PLATFORM_NAME`,
      { headers, signal: AbortSignal.timeout(4000) }
    );
    if (!res.ok) return fallback;
    const data = (await res.json()) as Record<string, string | null>;
    return {
      resendKey: data.RESEND_API_KEY?.trim() || fallback.resendKey,
      from: data.EMAIL_FROM?.trim() || fallback.from,
      brand: data.PLATFORM_NAME?.trim() || fallback.brand,
    };
  } catch {
    return fallback;
  }
}
