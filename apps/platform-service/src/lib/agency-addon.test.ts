import { describe, it, expect } from "vitest";
import { agencyAddonColumnForParam } from "./agency-addon";

describe("agencyAddonColumnForParam", () => {
  it("maps known add-on params to Agency columns", () => {
    expect(agencyAddonColumnForParam("seo_tools")).toBe("seoToolsAddOn");
    expect(agencyAddonColumnForParam("google_integration")).toBe("googleIntegrationAddOn");
    expect(agencyAddonColumnForParam("client_portal")).toBe("clientPortalAddOn");
  });

  it("returns null for unknown params", () => {
    expect(agencyAddonColumnForParam("unknown")).toBeNull();
    expect(agencyAddonColumnForParam("")).toBeNull();
  });
});
