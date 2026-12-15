import { test, expect } from "@playwright/test";

test.describe("public smoke", () => {
  test("home page loads with primary navigation", async ({ page }) => {
    await page.goto("/");
    const nav = page.getByRole("navigation").first();
    await expect(nav.getByRole("link", { name: "Sign in", exact: true }).first()).toBeVisible({ timeout: 30_000 });
    await expect(nav.getByRole("link", { name: /Start free/ }).first()).toBeVisible();
  });

  test("auth login page loads", async ({ page }) => {
    await page.goto("/auth/login");
    await expect(page.locator("body")).toBeVisible();
  });
});
