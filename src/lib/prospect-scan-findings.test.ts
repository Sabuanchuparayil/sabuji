import { describe, expect, it } from "vitest";
import { parseScanFindings } from "./prospect-scan-findings";

describe("parseScanFindings", () => {
  it("returns stored site-specific findings", () => {
    expect(
      parseScanFindings({ seoScore: 10, quickWins: ["Add an h1 to acme.com", 3, ""], strengths: ["Has og:image"] }),
    ).toEqual({ quickWins: ["Add an h1 to acme.com"], strengths: ["Has og:image"] });
  });

  it("falls back to score tips for scans saved before findings existed", () => {
    const f = parseScanFindings({ seoScore: 40, socialCoverage: 90, brandCompleteness: 20 });
    expect(f.quickWins).toHaveLength(2);
    expect(f.strengths).toEqual([]);
  });

  it("handles missing breakdowns", () => {
    expect(parseScanFindings(null)).toEqual({ quickWins: [], strengths: [] });
    expect(parseScanFindings("x")).toEqual({ quickWins: [], strengths: [] });
  });
});
