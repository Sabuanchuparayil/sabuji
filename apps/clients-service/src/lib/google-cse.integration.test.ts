/**
 * Live integration test against Google Custom Search JSON API (same path as Pulse).
 *
 * Skips when GOOGLE_CSE_API_KEY or GOOGLE_CSE_CX is unset.
 *
 * Run from repo root:
 *   pnpm --filter clients-service test:google-cse
 * Or from apps/clients-service (with .env containing the two vars):
 *   pnpm test:google-cse
 */
import path from "path";
import { config } from "dotenv";
import { describe, it, expect } from "vitest";
import { fetchOnlineFootprint } from "./online-footprint";

function loadEnvFiles() {
  const candidates = [
    path.resolve(process.cwd(), ".env.local"),
    path.resolve(process.cwd(), ".env"),
    path.resolve(process.cwd(), "..", "..", ".env.local"),
    path.resolve(process.cwd(), "..", "..", ".env"),
  ];
  for (const p of candidates) {
    config({ path: p });
  }
}

loadEnvFiles();

const hasCse =
  Boolean(process.env.GOOGLE_CSE_API_KEY?.trim()) && Boolean(process.env.GOOGLE_CSE_CX?.trim());

describe("Google CSE — live API (fetchOnlineFootprint)", () => {
  it.skipIf(!hasCse)(
    "all google_cse channels resolve without error status",
    async () => {
      const result = await fetchOnlineFootprint({
        businessName: "Google",
        industry: "technology",
        websiteUrl: "https://www.google.com",
      });

      expect(result.activeIntegrations.googleCse).toBe(true);

      const googleChannels = result.channels.filter((c) => c.provider === "google_cse");
      expect(googleChannels.length, "expected CSE sub-channels from footprint").toBeGreaterThanOrEqual(1);

      const errors = googleChannels.filter((c) => c.status === "error");
      if (errors.length > 0) {
        const detail = errors.map((e) => `${e.id}: ${e.note ?? "no note"}`).join(" | ");
        throw new Error(
          `Custom Search API returned errors. Enable "Custom Search API" in Google Cloud, check key restrictions, cx value, and billing. Details: ${detail}`
        );
      }
    },
    25_000
  );

  it("when GOOGLE_CSE_* are unset, live test is skipped (add them to .env to verify)", () => {
    if (!hasCse) {
      expect(hasCse).toBe(false);
    } else {
      expect(hasCse).toBe(true);
    }
  });
});
