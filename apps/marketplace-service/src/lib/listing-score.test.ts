import { describe, it, expect } from "vitest";
import { computeOptimizationScore, MARKETPLACE_GUIDELINES, type ListingInput } from "./listing-score";

function makeListing(overrides?: Partial<ListingInput>): ListingInput {
  return {
    title: "Premium Wireless Bluetooth Headphones with Active Noise Cancellation and 40-Hour Battery Life",
    description: "A".repeat(600),
    bulletPoints: ["Feature 1", "Feature 2", "Feature 3", "Feature 4", "Feature 5"],
    searchTerms: ["headphones", "wireless", "bluetooth", "noise cancellation", "premium", "audio", "music", "bass", "over-ear", "anc"],
    images: ["img1.jpg", "img2.jpg", "img3.jpg", "img4.jpg", "img5.jpg"],
    ...overrides,
  };
}

describe("computeOptimizationScore", () => {
  describe("well-optimized listing", () => {
    it("scores high for a complete listing", () => {
      const result = computeOptimizationScore(makeListing(), "noon");
      expect(result.score).toBeGreaterThanOrEqual(80);
      expect(result.notes.issues).toHaveLength(0);
    });

    it("capped at 100", () => {
      const result = computeOptimizationScore(makeListing({ bulletPoints: Array(10).fill("x") }), "noon");
      expect(result.score).toBeLessThanOrEqual(100);
    });
  });

  describe("title scoring", () => {
    it("flags short titles", () => {
      const result = computeOptimizationScore(makeListing({ title: "Short" }), "noon");
      expect(result.notes.issues).toContain("Title is short — aim for 60+ characters with keywords");
      expect(result.notes.titleScore).toBeLessThan(25);
    });

    it("flags titles exceeding marketplace limit", () => {
      const result = computeOptimizationScore(makeListing({ title: "X".repeat(250) }), "noon");
      expect(result.notes.issues.some((i) => i.includes("Title exceeds"))).toBe(true);
    });
  });

  describe("description scoring", () => {
    it("flags short descriptions", () => {
      const result = computeOptimizationScore(makeListing({ description: "Short desc" }), "noon");
      expect(result.notes.issues).toContain("Description under 500 chars — expand with benefits and features");
    });

    it("gives max score for 500+ char descriptions", () => {
      const result = computeOptimizationScore(makeListing({ description: "X".repeat(500) }), "noon");
      expect(result.notes.descScore).toBe(25);
    });
  });

  describe("bullet points scoring", () => {
    it("flags fewer than 3 bullets", () => {
      const result = computeOptimizationScore(makeListing({ bulletPoints: ["one", "two"] }), "noon");
      expect(result.notes.issues).toContain("Add at least 3 bullet points highlighting key features");
    });

    it("gives max score when meeting marketplace guideline count", () => {
      const guide = MARKETPLACE_GUIDELINES.noon;
      const result = computeOptimizationScore(
        makeListing({ bulletPoints: Array(guide.maxBullets).fill("bullet") }),
        "noon"
      );
      expect(result.notes.bulletScore).toBe(20);
    });
  });

  describe("search terms scoring", () => {
    it("flags too few search terms", () => {
      const result = computeOptimizationScore(makeListing({ searchTerms: ["one"] }), "noon");
      expect(result.notes.issues).toContain("Add more search terms for better discoverability");
    });

    it("gives max score for 10+ terms", () => {
      const result = computeOptimizationScore(makeListing({ searchTerms: Array(12).fill("term") }), "noon");
      expect(result.notes.keywordScore).toBe(15);
    });
  });

  describe("image scoring", () => {
    it("flags missing images", () => {
      const result = computeOptimizationScore(makeListing({ images: [] }), "noon");
      expect(result.notes.issues.some((i) => i.includes("Add more images"))).toBe(true);
      expect(result.notes.imageScore).toBe(0);
    });

    it("gives max score for 5+ images", () => {
      const result = computeOptimizationScore(makeListing(), "noon");
      expect(result.notes.imageScore).toBe(15);
    });
  });

  describe("marketplace fallback", () => {
    it("falls back to shopify guidelines for unknown marketplace", () => {
      const result = computeOptimizationScore(makeListing(), "unknown_marketplace");
      expect(result.score).toBeGreaterThan(0);
    });
  });

  describe("MARKETPLACE_GUIDELINES", () => {
    it("has guidelines for all supported marketplaces", () => {
      expect(MARKETPLACE_GUIDELINES).toHaveProperty("noon");
      expect(MARKETPLACE_GUIDELINES).toHaveProperty("amazon_ae");
      expect(MARKETPLACE_GUIDELINES).toHaveProperty("amazon_in");
      expect(MARKETPLACE_GUIDELINES).toHaveProperty("flipkart");
      expect(MARKETPLACE_GUIDELINES).toHaveProperty("shopify");
      expect(MARKETPLACE_GUIDELINES).toHaveProperty("daraz_pk");
      expect(MARKETPLACE_GUIDELINES).toHaveProperty("daraz_bd");
      expect(MARKETPLACE_GUIDELINES).toHaveProperty("evaly_bd");
    });

    it("PK/BD marketplaces have correct constraints", () => {
      expect(MARKETPLACE_GUIDELINES.daraz_pk.maxBullets).toBe(8);
      expect(MARKETPLACE_GUIDELINES.daraz_bd.maxBullets).toBe(8);
      expect(MARKETPLACE_GUIDELINES.evaly_bd.titleMaxLen).toBe(200);
      expect(MARKETPLACE_GUIDELINES.evaly_bd.maxBullets).toBe(6);
    });

    it("each guideline has valid max values", () => {
      for (const [, guide] of Object.entries(MARKETPLACE_GUIDELINES)) {
        expect(guide.titleMaxLen).toBeGreaterThan(0);
        expect(guide.descMaxLen).toBeGreaterThan(0);
        expect(guide.maxBullets).toBeGreaterThan(0);
      }
    });
  });
});
