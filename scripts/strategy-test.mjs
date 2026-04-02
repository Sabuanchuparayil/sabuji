#!/usr/bin/env node
import { chromium } from "playwright";

const BASE = process.env.BASE_URL || process.env.TEST_BASE_URL;
const EMAIL = process.env.TEST_EMAIL;
const PASSWORD = process.env.TEST_PASSWORD;
const BRAND_NAME = process.env.TEST_BRAND_NAME || "E2E Test Brand";
const SCREENSHOT_DIR = "test-screenshots";

if (!BASE?.trim() || !EMAIL?.trim() || !PASSWORD?.trim()) {
  console.error(
    "Missing required env: BASE_URL (or TEST_BASE_URL), TEST_EMAIL, TEST_PASSWORD (optional: TEST_BRAND_NAME)."
  );
  process.exit(1);
}

const headed = process.argv.includes("--headed") || true;

async function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function run() {
  console.log("=== Strategy Generation Test ===");
  console.log(`Target: ${BASE}`);
  console.log(`Brand: ${BRAND_NAME}\n`);

  const browser = await chromium.launch({
    headless: !headed,
    slowMo: 200,
  });
  const context = await browser.newContext({
    viewport: { width: 1400, height: 900 },
  });
  context.setDefaultTimeout(15000);
  const page = await context.newPage();

  async function screenshot(name) {
    try {
      await page.screenshot({ path: `${SCREENSHOT_DIR}/${name}`, timeout: 5000 });
    } catch {
      console.log(`  (screenshot ${name} skipped — timeout)`);
    }
  }

  try {
    console.log("[1] Navigating to login page...");
    await page.goto(`${BASE}/auth/login`, { waitUntil: "domcontentloaded", timeout: 30000 });
    await sleep(2000);
    await screenshot("strategy-01-login.png");

    console.log("[1] Filling login credentials...");
    await page.locator('input[type="email"], input[name="email"]').fill(EMAIL);
    await page.locator('input[type="password"]').fill(PASSWORD);
    await screenshot("strategy-02-login-filled.png");

    console.log("[1] Submitting login...");
    await page.locator('button[type="submit"]').click();
    await page.waitForURL(/dashboard/, { timeout: 15000 });
    console.log("[1] Logged in successfully!");
    await screenshot("strategy-03-dashboard.png");

    console.log("[2] Navigating to brands list...");
    await page.goto(`${BASE}/dashboard/clients`, { waitUntil: "domcontentloaded", timeout: 15000 });
    await sleep(3000);
    await screenshot("strategy-04-brands-list.png");

    console.log(`[2] Looking for brand: "${BRAND_NAME}"...`);
    await page.waitForTimeout(3000);

    const brandLink = await page.evaluate((brandName) => {
      const headings = document.querySelectorAll("h2");
      for (const h of headings) {
        if (h.textContent && h.textContent.toLowerCase().includes(brandName.toLowerCase())) {
          let el = h.parentElement;
          while (el) {
            const link = el.querySelector('a[href*="/dashboard/"]');
            if (link && link.href.match(/\/dashboard\/[a-z0-9]/)) {
              return link.getAttribute("href");
            }
            el = el.parentElement;
          }
        }
      }
      return null;
    }, BRAND_NAME);

    if (!brandLink) {
      const allH2 = await page.locator("h2").allTextContents();
      console.log("[2] Available brands:", allH2.filter((t) => t.length > 2).join(", "));
      throw new Error(`Brand "${BRAND_NAME}" not found in brand list`);
    }

    console.log(`[2] Found brand link: ${brandLink}. Navigating to Strategy section...`);
    await page.goto(`${BASE}${brandLink}?section=strategy`, { waitUntil: "domcontentloaded", timeout: 15000 });
    await sleep(5000);

    await page.evaluate(() => {
      document.querySelectorAll(".driver-overlay, .driver-popover, .driver-popover-tip").forEach((el) => el.remove());
    });
    await sleep(500);

    const brandUrl = page.url();
    console.log(`[2] On brand detail page: ${brandUrl}`);
    await screenshot("strategy-05-brand-detail.png");

    console.log("[3] Ensuring Strategy Plan tab is active...");
    const planTab = page.locator('button:has-text("Strategy Plan")');
    if (await planTab.isVisible({ timeout: 3000 }).catch(() => false)) {
      await planTab.click({ force: true });
      await sleep(2000);
    }
    await screenshot("strategy-06-strategy-tab.png");

    const hasStrategy = await page.locator("text=Strategy active").isVisible({ timeout: 3000 }).catch(() => false);
    const hasStrategyTitle = await page
      .locator(".text-lg.font-semibold, h2")
      .filter({ hasText: /Strategy|Growth/ })
      .isVisible({ timeout: 2000 })
      .catch(() => false);

    if (hasStrategy || hasStrategyTitle) {
      console.log("[4] Strategy already exists!");
      await screenshot("strategy-07-existing-strategy.png");

      const regenBtn = page.locator('button:has-text("Regenerate"), button:has-text("Re-generate")');
      if (await regenBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
        console.log("[4] Clicking regenerate to re-generate strategy with Gemini...");
        await regenBtn.click({ force: true });
      } else {
        const genBtn = page.locator('button:has-text("Generate strategy")');
        if (await genBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
          console.log("[4] Clicking 'Generate strategy'...");
          await genBtn.click({ force: true });
        } else {
          console.log("[4] Strategy exists and is complete.");
          console.log("=== Test Complete (Strategy already present) ===");
          await browser.close();
          return;
        }
      }
    } else {
      console.log("[4] No strategy found. Looking for Generate button...");

      const planTabInner = page.locator('button:has-text("Strategy Plan")');
      if (await planTabInner.isVisible({ timeout: 2000 }).catch(() => false)) {
        await planTabInner.click({ force: true });
        await sleep(1000);
      }

      const generateBtn = page.locator('button:has-text("Generate strategy")');
      if (await generateBtn.isVisible({ timeout: 5000 }).catch(() => false)) {
        console.log("[4] Clicking 'Generate strategy'...");
        await generateBtn.click({ force: true });
      } else {
        const discoveryLink = page.locator('a:has-text("Start 90-day discovery"), a:has-text("Run discovery")');
        if (await discoveryLink.isVisible({ timeout: 3000 }).catch(() => false)) {
          console.log("[4] Discovery needs to be run first.");
          await screenshot("strategy-07-needs-discovery.png");
          throw new Error("Discovery must be completed before generating strategy");
        }
        throw new Error("Cannot find 'Generate strategy' button");
      }
    }

    console.log("[5] Strategy generation started. Waiting up to 3 minutes...");
    await screenshot("strategy-08-generating.png");

    const maxWait = 180000;
    const pollInterval = 5000;
    let elapsed = 0;
    let succeeded = false;

    while (elapsed < maxWait) {
      await sleep(pollInterval);
      elapsed += pollInterval;

      const strategyTitleVisible = await page
        .locator('[class*="strategyTitle"], h2, h3')
        .filter({ hasText: /Growth Strategy|Marketing Strategy|Strategy Plan|Executive Summary/i })
        .isVisible({ timeout: 1000 })
        .catch(() => false);

      const executiveSummary = await page
        .locator("text=Executive Summary, text=Content Themes, text=Key Milestones, text=Implementation")
        .first()
        .isVisible({ timeout: 1000 })
        .catch(() => false);

      if (strategyTitleVisible || executiveSummary) {
        console.log(`[5] Strategy generated successfully! (took ~${elapsed / 1000}s)`);
        succeeded = true;
        break;
      }

      const errorBanner = await page
        .locator(".bg-amber-50, .bg-rose-50, .bg-red-50")
        .filter({ hasText: /failed|error|insufficient|credits/i })
        .isVisible({ timeout: 1000 })
        .catch(() => false);

      if (errorBanner) {
        const errorText = await page.locator(".bg-amber-50, .bg-rose-50, .bg-red-50").first().textContent();
        console.error(`[5] Strategy generation FAILED: ${errorText}`);
        await screenshot("strategy-09-error.png");
        throw new Error(`Strategy generation failed: ${errorText}`);
      }

      const genBtnBack = await page.locator('button:has-text("Generate strategy")').isVisible({ timeout: 500 }).catch(() => false);
      const stillGenerating = await page.locator("text=Generating your 90-day strategy").isVisible({ timeout: 500 }).catch(() => false);

      if (genBtnBack && !stillGenerating) {
        console.log("[5] Generate button reappeared - generation may have failed.");
        const toastError = await page.locator('[data-sonner-toast][data-type="error"]').textContent().catch(() => null);
        if (toastError) console.error(`[5] Toast error: ${toastError}`);
        await screenshot("strategy-09-failed.png");
        throw new Error("Strategy generation appears to have failed silently");
      }

      console.log(`[5] Still generating... (${elapsed / 1000}s elapsed)`);
      if (elapsed % 15000 === 0) await screenshot(`strategy-09-waiting-${Math.floor(elapsed / 1000)}s.png`);
    }

    if (!succeeded) {
      console.error("[5] Strategy generation timed out after 3 minutes");
      await screenshot("strategy-09-timeout.png");
      throw new Error("Strategy generation timed out");
    }

    console.log("[6] Taking screenshots of generated strategy...");
    await screenshot("strategy-10-result-top.png");
    await page.evaluate(() => window.scrollBy(0, 600));
    await sleep(500);
    await screenshot("strategy-11-result-mid.png");
    await page.evaluate(() => window.scrollBy(0, 600));
    await sleep(500);
    await screenshot("strategy-12-result-bottom.png");

    console.log("\n=== Strategy Generation Test PASSED ===");
    console.log("Screenshots saved in test-screenshots/strategy-*.png");
  } catch (err) {
    console.error("\n=== Test FAILED ===");
    console.error(err instanceof Error ? err.message : err);
    await screenshot("strategy-FAIL.png");
  } finally {
    await browser.close();
  }
}

run().catch(console.error);
