import { describe, expect, it } from "vitest";
import { classifyPublishError, formatTaggedPublishError, stripPublishErrorPrefix } from "./publish-error-classifier";

describe("publish-error-classifier", () => {
  it("classifies rate limits and Graph 429 wording", () => {
    expect(classifyPublishError("Meta photo publish failed: 429 {\"error\"")).toBe("RATE_LIMIT");
    expect(classifyPublishError("Instagram rate limited, skipping")).toBe("RATE_LIMIT");
  });

  it("classifies auth / oauth errors", () => {
    expect(classifyPublishError("OAuthException: Invalid OAuth access token.")).toBe("AUTH");
    expect(classifyPublishError("permission denied")).toBe("AUTH");
    expect(classifyPublishError("(#200) Permissions error instagram")).toBe("AUTH");
  });

  it("does not compound tags", () => {
    const tagged = "[RATE_LIMIT] Meta 429 ";
    expect(stripPublishErrorPrefix(tagged)).toContain("429");
    expect(formatTaggedPublishError("RATE_LIMIT", tagged)).toBe("[RATE_LIMIT] Meta 429");
  });
});
