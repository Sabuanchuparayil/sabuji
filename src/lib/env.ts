/**
 * Production-safe env access. No hardcoded fallbacks for production.
 */
function isProduction(): boolean {
  return process.env.NODE_ENV === "production";
}

export function getBaseUrl(): string {
  const url = process.env.NEXTAUTH_URL;
  if (url && url.trim() !== "") return url.trim().replace(/\/$/, "");
  const vercel = process.env.VERCEL_URL;
  if (vercel && vercel.trim() !== "") return `https://${vercel.trim().replace(/\/$/, "")}`;
  if (isProduction()) throw new Error("NEXTAUTH_URL or VERCEL_URL must be set in production");
  return "http://localhost:3000";
}

export type ServiceName = "auth" | "platform" | "clients" | "social" | "intelligence" | "marketplace";

const SERVICE_ENV_KEYS: Record<ServiceName, string> = {
  auth: "AUTH_SERVICE_URL",
  platform: "PLATFORM_SERVICE_URL",
  clients: "CLIENTS_SERVICE_URL",
  social: "SOCIAL_SERVICE_URL",
  intelligence: "INTELLIGENCE_SERVICE_URL",
  marketplace: "MARKETPLACE_SERVICE_URL",
};

const DEV_DEFAULTS: Record<ServiceName, string> = {
  auth: "http://localhost:4001",
  platform: "http://localhost:4002",
  clients: "http://localhost:4003",
  social: "http://localhost:4004",
  intelligence: "http://localhost:4007",
  marketplace: "http://localhost:4008",
};

export function getServiceBaseUrl(service: ServiceName): string {
  const key = SERVICE_ENV_KEYS[service];
  const v = process.env[key];
  if (isProduction()) {
    if (!v || !v.trim() || v.includes("localhost")) {
      throw new Error(`${key} must be set to a non-localhost URL in production`);
    }
    return v.trim().replace(/\/$/, "");
  }
  return (v && v.trim()) || DEV_DEFAULTS[service];
}
