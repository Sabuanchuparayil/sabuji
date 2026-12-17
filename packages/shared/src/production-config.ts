export type ServiceScope = "bff" | "auth" | "platform" | "clients" | "social" | "intelligence";

export const SERVICE_SCOPES: readonly ServiceScope[] = ["bff", "auth", "platform", "clients", "social", "intelligence"];

export type ProductionConfigResult = {
  ok: boolean;
  /** Required variables that are missing. */
  errors: string[];
  /** Present but malformed values (`NAME: reason`); these also fail `ok`. */
  invalid: string[];
  /** Recommended variables that are missing or weak. */
  warnings: string[];
};

type Checks = { errors: string[]; invalid: string[]; warnings: string[] };

function value(name: string): string | undefined {
  const v = process.env[name]?.trim();
  return v ? v : undefined;
}

function req(name: string, errors: string[]): void {
  if (!value(name)) errors.push(name);
}

function warnIfMissing(name: string, warnings: string[]): void {
  if (!value(name)) warnings.push(name);
}

function reqServiceUrl(name: string, c: Checks): void {
  const v = value(name);
  if (!v) {
    c.errors.push(name);
    return;
  }
  let url: URL;
  try {
    url = new URL(v);
  } catch {
    c.invalid.push(`${name}: not a valid URL`);
    return;
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    c.invalid.push(`${name}: must use http or https`);
  } else if (url.hostname === "localhost" || url.hostname === "127.0.0.1") {
    c.invalid.push(`${name}: must not point at localhost in production`);
  }
}

function reqDatabaseUrl(name: string, c: Checks): void {
  const v = value(name);
  if (!v) {
    c.errors.push(name);
    return;
  }
  if (!/^postgres(ql)?:\/\//.test(v)) c.invalid.push(`${name}: must be a postgres:// or postgresql:// URL`);
}

function checkSecrets(c: Checks): void {
  req("JWT_SECRET", c.errors);
  req("INTERNAL_SERVICE_TOKEN", c.errors);
  req("ENCRYPTION_KEY", c.errors);
  req("ENCRYPTION_SALT", c.errors);

  const jwt = value("JWT_SECRET");
  if (jwt && jwt.length < 32) c.warnings.push("JWT_SECRET: shorter than 32 chars");

  const key = value("ENCRYPTION_KEY");
  if (key && key.length < 32) c.invalid.push("ENCRYPTION_KEY: must be at least 32 chars (64 hex recommended)");

  const internal = value("INTERNAL_SERVICE_TOKEN");
  if (internal && internal.length < 16) c.warnings.push("INTERNAL_SERVICE_TOKEN: shorter than 16 chars");
}

/** Validate required production env vars per service. Dev/staging skips checks. */
export function validateProductionConfig(scope: ServiceScope): ProductionConfigResult {
  if (process.env.NODE_ENV !== "production") {
    return { ok: true, errors: [], invalid: [], warnings: [] };
  }

  const c: Checks = { errors: [], invalid: [], warnings: [] };
  checkSecrets(c);

  switch (scope) {
    case "bff":
      reqServiceUrl("NEXTAUTH_URL", c);
      req("NEXTAUTH_SECRET", c.errors);
      reqServiceUrl("AUTH_SERVICE_URL", c);
      reqServiceUrl("PLATFORM_SERVICE_URL", c);
      reqServiceUrl("CLIENTS_SERVICE_URL", c);
      reqServiceUrl("SOCIAL_SERVICE_URL", c);
      warnIfMissing("CRON_SECRET", c.warnings);
      warnIfMissing("UPSTASH_REDIS_REST_URL", c.warnings);
      warnIfMissing("UPSTASH_REDIS_REST_TOKEN", c.warnings);
      break;
    case "auth":
      reqDatabaseUrl("AUTH_DATABASE_URL", c);
      reqServiceUrl("PLATFORM_SERVICE_URL", c);
      break;
    case "platform":
      reqDatabaseUrl("PLATFORM_DATABASE_URL", c);
      break;
    case "clients":
      reqDatabaseUrl("CLIENTS_DATABASE_URL", c);
      reqServiceUrl("PLATFORM_SERVICE_URL", c);
      warnIfMissing("REDIS_URL", c.warnings);
      break;
    case "social":
      reqDatabaseUrl("SOCIAL_DATABASE_URL", c);
      // Without Redis the service runs jobs in-process (degraded, single node).
      if (process.env.REDIS_REQUIRED === "true") req("REDIS_URL", c.errors);
      else warnIfMissing("REDIS_URL", c.warnings);
      warnIfMissing("GOOGLE_ADS_DEVELOPER_TOKEN", c.warnings);
      warnIfMissing("TIKTOK_ADS_APP_ID", c.warnings);
      warnIfMissing("TIKTOK_ADS_SECRET", c.warnings);
      break;
    case "intelligence":
      reqServiceUrl("PLATFORM_SERVICE_URL", c);
      break;
  }

  return { ok: c.errors.length === 0 && c.invalid.length === 0, ...c };
}

/** Log warnings; exit process when required vars are missing or malformed in production. */
export function assertProductionConfig(scope: ServiceScope, logger?: { error: (obj: object, msg: string) => void; warn: (obj: object, msg: string) => void }): void {
  const result = validateProductionConfig(scope);
  const log = logger ?? console;

  for (const w of result.warnings) {
    if ("warn" in log && typeof log.warn === "function") {
      log.warn({ scope, variable: w }, "production_config_warning");
    } else {
      console.warn(`[production-config] ${scope}: recommended env var missing: ${w}`);
    }
  }

  if (!result.ok) {
    const payload = { scope, missing: result.errors, invalid: result.invalid };
    if ("error" in log && typeof log.error === "function") {
      log.error(payload, "production_config_fatal");
    } else {
      console.error(
        `[production-config] ${scope}: missing: ${result.errors.join(", ") || "none"}; invalid: ${result.invalid.join("; ") || "none"}`
      );
    }
    process.exit(1);
  }
}
