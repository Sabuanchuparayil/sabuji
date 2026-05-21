import { describe, expect, it } from "vitest";
import { DEFAULT_GEMINI_API_MODEL, normalizeGeminiModelId } from "./gemini-model";

describe("normalizeGeminiModelId", () => {
  it("passes through stable 2.5 Flash", () => {
    expect(normalizeGeminiModelId("gemini-2.5-flash")).toBe("gemini-2.5-flash");
  });

  it("passes through stable 2.5 Pro", () => {
    expect(normalizeGeminiModelId("gemini-2.5-pro")).toBe("gemini-2.5-pro");
  });

  it("upgrades legacy 1.5 aliases to 2.5", () => {
    expect(normalizeGeminiModelId("gemini-1.5-flash-8b")).toBe("gemini-2.5-flash");
    expect(normalizeGeminiModelId("gemini-1.5-flash-latest")).toBe("gemini-2.5-flash");
    expect(normalizeGeminiModelId("gemini-1.5-pro-latest")).toBe("gemini-2.5-pro");
  });

  it("passes through 2.0 Flash experimental", () => {
    expect(normalizeGeminiModelId("gemini-2.0-flash-exp")).toBe("gemini-2.0-flash-exp");
  });

  it("defaults empty string to 2.5 flash", () => {
    expect(normalizeGeminiModelId("")).toBe("gemini-2.5-flash");
    expect(normalizeGeminiModelId("   ")).toBe("gemini-2.5-flash");
  });
});
