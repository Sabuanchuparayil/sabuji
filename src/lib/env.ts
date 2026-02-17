/**
 * Production-safe env access. No hardcoded fallbacks for production.
 */

function isProduction(): boolean {
  return process.env.NODE_ENV === "production";
}

export function getBaseUrl(): string {
  const url = process.env.NEXTAUTH_URL;
  if (!url || url.trim() === "") {
    if (isProduction()) {
      throw new Error("NEXTAUTH_URL must be set in production");
    }
    return "http://localhost:3000";
  }
  return url.trim().replace(/\/$/, "");
}
