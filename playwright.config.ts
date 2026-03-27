import { defineConfig, devices } from "@playwright/test";

const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? "http://127.0.0.1:3000";

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: process.env.CI ? "github" : "list",
  use: {
    baseURL,
    trace: "on-first-retry",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command:
      process.env.CI === "true"
        ? "pnpm exec next start -H 127.0.0.1 -p 3000"
        : "pnpm exec next dev -H 127.0.0.1 -p 3000",
    url: baseURL,
    timeout: 180_000,
    reuseExistingServer: process.env.CI !== "true",
    stdout: "pipe",
    stderr: "pipe",
    env: {
      ...(process.env.CI === "true" ? { E2E_MOCK_PLANS: "1" } : {}),
    },
  },
});
