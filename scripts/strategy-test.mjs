#!/usr/bin/env node
import { chromium } from "playwright";
import { appendFileSync } from "fs";
import { join } from "path";

// #region agent log
const DEBUG_INGEST = "http://127.0.0.1:7301/ingest/031de23c-3efa-475c-b982-0a85a9551b26";
const SID = "1f3147";
const LOG_PATH = join(process.cwd(), ".cursor", "debug-1f3147.log");
function debugLog(location, message, data, hypothesisId) {
  const payload = { sessionId: SID, location, message, data: data || {}, hypothesisId, timestamp: Date.now() };
  fetch(DEBUG_INGEST, { method: "POST", headers: { "Content-Type": "application/json", "X-Debug-Session-Id": SID }, body: JSON.stringify(payload) }).catch(() => {});
  try { appendFileSync(LOG_PATH, JSON.stringify(payload) + "\n"); } catch (_) {}
}
// #endregion

const BASE = "https://sabuji.up.railway.app";
const EMAIL = "seeglobcare@gmail.com";
const PASSWORD = "Admin@1234";
const BRAND_NAME = "seeglob services LLP";
const SCREENSHOT_DIR = "test-screenshots";

const headed = process.argv.includes("--headed") || true;

async function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function run() {
  // #region agent log
  debugLog("strategy-test.mjs:run", "Strategy test started", { base: BASE, brand: BRAND_NAME }, "H0");
  // #endregion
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

  // Helper: screenshot with short timeout, non-blocking
  async function screenshot(name) {
    try {
      await page.screenshot({ path: `${SCREENSHOT_DIR}/${name}`, timeout: 5000 });
    } catch {
      console.log(`  (screenshot ${name} skipped — timeout)`);
    }
  }

  try {
    // Step 1: Login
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

    // Step 2: Navigate to Brands list and find the brand
    console.log("[2] Navigating to brands list...");
    await page.goto(`${BASE}/dashboard/clients`, { waitUntil: "domcontentloaded", timeout: 15000 });
    await sleep(3000);
    await screenshot("strategy-04-brands-list.png");

    // Find the brand card and navigate to it
    console.log(`[2] Looking for brand: "${BRAND_NAME}"...`);
    await page.waitForTimeout(3000);

    // Brand cards have an invisible <a> overlay with href="/dashboard/{clientId}"
    // Find the link inside a card that contains our brand name in an h2
    const brandLink = await page.evaluate((brandName) => {
      const headings = document.querySelectorAll("h2");
      for (const h of headings) {
        if (h.textContent && h.textContent.toLowerCase().includes(brandName.toLowerCase())) {
          // Walk up to find the card container, then find the link inside it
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
      console.log("[2] Available brands:", allH2.filter(t => t.length > 2).join(", "));
      throw new Error(`Brand "${BRAND_NAME}" not found in brand list`);
    }

    console.log(`[2] Found brand link: ${brandLink}. Navigating to Strategy section...`);
    // Navigate directly to the brand detail page with strategy section pre-selected
    await page.goto(`${BASE}${brandLink}?section=strategy`, { waitUntil: "domcontentloaded", timeout: 15000 });
    await sleep(5000);
    
    // Dismiss any tour/onboarding overlay (driver.js)
    await page.evaluate(() => {
      document.querySelectorAll('.driver-overlay, .driver-popover, .driver-popover-tip').forEach(el => el.remove());
    });
    await sleep(500);

    const brandUrl = page.url();
    console.log(`[2] On brand detail page: ${brandUrl}`);
    await screenshot("strategy-05-brand-detail.png");

    // Ensure Strategy Plan sub-tab is active
    console.log("[3] Ensuring Strategy Plan tab is active...");
    const planTab = page.locator('button:has-text("Strategy Plan")');
    if (await planTab.isVisible({ timeout: 3000 }).catch(() => false)) {
      await planTab.click({ force: true });
      await sleep(2000);
    }
    await screenshot("strategy-06-strategy-tab.png");

    // Step 4: Check if strategy already exists
    const hasStrategy = await page.locator('text=Strategy active').isVisible({ timeout: 3000 }).catch(() => false);
    const hasStrategyTitle = await page.locator('.text-lg.font-semibold, h2').filter({ hasText: /Strategy|Growth/ }).isVisible({ timeout: 2000 }).catch(() => false);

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
          // #region agent log
          debugLog("strategy-test.mjs:alreadyExists", "Strategy already present", {}, "H1");
          // #endregion
          console.log("[4] Strategy exists and is complete.");
          console.log("=== Test Complete (Strategy already present) ===");
          await browser.close();
          return;
        }
      }
    } else {
      console.log("[4] No strategy found. Looking for Generate button...");

      const planTab = page.locator('button:has-text("Strategy Plan")');
      if (await planTab.isVisible({ timeout: 2000 }).catch(() => false)) {
        await planTab.click({ force: true });
        await sleep(1000);
      }

      const generateBtn = page.locator('button:has-text("Generate strategy")');
      if (await generateBtn.isVisible({ timeout: 5000 }).catch(() => false)) {
        // #region agent log
        debugLog("strategy-test.mjs:generate", "Clicking Generate strategy", {}, "H1");
        // #endregion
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

    // Step 5: Wait for strategy generation (up to 3 minutes)
    console.log("[5] Strategy generation started. Waiting up to 3 minutes...");
    await screenshot("strategy-08-generating.png");

    const maxWait = 180000;
    const pollInterval = 5000;
    let elapsed = 0;
    let succeeded = false;

    while (elapsed < maxWait) {
      await sleep(pollInterval);
      elapsed += pollInterval;

      const strategyTitleVisible = await page.locator('[class*="strategyTitle"], h2, h3')
        .filter({ hasText: /Growth Strategy|Marketing Strategy|Strategy Plan|Executive Summary/i })
        .isVisible({ timeout: 1000 })
        .catch(() => false);

      const executiveSummary = await page.locator('text=Executive Summary, text=Content Themes, text=Key Milestones, text=Implementation')
        .first()
        .isVisible({ timeout: 1000 })
        .catch(() => false);

      if (strategyTitleVisible || executiveSummary) {
        // #region agent log
        debugLog("strategy-test.mjs:success", "Strategy generated successfully", { elapsedSec: elapsed / 1000 }, "H1");
        // #endregion
        console.log(`[5] Strategy generated successfully! (took ~${elapsed / 1000}s)`);
        succeeded = true;
        break;
      }

      const errorBanner = await page.locator('.bg-amber-50, .bg-rose-50, .bg-red-50')
        .filter({ hasText: /failed|error|insufficient|credits/i })
        .isVisible({ timeout: 1000 })
        .catch(() => false);

      if (errorBanner) {
        const errorText = await page.locator('.bg-amber-50, .bg-rose-50, .bg-red-50').first().textContent();
        // #region agent log
        debugLog("strategy-test.mjs:errorBanner", "Strategy generation failed (error banner)", { errorSnippet: (errorText || "").slice(0, 120) }, "H2");
        // #endregion
        console.error(`[5] Strategy generation FAILED: ${errorText}`);
        await screenshot("strategy-09-error.png");
        throw new Error(`Strategy generation failed: ${errorText}`);
      }

      const genBtnBack = await page.locator('button:has-text("Generate strategy")').isVisible({ timeout: 500 }).catch(() => false);
      const stillGenerating = await page.locator('text=Generating your 90-day strategy').isVisible({ timeout: 500 }).catch(() => false);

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

    // Step 6: Screenshot the generated strategy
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
    // #region agent log
    debugLog("strategy-test.mjs:catch", "Test failed", { message: (err && err.message) ? String(err.message).slice(0, 200) : "unknown" }, "H2");
    // #endregion
    console.error("\n=== Test FAILED ===");
    console.error(err.message);
    await screenshot("strategy-FAIL.png");
  } finally {
    await browser.close();
  }
}

run().catch(console.error);
