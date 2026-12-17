import { afterEach, describe, expect, it } from "vitest";
import { encodeAdConnectState, parseAdConnectState } from "./ad-platform-oauth";

describe("ad connect state", () => {
  const previous = process.env.ENCRYPTION_KEY;
  afterEach(() => {
    if (previous === undefined) delete process.env.ENCRYPTION_KEY;
    else process.env.ENCRYPTION_KEY = previous;
  });

  it("round-trips a signed client and agency", () => {
    process.env.ENCRYPTION_KEY = "test-key";
    const state = encodeAdConnectState({ clientId: "client-1", agencyId: "agency-1" });
    expect(parseAdConnectState(state)).toEqual({ clientId: "client-1", agencyId: "agency-1" });
  });

  it("rejects a state whose payload was swapped", () => {
    process.env.ENCRYPTION_KEY = "test-key";
    const state = encodeAdConnectState({ clientId: "client-1", agencyId: "agency-1" });
    const swapped = Buffer.from(JSON.stringify({ clientId: "other", agencyId: "agency-1" })).toString("base64url");
    const sig = state.slice(state.lastIndexOf(".") + 1);
    expect(parseAdConnectState(`${swapped}.${sig}`)).toBeNull();
  });
});
