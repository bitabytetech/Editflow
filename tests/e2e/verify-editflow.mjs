import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';

const SCREENSHOT_DIR =
  'C:/Users/sbpro/.gemini/antigravity/brain/a4cbdb91-fa43-47a4-8fae-4c7865e51a23/scratch';
fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });

const BASE_URL = 'http://localhost:3000';

async function main() {
  const browser = await chromium.launch({
    channel: 'chrome',
    headless: true,
  });

  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
  });
  const page = await context.newPage();

  const consoleErrors = [];
  const pageErrors = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      consoleErrors.push(msg.text());
    }
  });
  page.on('pageerror', (err) => {
    pageErrors.push(err.message);
  });

  console.log('1. Navigating to Landing Page...');
  await page.goto(BASE_URL, { waitUntil: 'networkidle' });
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, '01-landing.png') });
  const landingText = await page.textContent('body');
  if (!landingText?.includes('EditFlow')) {
    throw new Error('Landing page missing EditFlow branding');
  }
  console.log('   Landing page OK.');

  console.log('2. Navigating to Dashboard...');
  await page.goto(`${BASE_URL}/dashboard`, { waitUntil: 'networkidle' });
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, '02-dashboard.png') });

  // Create a new project from YouTube template or Blank
  const newProjectBtn = page.getByRole('button', { name: /New Project/i }).first();
  await newProjectBtn.click();
  await page.waitForTimeout(300);

  const titleInput = page.getByPlaceholder(/My Awesome Video|Project title/i).first();
  if (await titleInput.isVisible()) {
    await titleInput.fill('E2E Verification Video');
  }
  // Click YouTube template if visible
  const ytTemplate = page.getByText(/YouTube Channel Intro/i).first();
  if (await ytTemplate.isVisible()) {
    await ytTemplate.click();
  }

  const createBtn = page.getByRole('button', { name: /Create & Open Editor/i }).first();
  await createBtn.click();

  await page.waitForURL(/\/editor\//, { timeout: 15000 });
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(1000);
  console.log('   Opened Editor:', page.url());

  // Verify canvas is present
  const canvasCount = await page.locator('canvas').count();
  if (canvasCount === 0) {
    throw new Error('No <canvas> element found in Editor');
  }

  // Add a built-in music track from Audio tab
  console.log('3. Testing Audio tab (synthesizing built-in music)...');
  const audioTab = page.getByRole('button', { name: /^Audio$/i }).first();
  await audioTab.click();
  await page.waitForTimeout(300);
  const addMusicBtn = page.getByRole('button', { name: /Add/i }).first();
  if (await addMusicBtn.isVisible()) {
    await addMusicBtn.click();
    await page.waitForTimeout(800);
  }

  // Add a Graphic/Sticker
  console.log('4. Testing Graphics tab...');
  const graphicsTab = page.getByRole('button', { name: /^Graphics$/i }).first();
  if (await graphicsTab.isVisible()) {
    await graphicsTab.click();
    await page.waitForTimeout(300);
    const starBtn = page.getByRole('button', { name: /Star|Badge|Circle/i }).first();
    if (await starBtn.isVisible()) {
      await starBtn.click();
      await page.waitForTimeout(300);
    }
  }

  // Test Play/Pause
  console.log('5. Testing Play/Pause & Timeline...');
  const playBtn = page.locator('button[title*="Play"], button[aria-label*="Play"]').first();
  if (await playBtn.isVisible()) {
    await playBtn.click();
    await page.waitForTimeout(500);
    await playBtn.click();
  }

  await page.screenshot({ path: path.join(SCREENSHOT_DIR, '03-editor.png') });

  // Open Export Modal & run real export
  console.log('6. Testing Real Video + Audio Export...');
  const exportBtn = page.getByRole('button', { name: /Export/i }).first();
  await exportBtn.click();
  await page.waitForTimeout(400);

  // Select 720p & WebM (or MP4) for fast E2E export verification
  const webmBtn = page.getByRole('button', { name: /WebM/i }).first();
  if (await webmBtn.isVisible()) {
    await webmBtn.click();
  }
  const p720Btn = page.getByRole('button', { name: /720p/i }).first();
  if (await p720Btn.isVisible()) {
    await p720Btn.click();
  }

  const startExportBtn = page.getByRole('button', { name: /Start Export/i }).first();
  await startExportBtn.click();

  // Wait for Download button to appear (meaning real rendering + muxing completed!)
  const downloadBtn = page.getByRole('link', { name: /Download/i }).or(
    page.getByRole('button', { name: /Download/i })
  ).first();
  await downloadBtn.waitFor({ state: 'visible', timeout: 60000 });
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, '04-export-complete.png') });
  console.log('   Export completed and Download button is visible!');

  if (consoleErrors.length > 0 || pageErrors.length > 0) {
    console.error('Console errors:', consoleErrors);
    console.error('Page errors:', pageErrors);
    throw new Error(
      `Browser errors detected: console=${consoleErrors.length}, page=${pageErrors.length}`
    );
  }

  console.log('ALL E2E CHECKS PASSED WITH 0 BROWSER ERRORS!');
  await browser.close();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
