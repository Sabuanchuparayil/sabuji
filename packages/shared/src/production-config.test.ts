import { describe, expect, it, beforeEach, afterEach } from "vitest";
import { validateProductionConfig } from "./production-config";

describe("validateProductionConfig", () => {
  const originalEnv = process.env;

  beforeEach(() => {
    process.env = { ...originalEnv, NODE_ENV: "production" };
  });

  afterEach(() => {
    process.env = originalEnv;
  });

  it("skips validation outside production", () => {
    process.env.NODE_ENV = "development";
    expect(validateProductionConfig("bff").ok).toBe(true);
  });

  it("requires core secrets in production", () => {
    delete process.env.JWT_SECRET;
    delete process.env.INTERNAL_SERVICE_TOKEN;
    delete process.env.ENCRYPTION_KEY;
    delete process.env.ENCRYPTION_SALT;
    const result = validateProductionConfig("auth");
    expect(result.ok).toBe(false);
    expect(result.errors).toContain("JWT_SECRET");
  });

  function setSocialCore() {
    process.env.JWT_SECRET = "x".repeat(32);
    process.env.INTERNAL_SERVICE_TOKEN = "token";
    process.env.ENCRYPTION_KEY = "a".repeat(64);
    process.env.ENCRYPTION_SALT = "salt";
    process.env.SOCIAL_DATABASE_URL = "postgresql://localhost/social";
    delete process.env.REDIS_URL;
  }

  it("warns (degraded mode) when social service has no REDIS_URL", () => {
    setSocialCore();
    delete process.env.REDIS_REQUIRED;
    const result = validateProductionConfig("social");
    expect(result.ok).toBe(true);
    expect(result.warnings).toContain("REDIS_URL");
  });

  it("rejects malformed values that would fail at runtime", () => {
    setSocialCore();
    process.env.ENCRYPTION_KEY = "short";
    process.env.SOCIAL_DATABASE_URL = "mysql://db/social";
    const result = validateProductionConfig("social");
    expect(result.ok).toBe(false);
    expect(result.errors).toEqual([]);
    expect(result.invalid).toEqual([
      "ENCRYPTION_KEY: must be at least 32 chars (64 hex recommended)",
      "SOCIAL_DATABASE_URL: must be a postgres:// or postgresql:// URL",
    ]);
  });

  it("rejects localhost and unparseable service URLs for the BFF", () => {
    setSocialCore();
    process.env.NEXTAUTH_URL = "https://app.sabuji.com";
    process.env.NEXTAUTH_SECRET = "secret";
    process.env.AUTH_SERVICE_URL = "http://localhost:4001";
    process.env.PLATFORM_SERVICE_URL = "not a url";
    process.env.CLIENTS_SERVICE_URL = "http://clients.railway.internal:4003";
    process.env.SOCIAL_SERVICE_URL = "https://social.up.railway.app";
    const result = validateProductionConfig("bff");
    expect(result.ok).toBe(false);
    expect(result.invalid).toEqual([
      "AUTH_SERVICE_URL: must not point at localhost in production",
      "PLATFORM_SERVICE_URL: not a valid URL",
    ]);
  });

  it("requires REDIS_URL for social service when REDIS_REQUIRED=true", () => {
    setSocialCore();
    process.env.REDIS_REQUIRED = "true";
    const result = validateProductionConfig("social");
    expect(result.ok).toBe(false);
    expect(result.errors).toContain("REDIS_URL");
  });
});
