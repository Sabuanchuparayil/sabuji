/**
 * Normalize user-supplied image URLs for display on HTTPS pages.
 * Mixed content: `http://` images on an `https://` page trigger warnings; the browser may upgrade them,
 * but storing/displaying `https://` avoids the noise when the origin supports TLS.
 */
export function normalizeExternalImageUrlForDisplay(url: string | null | undefined): string {
  const t = url?.trim() ?? "";
  if (!t) return "";
  if (t.startsWith("/") || t.startsWith("data:") || t.startsWith("blob:")) return t;
  try {
    const u = new URL(t);
    if (u.protocol !== "http:") return t;
    const host = u.hostname.toLowerCase();
    if (host === "localhost" || host === "127.0.0.1" || host.endsWith(".local")) return t;
    u.protocol = "https:";
    return u.href;
  } catch {
    return t;
  }
}
