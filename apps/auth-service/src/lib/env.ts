/**
 * Production-safe env access. No localhost or placeholder fallbacks in production.
 */
const isProduction = () => process.env.NODE_ENV === "production";

export function getServiceUrl(envKey: string, devDefault: string): string {
  const v = process.env[envKey];
  if (isProduction()) {
    if (!v || !v.trim() || v.includes("localhost")) {
      throw new Error(`${envKey} must be set to a non-localhost URL in production`);
    }
    return v.trim().replace(/\/$/, "");
  }
  return (v && v.trim()) || devDefault;
}

export function getRequiredEnv(envKey: string, devDefault?: string): string {
  const v = process.env[envKey];
  if (isProduction()) {
    if (!v || !v.trim()) throw new Error(`${envKey} is required in production`);
    return v.trim();
  }
  if (v && v.trim()) return v.trim();
  if (devDefault !== undefined) return devDefault;
  throw new Error(`${envKey} is not set`);
}
