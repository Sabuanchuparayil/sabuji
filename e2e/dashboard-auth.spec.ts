import { test, expect } from "@playwright/test";

/**
 * Optional full login → dashboard flow. Enable in CI by setting repository secrets:
 *   E2E_USER_EMAIL, E2E_USER_PASSWORD
 * and pass them into the Playwright step env (see .github/workflows/ci.yml).
 */
const email = process.env.E2E_USER_EMAIL?.trim();
const password = process.env.E2E_USER_PASSWORD?.trim();

test.describe("dashboard (optional credentials)", () => {
  test.skip(!email || !password, "Set E2E_USER_EMAIL and E2E_USER_PASSWORD to run this flow");

  test("credentials login reaches dashboard shell", async ({ page }) => {
    await page.goto("/auth/login");
    await expect(page.getByRole("heading", { name: /partner sign in/i })).toBeVisible();

    await page.getByLabel("Email").fill(email!);
    await page.locator('input[type="password"]').fill(password!);
    await page.getByRole("button", { name: /sign in/i }).click();

    await expect(page).toHaveURL(/\/dashboard/, { timeout: 60_000 });
    await expect(page.locator("body")).toBeVisible();
  });
});
