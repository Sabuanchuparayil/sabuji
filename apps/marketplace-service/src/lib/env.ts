export function getServiceUrl(envKey: string, devDefault: string): string {
  const val = process.env[envKey]?.trim();
  if (val) return val;
  if (process.env.NODE_ENV === "production") {
    throw new Error(`${envKey} must be set in production`);
  }
  return devDefault;
}
