import { describe, expect, it } from "vitest";
import { EMPTY, recommend } from "./product-chooser";

describe("recommend", () => {
  it("waits until the questions for the chosen path are answered", () => {
    expect(recommend(EMPTY)).toBeNull();
    expect(recommend({ ...EMPTY, who: "own", focus: "leads" })).toBeNull();
    expect(recommend({ ...EMPTY, who: "clients", clientBrands: "2-5" })).toBeNull();
  });

  it("sends a single business to the plan that matches its focus", () => {
    const rec = recommend({ ...EMPTY, who: "own", focus: "leads", ownBrands: "1" });
    expect(rec?.product).toBe("business");
    expect(rec?.plan).toBe("Scale");
    expect(rec?.href).toContain("app.sabujipro.com/signup");
    expect(rec?.href).toContain("plan=scale");
  });

  it("never recommends a business plan with fewer brands than the visitor has", () => {
    expect(recommend({ ...EMPTY, who: "own", focus: "posting", ownBrands: "2" })?.plan).toBe("Scale");
    expect(recommend({ ...EMPTY, who: "own", focus: "posting", ownBrands: "3" })?.plan).toBe("Pro");
  });

  it("moves four or more own brands to the agency product", () => {
    const rec = recommend({ ...EMPTY, who: "own", focus: "posting", ownBrands: "4+" });
    expect(rec?.product).toBe("agency");
    expect(rec?.plan).toBe("Solo");
  });

  it("sizes agency plans by client roster and white-label", () => {
    const base = { ...EMPTY, who: "clients" as const, whiteLabel: false };
    expect(recommend({ ...base, clientBrands: "1" })?.plan).toBe("Launch");
    expect(recommend({ ...base, clientBrands: "2-5" })?.plan).toBe("Solo");
    expect(recommend({ ...base, clientBrands: "6-10" })?.plan).toBe("Team");
    expect(recommend({ ...base, clientBrands: "11+" })?.plan).toBe("Enterprise");
    expect(recommend({ ...base, clientBrands: "1", whiteLabel: true })?.plan).toBe("Enterprise");
  });

  it("treats people who run both as agencies", () => {
    const rec = recommend({ ...EMPTY, who: "both", clientBrands: "2-5", whiteLabel: false });
    expect(rec?.product).toBe("agency");
  });
});
