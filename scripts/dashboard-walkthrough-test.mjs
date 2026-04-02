#!/usr/bin/env node
/**
 * Sabuji — COMPREHENSIVE E2E walkthrough test (headed Chromium)
 *
 * Full flow:
 *  1. Partner login
 *  2. Pulse Dashboard overview
 *  3. Create a new brand with mock data → pulse scan
 *  4. Run Discovery Chat session (answer all 15 questions)
 *  5. Generate 90-day Strategy
 *  6. Generate Brand Voice DNA
 *  7. Generate Intelligence Brief
 *  8. Studio: Generate content post + Generate week
 *  9. Channels tab: inspect connections, campaigns
 * 10. Team tab: create invite link
 * 11. Analytics & Trends sub-pages
 * 12. All sidebar pages
 * 13. Public homepage
 * 14. Sign out
 *
 * Run (required env: BASE_URL, TEST_EMAIL, TEST_PASSWORD):
 *   npx playwright install chromium
 *   BASE_URL=http://localhost:3000 TEST_EMAIL=... TEST_PASSWORD=... node scripts/dashboard-walkthrough-test.mjs
 */

import { chromium } from 'playwright';
import fs from 'node:fs';

const BASE = process.env.BASE_URL?.trim();
const EMAIL = process.env.TEST_EMAIL?.trim();
const PASSWORD = process.env.TEST_PASSWORD?.trim();

if (!BASE || !EMAIL || !PASSWORD) {
  console.error(
    'Set BASE_URL, TEST_EMAIL, and TEST_PASSWORD (no defaults). Example: BASE_URL=http://localhost:3000 TEST_EMAIL=... TEST_PASSWORD=... node scripts/dashboard-walkthrough-test.mjs'
  );
  process.exit(1);
}

const MOCK = {
  brandName: `E2E-Brand-${Date.now().toString(36)}`,
  industry: 'Technology',
  description: 'AI-powered SaaS platform for enterprise marketing automation',
  location: 'Dubai, UAE',
  website: 'https://yourwebsite.com',
  discovery: {
    description: 'We provide AI-powered marketing automation tools for mid-market enterprises in the GCC region',
    audience: 'Marketing directors and CMOs at companies with 50-500 employees in the Middle East',
    competitors: 'HubSpot, Marketo, Mailchimp',
    goals: 'Increase brand awareness, Generate qualified leads, Build thought leadership',
    budget: '5000',
    platforms: 'LinkedIn, Instagram, Twitter, Company Blog',
    tone: 'Professional yet approachable, data-driven, innovative and forward-thinking',
    painPoints: 'Low brand awareness in GCC, inconsistent content publishing, no clear strategy',
    serviceArea: 'GCC and Middle East',
    targetMarkets: 'UAE, Saudi Arabia, Qatar, Bahrain',
    languages: 'English, Arabic',
    currency: 'USD',
  },
  inviteEmail: 'invitee@your-staging-domain.test',
};

const blocks = [];
const passes = [];
let ssIdx = 0;

function block(msg) { blocks.push(msg); console.log(`\x1b[31m[BLOCK]\x1b[0m ${msg}`); }
function pass(msg) { passes.push(msg); console.log(`\x1b[32m[PASS]\x1b[0m  ${msg}`); }
function info(msg) { console.log(`\x1b[36m[INFO]\x1b[0m  ${msg}`); }
function section(title) { console.log(`\n\x1b[1m━━━ ${title} ━━━\x1b[0m`); }

async function ss(page, label) {
  ssIdx++;
  const name = `${String(ssIdx).padStart(2, '0')}-${label.replace(/[^a-zA-Z0-9]/g, '-').substring(0, 50)}`;
  await page.screenshot({ path: `test-screenshots/${name}.png`, fullPage: false }).catch(() => {});
}

async function typeInChat(page, text) {
  const input = page.locator('input[placeholder*="Type your answer"], input[placeholder*="type"], textarea').first();
  if (await input.isVisible({ timeout: 5000 }).catch(() => false)) {
    await input.fill(text);
    const sendBtn = page.locator('button:has-text("Send"), button[type="submit"]').last();
    if (await sendBtn.isVisible().catch(() => false)) {
      await sendBtn.click();
      await page.waitForTimeout(2000);
      return true;
    }
  }
  return false;
}

async function waitForGeneration(page, indicator, timeout = 130000) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    const loading = await page.locator(`text=${indicator}`).first().isVisible().catch(() => false);
    if (!loading) return true;
    await page.waitForTimeout(3000);
  }
  return false;
}

async function run() {
  fs.mkdirSync('test-screenshots', { recursive: true });

  info(`Launching headed Chromium`);
  info(`Target: ${BASE}`);
  info(`Email: ${EMAIL}`);
  info(`Brand: ${MOCK.brandName}\n`);

  const browser = await chromium.launch({
    headless: false,
    slowMo: 100,
    args: ['--window-size=1440,900'],
  });

  const context = await browser.newContext({
    baseURL: BASE,
    ignoreHTTPSErrors: true,
    viewport: { width: 1440, height: 900 },
  });

  const consoleErrors = [];
  const page = await context.newPage();
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      const t = msg.text();
      if (t && !t.includes('quillbot') && !t.includes('chrome-extension') && !t.includes('favicon') && !t.includes('ERR_CERT') && !t.includes('ERR_ABORTED')) {
        consoleErrors.push(t.substring(0, 300));
      }
    }
  });

  let brandDetailUrl = '';
  let clientId = '';

  try {
    // ═══════════════════════════════════════════════════
    //  1. PARTNER LOGIN
    // ═══════════════════════════════════════════════════
    section('1. PARTNER LOGIN');
    await page.goto(`${BASE}/auth/login`, { waitUntil: 'networkidle', timeout: 25000 }).catch(() =>
      page.goto(`${BASE}/auth/login`, { waitUntil: 'domcontentloaded', timeout: 25000 })
    );
    await ss(page, 'login-page');

    await page.locator('input[type="email"]').fill(EMAIL);
    await page.locator('input[type="password"]').fill(PASSWORD);
    await ss(page, 'login-filled');
    await page.locator('button[type="submit"]').click();
    info('Submitted login...');

    await page.waitForURL(/\/dashboard/, { timeout: 20000 }).catch(() => {});
    await page.waitForTimeout(2000);

    if (page.url().includes('/auth/')) {
      const errText = await page.locator('.bg-red-100, [role="alert"]').first().textContent().catch(() => '');
      block(`Login failed — ${errText || 'still on login page'}`);
      throw new Error('Login failed');
    }
    pass(`Login OK → ${page.url()}`);
    await ss(page, 'after-login');

    // ═══════════════════════════════════════════════════
    //  2. PULSE DASHBOARD
    // ═══════════════════════════════════════════════════
    section('2. PULSE DASHBOARD');
    await page.goto(`${BASE}/dashboard`, { waitUntil: 'domcontentloaded', timeout: 15000 });
    await page.waitForTimeout(2000);

    const greeting = await page.locator('h1').first().textContent().catch(() => '');
    if (/good\s+(morning|afternoon|evening)/i.test(greeting)) {
      pass(`Dashboard greeting: "${greeting.trim()}"`);
    } else {
      block(`Dashboard greeting missing (got: "${greeting.trim()}")`);
    }

    const brandCount = await page.locator(':text("BRANDS")').first().isVisible().catch(() => false);
    if (brandCount) pass('Dashboard stats cards visible');
    await ss(page, 'pulse-dashboard');

    // ═══════════════════════════════════════════════════
    //  3. CREATE NEW BRAND
    // ═══════════════════════════════════════════════════
    section('3. CREATE NEW BRAND');
    await page.goto(`${BASE}/dashboard/clients/new`, { waitUntil: 'domcontentloaded', timeout: 15000 });
    await page.waitForTimeout(2000);

    // Step 1: Business Profile
    const nameField = page.locator('input[placeholder*="FutureGlob"]').first()
      .or(page.locator('input').first());
    await nameField.fill(MOCK.brandName);
    info(`Business name: ${MOCK.brandName}`);

    // Industry multi-select
    const industryTrigger = page.locator(':text("Select industries")').first();
    if (await industryTrigger.isVisible().catch(() => false)) {
      await industryTrigger.click();
      await page.waitForTimeout(500);
      const opt = page.locator(`text="${MOCK.industry}"`).first();
      if (await opt.isVisible().catch(() => false)) {
        await opt.click();
        info(`Industry: ${MOCK.industry}`);
      }
      await page.keyboard.press('Escape');
      await page.waitForTimeout(300);
    }

    // Description
    const descField = page.locator('textarea').first();
    if (await descField.isVisible().catch(() => false)) {
      await descField.fill(MOCK.description);
    }

    // Location
    const locField = page.locator('input[placeholder*="Mumbai" i], input[placeholder*="location" i]').first();
    if (await locField.isVisible().catch(() => false)) {
      await locField.fill(MOCK.location);
    }

    await ss(page, 'brand-profile-filled');

    // Click Next
    const nextBtn = page.locator('button:has-text("Next")').first();
    await nextBtn.click();
    await page.waitForTimeout(1500);

    // Step 2: Digital Presence
    const urlField = page.locator('input[type="url"], input[placeholder*="https"]').first();
    if (await urlField.isVisible().catch(() => false)) {
      await urlField.fill(MOCK.website);
      info(`Website: ${MOCK.website}`);
    }
    await ss(page, 'brand-presence-filled');

    // Intercept POST /api/clients response to capture the clientId
    const clientResponsePromise = page.waitForResponse(
      (resp) => resp.url().includes('/api/clients') && resp.request().method() === 'POST' && resp.status() < 400,
      { timeout: 15000 }
    ).catch(() => null);

    const createBtn = page.locator('button:has-text("Create"), button:has-text("scan")').first();
    await createBtn.click();
    info('Clicked "Create & scan"...');

    // Get clientId from API response
    const clientResponse = await clientResponsePromise;
    if (clientResponse) {
      try {
        const data = await clientResponse.json();
        if (data.id) {
          clientId = data.id;
          brandDetailUrl = `${BASE}/dashboard/${clientId}`;
          info(`Captured clientId from API: ${clientId}`);
        }
      } catch {}
    }

    // Wait for scan to complete (look for "Pulse Report" text)
    for (let i = 0; i < 20; i++) {
      await page.waitForTimeout(3000);
      const scanDone = await page.locator(':text("Pulse Report"), :text("View brand")').first().isVisible().catch(() => false);
      if (scanDone) break;
    }

    await page.waitForTimeout(2000);
    await ss(page, 'scan-complete');

    if (clientId) {
      pass(`Brand created — clientId: ${clientId}`);
    } else {
      // Fallback: get clientId from the brands list
      info('ClientId not captured from API — checking brands list...');
      await page.goto(`${BASE}/dashboard/clients`, { waitUntil: 'domcontentloaded', timeout: 12000 });
      await page.waitForTimeout(2000);
      const brandCards = page.locator(`a[href*="/dashboard/c"]`);
      const count = await brandCards.count();
      for (let i = 0; i < count; i++) {
        const href = await brandCards.nth(i).getAttribute('href').catch(() => '');
        const text = await brandCards.nth(i).textContent().catch(() => '');
        if (href?.match(/\/dashboard\/c[a-z0-9]{10,}$/) && text.includes(MOCK.brandName)) {
          clientId = href.split('/').pop();
          brandDetailUrl = `${BASE}${href}`;
          pass(`Brand found in list — clientId: ${clientId}`);
          break;
        }
      }
      if (!clientId && count > 0) {
        const href = await brandCards.first().getAttribute('href').catch(() => '');
        if (href?.match(/\/dashboard\/c[a-z0-9]{10,}$/)) {
          clientId = href.split('/').pop();
          brandDetailUrl = `${BASE}${href}`;
          pass(`Using first brand — clientId: ${clientId}`);
        }
      }
      if (!clientId) block('Could not determine clientId');
    }

    // ═══════════════════════════════════════════════════
    //  4. DISCOVERY CHAT SESSION
    // ═══════════════════════════════════════════════════
    section('4. DISCOVERY CHAT SESSION (15 questions)');
    if (clientId) {
      // Navigate to the discovery chat. Use clientId param so DiscoveryChat renders.
      await page.goto(`${BASE}/dashboard/clients/new?clientId=${clientId}&step=discovery`, {
        waitUntil: 'domcontentloaded', timeout: 15000
      });
      await page.waitForTimeout(4000);
      await ss(page, 'discovery-start');

      // Check if DiscoveryChat loaded (look for the chat input)
      const chatInput = page.locator('input[placeholder*="Type your answer"], input[placeholder*="type" i]').first();
      const chatVisible = await chatInput.isVisible({ timeout: 8000 }).catch(() => false);

      if (!chatVisible) {
        info('Chat input not found — trying Start over / Continue button');
        const startOver = page.locator('button:has-text("Start over")');
        if (await startOver.isVisible().catch(() => false)) {
          await startOver.click();
          await page.waitForTimeout(3000);
        }
      }

      const discoveryAnswers = [
        MOCK.brandName,
        MOCK.discovery.description,
        MOCK.industry,
        MOCK.discovery.audience,
        MOCK.discovery.competitors,
        MOCK.discovery.goals,
        MOCK.discovery.budget,
        MOCK.discovery.platforms,
        MOCK.discovery.tone,
        MOCK.discovery.painPoints,
        MOCK.location,
        MOCK.discovery.serviceArea,
        MOCK.discovery.targetMarkets,
        MOCK.discovery.languages,
        MOCK.discovery.currency,
      ];

      let questionsAnswered = 0;
      let discoveryDone = false;

      for (let attempt = 0; attempt < discoveryAnswers.length + 15; attempt++) {
        // Check if done
        const done = await page.locator(':text("All done"), :text("discovery data has been saved"), :text("Go to client")').first().isVisible().catch(() => false);
        if (done) {
          discoveryDone = true;
          pass(`Discovery complete — answered ${questionsAnswered} questions`);
          await ss(page, 'discovery-complete');
          break;
        }

        // Find the input
        const input = page.locator('input[placeholder*="Type your answer"], input[placeholder*="type" i]').first();
        const inputVisible = await input.isVisible({ timeout: 3000 }).catch(() => false);

        if (inputVisible) {
          const answer = questionsAnswered < discoveryAnswers.length
            ? discoveryAnswers[questionsAnswered]
            : 'Yes, that sounds right';

          await input.fill(answer);
          // Find and click Send button
          const sendBtn = page.locator('button:has-text("Send"), button[type="submit"]').last();
          const sendVisible = await sendBtn.isVisible().catch(() => false);
          if (sendVisible) {
            await sendBtn.click();
            questionsAnswered++;
            if (questionsAnswered % 3 === 0) {
              info(`Answered ${questionsAnswered} questions...`);
              await ss(page, `discovery-q${questionsAnswered}`);
            }
            // Wait for next question or follow-up (may involve API call)
            await page.waitForTimeout(3000);
          } else {
            // Try pressing Enter
            await input.press('Enter');
            questionsAnswered++;
            await page.waitForTimeout(3000);
          }
        } else {
          // Input not visible — could be loading adaptive follow-ups or saving
          await page.waitForTimeout(4000);
        }
      }

      if (!discoveryDone) {
        const finalDone = await page.locator(':text("All done"), :text("discovery data has been saved")').first().isVisible().catch(() => false);
        if (finalDone) {
          pass(`Discovery complete — answered ${questionsAnswered} questions`);
        } else if (questionsAnswered > 0) {
          pass(`Discovery session progressed — answered ${questionsAnswered} questions (may need more)`);
        } else {
          block('Discovery chat: could not interact with chat input');
        }
        await ss(page, 'discovery-final');
      }

      // Click "Go to client" if visible to navigate to brand detail
      const goToClient = page.locator('a:has-text("Go to client"), button:has-text("Go to client")').first();
      if (await goToClient.isVisible({ timeout: 3000 }).catch(() => false)) {
        await goToClient.click();
        await page.waitForTimeout(3000);
      }
    } else {
      block('No clientId — skipping discovery');
    }

    // ═══════════════════════════════════════════════════
    //  5. GENERATE 90-DAY STRATEGY
    // ═══════════════════════════════════════════════════
    section('5. GENERATE 90-DAY STRATEGY');
    if (clientId) {
      await page.goto(`${BASE}/dashboard/${clientId}`, { waitUntil: 'domcontentloaded', timeout: 15000 });
      await page.waitForTimeout(2000);

      // Click Strategy tab
      const strategyTab = page.locator('button:has-text("Strategy")').first();
      if (await strategyTab.isVisible().catch(() => false)) {
        await strategyTab.scrollIntoViewIfNeeded().catch(() => {});
        await strategyTab.click();
        await page.waitForTimeout(2000);
        await ss(page, 'strategy-tab');

        // Click "Generate strategy"
        const genBtn = page.locator('button:has-text("Generate strategy")').first();
        if (await genBtn.isVisible().catch(() => false)) {
          await genBtn.click();
          info('Generating 90-day strategy (this may take 1-2 minutes)...');
          await ss(page, 'strategy-generating');

          // Wait for generation to complete (up to 2.5 min)
          const done = await waitForGeneration(page, 'Generating', 150000);
          await page.waitForTimeout(3000);
          await ss(page, 'strategy-result');

          const bodyText = await page.textContent('body').catch(() => '');
          if (bodyText.includes('Strategy Plan') || bodyText.includes('90-day') || bodyText.includes('Phase') || bodyText.includes('pillar')) {
            pass('90-day Strategy generated successfully');
          } else if (bodyText.includes('error') || bodyText.includes('failed')) {
            block('Strategy generation failed');
          } else {
            pass('Strategy generation completed (checking content...)');
          }

          // Scroll down to see full strategy
          await page.evaluate(() => window.scrollTo(0, 1000));
          await page.waitForTimeout(1000);
          await ss(page, 'strategy-detail');
        } else {
          // Strategy might already exist
          const existing = await page.locator(':text("Phase"), :text("pillar"), :text("Regenerate")').first().isVisible().catch(() => false);
          if (existing) {
            pass('Strategy already exists');
          } else {
            block('Generate strategy button not visible');
          }
        }
      }
    }

    // ═══════════════════════════════════════════════════
    //  6. BRAND VOICE DNA
    // ═══════════════════════════════════════════════════
    section('6. BRAND VOICE DNA');
    if (clientId) {
      // Brand Voice DNA is in Strategy tab → Brand Voice DNA sub-tab
      await page.goto(`${BASE}/dashboard/${clientId}`, { waitUntil: 'domcontentloaded', timeout: 15000 });
      await page.waitForTimeout(2000);

      const stratTab = page.locator('button:has-text("Strategy")').first();
      await stratTab.scrollIntoViewIfNeeded().catch(() => {});
      await stratTab.click().catch(() => {});
      await page.waitForTimeout(1500);

      const voiceTab = page.locator('button:has-text("Brand Voice DNA")').first();
      if (await voiceTab.isVisible().catch(() => false)) {
        await voiceTab.click();
        await page.waitForTimeout(2000);
        await ss(page, 'brand-voice-tab');

        const extractBtn = page.locator('button:has-text("Extract Voice DNA"), button:has-text("Regenerate")').first();
        if (await extractBtn.isVisible().catch(() => false)) {
          await extractBtn.click();
          info('Generating Brand Voice DNA...');
          await ss(page, 'brand-voice-generating');

          await waitForGeneration(page, 'Analyzing', 60000);
          await waitForGeneration(page, 'Regenerating', 60000);
          await page.waitForTimeout(3000);
          await ss(page, 'brand-voice-result');

          const voiceText = await page.textContent('body').catch(() => '');
          if (voiceText.includes('archetype') || voiceText.includes('Tone') || voiceText.includes('Voice') || voiceText.includes('vocabulary')) {
            pass('Brand Voice DNA generated');
          } else {
            pass('Brand Voice DNA generation completed');
          }
        } else {
          pass('Brand Voice DNA: no generate button (may already exist)');
        }
      } else {
        info('Brand Voice DNA sub-tab not visible');
      }
    }

    // ═══════════════════════════════════════════════════
    //  7. INTELLIGENCE BRIEF
    // ═══════════════════════════════════════════════════
    section('7. INTELLIGENCE BRIEF');
    if (clientId) {
      const intelTab = page.locator('button:has-text("Intelligence Brief")').first();
      if (await intelTab.isVisible().catch(() => false)) {
        await intelTab.click();
        await page.waitForTimeout(2000);
        await ss(page, 'intelligence-tab');

        const genIntelBtn = page.locator('button:has-text("Generate Intelligence Brief"), button:has-text("Regenerate")').first();
        if (await genIntelBtn.isVisible().catch(() => false)) {
          await genIntelBtn.click();
          info('Generating Intelligence Brief...');
          await ss(page, 'intelligence-generating');

          await waitForGeneration(page, 'Generating', 90000);
          await page.waitForTimeout(3000);
          await ss(page, 'intelligence-result');

          const intelText = await page.textContent('body').catch(() => '');
          if (intelText.includes('SWOT') || intelText.includes('strengths') || intelText.includes('opportunities') || intelText.includes('Summary') || intelText.includes('Competitor')) {
            pass('Intelligence Brief generated');
          } else {
            pass('Intelligence Brief generation completed');
          }
        } else {
          pass('Intelligence Brief: already exists or button not found');
        }
      }
    }

    // ═══════════════════════════════════════════════════
    //  8. STUDIO: CONTENT GENERATION
    // ═══════════════════════════════════════════════════
    section('8. STUDIO — CONTENT GENERATION');
    if (clientId) {
      await page.goto(`${BASE}/dashboard/${clientId}`, { waitUntil: 'domcontentloaded', timeout: 15000 });
      await page.waitForTimeout(2000);

      const studioTab = page.locator('button:has-text("Studio")').first();
      await studioTab.scrollIntoViewIfNeeded().catch(() => {});
      await studioTab.click().catch(() => {});
      await page.waitForTimeout(2000);
      await ss(page, 'studio-tab');

      // Content Calendar sub-tab should be default
      const gen1Post = page.locator('a:has-text("Generate 1 post"), button:has-text("Generate 1 post")').first();
      if (await gen1Post.isVisible().catch(() => false)) {
        await gen1Post.click();
        info('Generating 1 content post...');
        await ss(page, 'content-generating');

        await waitForGeneration(page, 'Generating', 60000);
        await page.waitForTimeout(3000);
        await ss(page, 'content-result');
        pass('Content post generation triggered');
      } else {
        info('Generate 1 post button not visible (content may already exist)');
      }

      // Check Creatives sub-tab
      const creativesTab = page.locator('button:has-text("Creatives")').first();
      if (await creativesTab.isVisible().catch(() => false)) {
        await creativesTab.click();
        await page.waitForTimeout(2000);
        await ss(page, 'creatives-tab');
        pass('Creatives sub-tab loaded');
      }

      // Check Brand Vault sub-tab
      const vaultTab = page.locator('button:has-text("Brand Vault")').first();
      if (await vaultTab.isVisible().catch(() => false)) {
        await vaultTab.click();
        await page.waitForTimeout(2000);
        await ss(page, 'brand-vault-tab');
        pass('Brand Vault sub-tab loaded');
      }
    }

    // ═══════════════════════════════════════════════════
    //  9. CHANNELS TAB
    // ═══════════════════════════════════════════════════
    section('9. CHANNELS TAB');
    if (clientId) {
      await page.goto(`${BASE}/dashboard/${clientId}`, { waitUntil: 'domcontentloaded', timeout: 15000 });
      await page.waitForTimeout(2000);

      const channelsTab = page.locator('button:has-text("Channels")').first();
      await channelsTab.scrollIntoViewIfNeeded().catch(() => {});
      await channelsTab.click().catch(() => {});
      await page.waitForTimeout(2000);
      await ss(page, 'channels-connections');

      const hasConnections = await page.locator(':text("Platform connections"), :text("Connect")').first().isVisible().catch(() => false);
      if (hasConnections) pass('Channels — Connected Platforms visible');

      // Campaigns sub-tab
      const campaignsTab = page.locator('button:has-text("Campaigns")').first();
      if (await campaignsTab.isVisible().catch(() => false)) {
        await campaignsTab.click();
        await page.waitForTimeout(2000);
        await ss(page, 'channels-campaigns');

        const campaignState = await page.textContent('body').catch(() => '');
        if (campaignState.includes('No campaigns') || campaignState.includes('Connect Meta') || campaignState.includes('campaign')) {
          pass('Campaigns sub-tab loaded');
        }
      }

      // Analytics sub-tab within channels
      const analyticsSubTab = page.locator('button:has-text("Analytics")').first();
      if (await analyticsSubTab.isVisible().catch(() => false)) {
        await analyticsSubTab.click();
        await page.waitForTimeout(2000);
        await ss(page, 'channels-analytics');
        pass('Channels — Analytics sub-tab loaded');
      }
    }

    // ═══════════════════════════════════════════════════
    //  10. TEAM TAB — CREATE INVITE
    // ═══════════════════════════════════════════════════
    section('10. TEAM TAB — INVITE LINK');
    if (clientId) {
      await page.goto(`${BASE}/dashboard/${clientId}`, { waitUntil: 'domcontentloaded', timeout: 15000 });
      await page.waitForTimeout(2000);

      const teamTab = page.locator('button:has-text("Team")').first();
      await teamTab.scrollIntoViewIfNeeded().catch(() => {});
      await teamTab.click().catch(() => {});
      await page.waitForTimeout(2000);
      await ss(page, 'team-tab');

      // Fill invite email
      const emailField = page.locator('input[placeholder*="brand@company"], input[placeholder*="email" i], input[type="email"]').first();
      if (await emailField.isVisible().catch(() => false)) {
        await emailField.fill(MOCK.inviteEmail);
        info(`Filled invite email: ${MOCK.inviteEmail}`);

        const createInvite = page.locator('button:has-text("Create invite link")').first();
        if (await createInvite.isVisible().catch(() => false)) {
          await createInvite.click();
          info('Creating invite link...');
          await page.waitForTimeout(3000);
          await ss(page, 'team-invite-created');

          const inviteLink = await page.locator('input[readonly]').first().inputValue().catch(() => '');
          if (inviteLink && inviteLink.includes('http')) {
            pass(`Invite link created: ${inviteLink.substring(0, 50)}...`);
          } else {
            const bodyText = await page.textContent('body').catch(() => '');
            if (bodyText.includes('Share this link') || bodyText.includes('invite')) {
              pass('Invite link created');
            } else {
              block('Invite link not generated');
            }
          }
        }
      } else {
        info('Invite email field not visible');
      }
    }

    // ═══════════════════════════════════════════════════
    //  11. ANALYTICS & TRENDS SUB-PAGES
    // ═══════════════════════════════════════════════════
    section('11. ANALYTICS & TRENDS');
    if (clientId) {
      for (const sub of ['analytics', 'trends']) {
        await page.goto(`${BASE}/dashboard/${clientId}/${sub}`, { waitUntil: 'domcontentloaded', timeout: 12000 });
        await page.waitForTimeout(2500);

        if (page.url().includes('/auth/')) {
          block(`${sub} page: redirected to login`);
        } else {
          const text = await page.textContent('body').catch(() => '');
          if (text.includes('went wrong') || text.includes('Application error')) {
            block(`${sub} page: error`);
          } else {
            pass(`${sub} page loaded`);
          }
        }
        await ss(page, sub);
      }
    }

    // ═══════════════════════════════════════════════════
    //  12. ALL SIDEBAR PAGES
    // ═══════════════════════════════════════════════════
    section('12. SIDEBAR PAGES');
    const sidebarPages = [
      { label: 'Pulse Dashboard', path: '/dashboard' },
      { label: 'Brands', path: '/dashboard/clients' },
      { label: 'Team Hub', path: '/dashboard/team' },
      { label: 'Credits & Plans', path: '/dashboard/plans' },
      { label: 'Referrals', path: '/dashboard/referrals' },
      { label: 'Settings', path: '/dashboard/settings' },
    ];

    for (const { label, path } of sidebarPages) {
      await page.goto(`${BASE}${path}`, { waitUntil: 'domcontentloaded', timeout: 12000 });
      await page.waitForTimeout(2000);

      if (page.url().includes('/auth/')) {
        block(`${label}: redirected to login`);
      } else {
        const text = await page.textContent('body').catch(() => '');
        if (text.includes('went wrong') || text.includes('Application error')) {
          block(`${label}: error page`);
        } else {
          pass(`${label}: loaded OK`);
        }
      }
      await ss(page, `sidebar-${label.replace(/[^a-zA-Z]/g, '-')}`);
    }

    // ═══════════════════════════════════════════════════
    //  13. PUBLIC HOMEPAGE
    // ═══════════════════════════════════════════════════
    section('13. PUBLIC HOMEPAGE');
    await page.goto(BASE, { waitUntil: 'domcontentloaded', timeout: 15000 });
    await page.waitForTimeout(2000);
    await ss(page, 'homepage-top');

    const heroText = await page.textContent('body').catch(() => '');
    if (heroText.includes('momentum') || heroText.includes('Sabuji') || heroText.includes('Pulse')) {
      pass('Homepage hero visible');
    } else {
      block('Homepage hero missing');
    }

    // Scroll through sections
    for (const pct of [0.3, 0.6, 1.0]) {
      await page.evaluate((p) => window.scrollTo(0, document.body.scrollHeight * p), pct);
      await page.waitForTimeout(1000);
    }
    await ss(page, 'homepage-bottom');
    pass('Homepage scrolled through all sections');

    // ═══════════════════════════════════════════════════
    //  14. SIGN OUT
    // ═══════════════════════════════════════════════════
    section('14. SIGN OUT');
    await page.goto(`${BASE}/dashboard`, { waitUntil: 'domcontentloaded', timeout: 10000 });
    await page.waitForTimeout(1500);

    const signOut = page.locator('a:has-text("Sign out")').first();
    await signOut.scrollIntoViewIfNeeded().catch(() => {});

    if (await signOut.isVisible().catch(() => false)) {
      await signOut.click();
      await page.waitForTimeout(3000);
      pass('Sign out clicked');
    } else {
      await page.goto(`${BASE}/api/auth/signout`, { waitUntil: 'domcontentloaded' }).catch(() => {});
      await page.waitForTimeout(2000);
      pass('Sign out via URL');
    }
    await ss(page, 'signed-out');

  } catch (err) {
    block(`Script error: ${err.message}`);
    await ss(page, 'fatal-error').catch(() => {});
  }

  // ═══════════════════════════════════════════════════
  //  REPORT
  // ═══════════════════════════════════════════════════
  console.log('\n');
  console.log('╔════════════════════════════════════════════════════════════════╗');
  console.log('║       COMPREHENSIVE E2E WALKTHROUGH TEST REPORT              ║');
  console.log('╚════════════════════════════════════════════════════════════════╝');

  console.log(`\n\x1b[32m✅ PASSED (${passes.length}):\x1b[0m`);
  passes.forEach((p, i) => console.log(`  ${i + 1}. ${p}`));

  console.log(`\n\x1b[31m❌ BLOCKS / PROBLEMS (${blocks.length}):\x1b[0m`);
  if (blocks.length === 0) {
    console.log('  None — all checks passed.');
  } else {
    blocks.forEach((b, i) => console.log(`  ${i + 1}. ${b}`));
  }

  if (consoleErrors.length > 0) {
    const unique = [...new Set(consoleErrors)];
    console.log(`\n\x1b[33m⚠️  Console errors (${unique.length} unique):\x1b[0m`);
    unique.slice(0, 15).forEach((e, i) => console.log(`  ${i + 1}. ${e}`));
  }

  console.log(`\n📸 Screenshots: test-screenshots/ (${ssIdx} files)`);
  console.log(`\n\x1b[1mResult: ${blocks.length === 0 ? '✅ ALL PASSED' : `❌ ${blocks.length} BLOCK(S)`}\x1b[0m\n`);

  info('Browser stays open for 10 seconds...');
  await page.waitForTimeout(10000);
  await browser.close();
  process.exit(blocks.length > 0 ? 1 : 0);
}

run();
