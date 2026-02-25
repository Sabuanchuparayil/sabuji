import { describe, it, expect, beforeAll } from "vitest";

beforeAll(() => {
  process.env.ENCRYPTION_KEY = "a".repeat(32);
});

import { encrypt, decrypt, looksEncrypted } from "@sabuji/shared";

describe("encryption", () => {
  it("round-trips a simple string", () => {
    const original = "my-secret-access-token";
    const encrypted = encrypt(original);
    expect(encrypted).not.toBe(original);
    expect(decrypt(encrypted)).toBe(original);
  });

  it("round-trips an empty string", () => {
    const encrypted = encrypt("");
    expect(decrypt(encrypted)).toBe("");
  });

  it("round-trips unicode", () => {
    const original = "token-with-unicode-\u00e9\u00e8\u00ea";
    expect(decrypt(encrypt(original))).toBe(original);
  });

  it("produces different ciphertext each time (random IV)", () => {
    const plain = "same-plaintext";
    const enc1 = encrypt(plain);
    const enc2 = encrypt(plain);
    expect(enc1).not.toBe(enc2);
    expect(decrypt(enc1)).toBe(plain);
    expect(decrypt(enc2)).toBe(plain);
  });

  it("throws on invalid ciphertext", () => {
    expect(() => decrypt("not-valid-base64!!!")).toThrow();
  });

  it("throws on truncated ciphertext", () => {
    expect(() => decrypt(Buffer.from("short").toString("base64"))).toThrow();
  });
});

describe("looksEncrypted", () => {
  it("returns true for encrypted values", () => {
    const encrypted = encrypt("test");
    expect(looksEncrypted(encrypted)).toBe(true);
  });

  it("returns false for plain strings", () => {
    expect(looksEncrypted("plain-text-token")).toBe(false);
  });

  it("returns false for short base64", () => {
    expect(looksEncrypted(Buffer.from("hi").toString("base64"))).toBe(false);
  });
});
