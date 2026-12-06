import { chromium } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import assert from 'node:assert/strict';
const out = 'output/winter-models'; await mkdir(out, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 });
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  await page.goto(`${process.env.BASE_URL ?? 'http://127.0.0.1:5173'}/winter-models.html?still`);
  await page.waitForSelector('body[data-ready="true"]');
  await page.waitForTimeout(1200);
  await page.screenshot({ path: `${out}/overview.png` });
  for (const [i, name] of ['ice-press', 'sawmill', 'icicle-arch', 'drift-ice'].entries()) {
    await page.locator(`[data-view="${i}"]`).click(); await page.waitForTimeout(350);
    await page.screenshot({ path: `${out}/${name}.png` });
  }
  await page.locator('#pause').click(); await page.waitForTimeout(1000);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(300); await page.screenshot({ path: `${out}/mobile.png` });
  assert.deepEqual(errors, []); console.log('Captured four models, overview and mobile; no page errors.');
} finally { await browser.close(); }
