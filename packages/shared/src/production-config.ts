export type ServiceScope = "bff" | "auth" | "platform" | "clients" | "social" | "intelligence";

export type ProductionConfigResult = {
  ok: boolean;
  errors: string[];
  warnings: string[];
};

function req(name: string, errors: string[]): void {
  if (!process.env[name]?.trim()) errors.push(name);
}

function warnIfMissing(name: string, warnings: string[]): void {
  if (!process.env[name]?.trim()) warnings.push(name);
}

/** Validate required production env vars per service. Dev/staging skips checks. */
export function validateProductionConfig(scope: ServiceScope): ProductionConfigResult {
  if (process.env.NODE_ENV !== "production") {
    return { ok: true, errors: [], warnings: [] };
  }

  const errors: string[] = [];
  const warnings: string[] = [];

  req("JWT_SECRET", errors);
  req("INTERNAL_SERVICE_TOKEN", errors);
  req("ENCRYPTION_KEY", errors);
  req("ENCRYPTION_SALT", errors);

  switch (scope) {
    case "bff":
      req("NEXTAUTH_URL", errors);
      req("NEXTAUTH_SECRET", errors);
      req("AUTH_SERVICE_URL", errors);
      req("PLATFORM_SERVICE_URL", errors);
      req("CLIENTS_SERVICE_URL", errors);
      req("SOCIAL_SERVICE_URL", errors);
      warnIfMissing("UPSTASH_REDIS_REST_URL", warnings);
      warnIfMissing("UPSTASH_REDIS_REST_TOKEN", warnings);
      break;
    case "auth":
      req("AUTH_DATABASE_URL", errors);
      req("PLATFORM_SERVICE_URL", errors);
      break;
    case "platform":
      req("PLATFORM_DATABASE_URL", errors);
      break;
    case "clients":
      req("CLIENTS_DATABASE_URL", errors);
      req("PLATFORM_SERVICE_URL", errors);
      warnIfMissing("REDIS_URL", warnings);
      break;
    case "social":
      req("SOCIAL_DATABASE_URL", errors);
      req("REDIS_URL", errors);
      break;
    case "intelligence":
      req("PLATFORM_SERVICE_URL", errors);
      break;
  }

  return { ok: errors.length === 0, errors, warnings };
}

/** Log warnings; exit process when required vars are missing in production. */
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
    const payload = { scope, missing: result.errors };
    if ("error" in log && typeof log.error === "function") {
      log.error(payload, "production_config_fatal");
    } else {
      console.error(`[production-config] ${scope}: missing required env vars: ${result.errors.join(", ")}`);
    }
    process.exit(1);
  }
}
