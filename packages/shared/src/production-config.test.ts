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

  it("requires REDIS_URL for social service in production", () => {
    process.env.JWT_SECRET = "x".repeat(32);
    process.env.INTERNAL_SERVICE_TOKEN = "token";
    process.env.ENCRYPTION_KEY = "a".repeat(64);
    process.env.ENCRYPTION_SALT = "salt";
    process.env.SOCIAL_DATABASE_URL = "postgresql://localhost/social";
    delete process.env.REDIS_URL;
    const result = validateProductionConfig("social");
    expect(result.ok).toBe(false);
    expect(result.errors).toContain("REDIS_URL");
  });
});
