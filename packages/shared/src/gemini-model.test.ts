import { describe, expect, it } from "vitest";
import { DEFAULT_GEMINI_API_MODEL, normalizeGeminiModelId } from "./gemini-model";

describe("normalizeGeminiModelId", () => {
  it("maps retired 1.5 Flash id to current Flash", () => {
    expect(normalizeGeminiModelId("gemini-1.5-flash")).toBe("gemini-2.5-flash");
  });

  it("maps retired 1.5 Pro id to current Pro", () => {
    expect(normalizeGeminiModelId("gemini-1.5-pro")).toBe("gemini-2.5-pro");
  });

  it("passes through already-current ids", () => {
    expect(normalizeGeminiModelId("gemini-2.5-flash")).toBe("gemini-2.5-flash");
    expect(normalizeGeminiModelId("gemini-2.5-pro")).toBe("gemini-2.5-pro");
  });

  it("maps deprecated 2.0 Flash to 2.5 Flash", () => {
    expect(normalizeGeminiModelId("gemini-2.0-flash")).toBe("gemini-2.5-flash");
  });

  it("defaults empty string", () => {
    expect(normalizeGeminiModelId("")).toBe(DEFAULT_GEMINI_API_MODEL);
    expect(normalizeGeminiModelId("   ")).toBe(DEFAULT_GEMINI_API_MODEL);
  });
});
