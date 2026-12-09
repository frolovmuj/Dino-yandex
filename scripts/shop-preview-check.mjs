import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';

const browser = await chromium.launch({ channel: 'chrome', headless: true });
try {
  for (const viewport of [{ width: 1440, height: 1000 }, { width: 390, height: 844 }]) {
    const page = await browser.newPage({ viewport });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(process.env.BASE_URL || 'http://127.0.0.1:5173');
    await page.locator('#loading').waitFor({ state: 'hidden', timeout: 60000 });
    await page.locator('#shop-open').click();
    const canvas = page.locator('#shop-preview-canvas');
    await page.waitForFunction(() => document.querySelector('#shop-preview-canvas').dataset.skinId === 'default');
    const profileBefore = await page.evaluate(() => JSON.stringify(window.__dinoDebug.session.progress));
    for (const id of ['skin-1', 'skin-2', 'skin-3', 'skin-4', 'skin-5', 'skin-6', 'skin-7', 'default']) {
      await page.locator(`[data-preview-skin-id="${id}"]`).click();
      assert.equal(await canvas.getAttribute('data-skin-id'), id);
      assert.equal(await page.locator(`[data-preview-skin-id="${id}"]`).getAttribute('aria-pressed'), 'true');
      await page.waitForTimeout(100);
    }
    assert.equal(await page.evaluate(() => JSON.stringify(window.__dinoDebug.session.progress)), profileBefore, 'preview does not change coins, ownership or equipped skin');
    await page.locator('[data-preview-skin-id="skin-5"]').focus();
    await page.keyboard.press('Enter');
    assert.equal(await canvas.getAttribute('data-skin-id'), 'skin-5', 'keyboard can preview');
    await page.locator('#shop-close').click();
    await page.locator('#shop-open').click();
    await page.waitForFunction(() => document.querySelector('#shop-preview-canvas').dataset.skinId === 'default');
    await page.locator('[data-preview-skin-id="skin-1"]').click();
    await canvas.scrollIntoViewIfNeeded();
    await page.waitForTimeout(600);
    await mkdir('artifacts', { recursive: true });
    await page.screenshot({ path: `artifacts/shop-preview-${viewport.width}.png` });
    assert.equal(await page.evaluate(() => document.querySelector('#shop-dialog').scrollWidth <= document.querySelector('#shop-dialog').clientWidth), true, 'shop fits screen width');
    assert.deepEqual(errors, [], 'no runtime errors');
    await page.close();
  }
  console.log('Shop preview checks passed: all skins, default reset, keyboard, unchanged profile, desktop and mobile.');
} finally { await browser.close(); }
