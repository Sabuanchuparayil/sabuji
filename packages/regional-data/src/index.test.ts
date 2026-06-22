import { describe, it, expect } from "vitest";
import {
  getMarketData,
  getCalendarEntries,
  getIndustryBenchmark,
  getLanguageConfig,
  normalizeLanguageCode,
  isRtlLanguage,
  getLanguagesForMarket,
  buildContentPromptPrefix,
  buildCulturalCalendarForYear,
  MARKETS,
  LANGUAGES,
  RTL_LANGUAGES,
  CULTURAL_CALENDAR_SEED,
  INDUSTRY_BENCHMARKS,
} from "./index";

describe("regional-data", () => {
  describe("MARKETS", () => {
    it("contains expected market codes", () => {
      expect(MARKETS).toHaveProperty("UAE");
      expect(MARKETS).toHaveProperty("INDIA");
      expect(MARKETS).toHaveProperty("KSA");
    });

    it("each market has required fields", () => {
      for (const market of Object.values(MARKETS)) {
        expect(market.name).toBeTruthy();
        expect(market.currency).toBeTruthy();
        expect(market.languages).toBeInstanceOf(Array);
        expect(market.languages.length).toBeGreaterThan(0);
        expect(market.platforms).toBeDefined();
        expect(Object.keys(market.platforms).length).toBeGreaterThan(0);
        expect(market.regulatory).toBeDefined();
      }
    });
  });

  describe("getMarketData", () => {
    it("returns data for valid market", () => {
      const data = getMarketData("UAE");
      expect(data).not.toBeNull();
      expect(data?.name).toBe("United Arab Emirates");
    });

    it("returns null for unknown market", () => {
      expect(getMarketData("XX")).toBeNull();
    });

    it("is case-insensitive", () => {
      expect(getMarketData("uae")).not.toBeNull();
      expect(getMarketData("india")).not.toBeNull();
    });
  });

  describe("getCalendarEntries", () => {
    it("returns 40+ entries for the current year without filters", () => {
      const entries = getCalendarEntries();
      expect(entries.length).toBeGreaterThanOrEqual(40);
      expect(entries.length).toBe(CULTURAL_CALENDAR_SEED.length);
    });

    it("filters by market", () => {
      const entries = getCalendarEntries({ market: "INDIA" });
      expect(entries.length).toBeGreaterThan(0);
      for (const e of entries) {
        expect(e.markets).toContain("INDIA");
      }
    });

    it("filters by year via calendar instance id", () => {
      const entries = getCalendarEntries({ year: 2026 });
      expect(entries.length).toBeGreaterThan(0);
      for (const e of entries) {
        expect(e.id.endsWith("-2026")).toBe(true);
      }
    });
  });

  describe("shopping event dates", () => {
    it("places Black Friday on the Friday after Thanksgiving", () => {
      const bf = buildCulturalCalendarForYear(2026).find((e) => e.id === "black-friday-2026");
      expect(bf?.date).toBe("2026-11-27");
    });

    it("places Cyber Monday on the Monday after Black Friday", () => {
      const cm = buildCulturalCalendarForYear(2026).find((e) => e.id === "cyber-monday-2026");
      expect(cm?.date).toBe("2026-11-30");
    });

    it("places White Friday one week before Black Friday", () => {
      const wf = buildCulturalCalendarForYear(2026).find((e) => e.id === "white-friday-2026");
      expect(wf?.date).toBe("2026-11-20");
    });
  });

  describe("getIndustryBenchmark", () => {
    it("returns benchmark for known market+industry", () => {
      const b = getIndustryBenchmark("PAKISTAN", "ecommerce");
      expect(b).toBeDefined();
      expect(b.medianPresenceScore).toBeGreaterThan(0);
      expect(b.topPerformerScore).toBeGreaterThan(b.medianPresenceScore);
    });

    it("returns fallback for unknown market+industry", () => {
      const b = getIndustryBenchmark("XX", "unknown_industry");
      expect(b).toBeDefined();
      expect(b.medianPresenceScore).toBeGreaterThan(0);
    });
  });

  describe("LANGUAGES", () => {
    it("contains expected language codes", () => {
      expect(LANGUAGES).toHaveProperty("en");
      expect(LANGUAGES).toHaveProperty("ar");
      expect(LANGUAGES).toHaveProperty("hi");
      expect(LANGUAGES).toHaveProperty("ur");
    });

    it("each language has required fields", () => {
      for (const [code, lang] of Object.entries(LANGUAGES)) {
        expect(lang.name).toBeTruthy();
        expect(lang.nativeName).toBeTruthy();
        expect(lang.script).toBeTruthy();
        expect(["ltr", "rtl"]).toContain(lang.direction);
        expect(lang.fontStack).toBeTruthy();
        expect(lang.markets).toBeInstanceOf(Array);
        expect(lang.aiPromptPolicy).toBeDefined();
      }
    });
  });

  describe("getLanguageConfig", () => {
    it("returns config for valid code", () => {
      const config = getLanguageConfig("ar");
      expect(config).not.toBeNull();
      expect(config?.direction).toBe("rtl");
    });

    it("returns null for unknown code", () => {
      expect(getLanguageConfig("zz")).toBeNull();
    });
  });

  describe("normalizeLanguageCode", () => {
    it("fixes common English typo from discovery", () => {
      expect(normalizeLanguageCode("Rnglish")).toBe("en");
    });

    it("maps full language name to code", () => {
      expect(normalizeLanguageCode("English")).toBe("en");
      expect(normalizeLanguageCode("Arabic")).toBe("ar");
    });
  });

  describe("isRtlLanguage", () => {
    it("returns true for Arabic", () => expect(isRtlLanguage("ar")).toBe(true));
    it("returns true for Urdu", () => expect(isRtlLanguage("ur")).toBe(true));
    it("returns false for English", () => expect(isRtlLanguage("en")).toBe(false));
    it("returns false for Hindi", () => expect(isRtlLanguage("hi")).toBe(false));
  });

  describe("RTL_LANGUAGES", () => {
    it("is a non-empty array", () => {
      expect(RTL_LANGUAGES.length).toBeGreaterThan(0);
    });

    it("contains only rtl languages", () => {
      for (const lang of RTL_LANGUAGES) {
        expect(isRtlLanguage(lang)).toBe(true);
      }
    });
  });

  describe("getLanguagesForMarket", () => {
    it("returns languages for UAE", () => {
      const langs = getLanguagesForMarket("UAE");
      expect(langs.length).toBeGreaterThan(0);
      const codes = langs.map((l) => l.name);
      expect(codes.some((n) => n.toLowerCase().includes("arabic") || n.toLowerCase().includes("english"))).toBe(true);
    });

    it("returns empty for unknown market", () => {
      expect(getLanguagesForMarket("ZZ")).toEqual([]);
    });
  });

  describe("buildContentPromptPrefix", () => {
    it("returns a non-empty string for valid language", () => {
      const prefix = buildContentPromptPrefix("ar");
      expect(prefix.length).toBeGreaterThan(0);
      expect(prefix.toLowerCase()).toContain("arabic");
    });

    it("returns empty for unknown language", () => {
      const prefix = buildContentPromptPrefix("zz");
      expect(prefix).toBe("");
    });

    it("incorporates brand voice DNA when provided", () => {
      const prefix = buildContentPromptPrefix("en", {
        toneAttributes: ["playful"],
        vocabulary: { preferred: ["joy"], avoid: ["boring"] },
      });
      expect(prefix).toContain("Brand tone attributes");
      expect(prefix).toContain("Preferred vocabulary");
    });
  });
});
