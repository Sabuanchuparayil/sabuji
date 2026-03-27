import { test, expect } from "@playwright/test";

test.describe("public smoke", () => {
  test("home page loads with primary navigation", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("link", { name: "Sign in", exact: true })).toBeVisible({ timeout: 30_000 });
    await expect(page.getByRole("link", { name: "Get started free" })).toBeVisible();
  });

  test("auth login page loads", async ({ page }) => {
    await page.goto("/auth/login");
    await expect(page.locator("body")).toBeVisible();
  });
});
