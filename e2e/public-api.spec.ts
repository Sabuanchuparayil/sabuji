import { test, expect } from "@playwright/test";

test.describe("public API & static pages", () => {
  test("GET /health returns BFF ok", async ({ request }) => {
    const res = await request.get("/health");
    expect(res.ok()).toBeTruthy();
    const body = await res.json();
    expect(body).toMatchObject({ status: "ok", service: "bff" });
  });

  test("GET /api/plans returns JSON array (mocked in CI via E2E_MOCK_PLANS)", async ({ request }) => {
    const res = await request.get("/api/plans");
    expect(res.ok()).toBeTruthy();
    const body = await res.json();
    expect(Array.isArray(body)).toBeTruthy();
  });

  test("pricing page loads", async ({ page }) => {
    await page.goto("/pricing");
    await expect(page.getByRole("heading", { level: 1, name: /Plans/i })).toBeVisible({ timeout: 30_000 });
  });

  test("GET /api/auth/session returns user envelope", async ({ request }) => {
    const res = await request.get("/api/auth/session");
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body).toHaveProperty("user");
  });

  test("POST /api/billing/checkout-session rejects without partner session", async ({ request }) => {
    const res = await request.post("/api/billing/checkout-session", {
      data: {},
      headers: { Accept: "application/json" },
    });
    // 401 = no/invalid token; 403 = valid token but no agency (e.g. local JWT fixtures)
    expect([401, 403]).toContain(res.status());
  });
});
