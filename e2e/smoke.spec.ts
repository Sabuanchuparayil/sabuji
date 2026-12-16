import { test, expect } from "@playwright/test";

test.describe("public smoke", () => {
  test("home page loads with primary navigation", async ({ page }) => {
    await page.goto("/");
    const nav = page.getByRole("navigation").first();
    const signIn = nav.locator("summary", { hasText: "Sign in" });
    await expect(signIn).toBeVisible({ timeout: 30_000 });
    await expect(nav.getByRole("link", { name: /Start free/ }).first()).toBeVisible();
    await signIn.click();
    await expect(nav.locator('a[href="/auth/login"]').first()).toBeVisible();
  });

  test("auth login page loads", async ({ page }) => {
    await page.goto("/auth/login");
    await expect(page.locator("body")).toBeVisible();
  });
});
