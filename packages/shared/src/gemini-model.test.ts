import { describe, expect, it } from "vitest";
import { DEFAULT_GEMINI_API_MODEL, normalizeGeminiModelId } from "./gemini-model";

describe("normalizeGeminiModelId", () => {
  it("passes through stable 1.5 Flash", () => {
    expect(normalizeGeminiModelId("gemini-1.5-flash")).toBe("gemini-1.5-flash");
  });

  it("passes through stable 1.5 Pro", () => {
    expect(normalizeGeminiModelId("gemini-1.5-pro")).toBe("gemini-1.5-pro");
  });

  it("maps non-existent 2.5 models to stable equivalents", () => {
    expect(normalizeGeminiModelId("gemini-2.5-flash")).toBe("gemini-1.5-flash");
    expect(normalizeGeminiModelId("gemini-2.5-pro")).toBe("gemini-1.5-pro");
  });

  it("passes through 2.0 Flash experimental", () => {
    expect(normalizeGeminiModelId("gemini-2.0-flash-exp")).toBe("gemini-2.0-flash-exp");
  });

  it("defaults empty string", () => {
    expect(normalizeGeminiModelId("")).toBe(DEFAULT_GEMINI_API_MODEL);
    expect(normalizeGeminiModelId("   ")).toBe(DEFAULT_GEMINI_API_MODEL);
  });
});
