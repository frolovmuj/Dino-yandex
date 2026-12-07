import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';

const base = process.env.BASE_URL || 'http://127.0.0.1:5173';
const output = 'artifacts/shop';
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const errors = [], checked = [];
const ready = async page => {
  await page.goto(base, { waitUntil: 'networkidle' });
  await page.locator('#loading').waitFor({ state: 'hidden', timeout: 45000 });
};
try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  const page = await context.newPage();
  page.on('pageerror', error => errors.push(error.message));
  await ready(page);
  await page.locator('#shop-open').click();
  assert.equal(await page.locator('#shop-dialog').evaluate(el => el.open), true);
  assert.equal(await page.locator('#shop-items button[data-skin-id]').count(), 8);
  assert.equal(await page.locator('#shop-items button[data-skin-id]:disabled').count(), 8);
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('#shop-dialog').evaluate(el => el.open), false);
  assert.equal(await page.evaluate(() => document.activeElement?.id), 'shop-open');
  checked.push('Empty wallet, seven offers and selected default, Escape and focus restoration');

  await page.locator('#start').click();
  const checkWallet = async target => {
    const overlapping = await target.evaluate(() => {
      const wallet = document.querySelector('.coin-balance').getBoundingClientRect();
      return ['.timer-panel', '.brand', '.top-actions'].filter(selector => {
        const other = document.querySelector(selector).getBoundingClientRect();
        return other.width && other.height && wallet.left < other.right && wallet.right > other.left && wallet.top < other.bottom && wallet.bottom > other.top;
      });
    });
    assert.deepEqual(overlapping, [], 'wallet must not overlap timer, brand or actions');
  };
  await checkWallet(page);
  await page.evaluate(() => {
    const { state, level } = window.__dinoDebug.session;
    state.z = level.course.checkpoints[0] - 0.001;
    state.x = level.course.center(state.z);
    state.vz = 7;
  });
  await page.waitForFunction(() => window.__dinoDebug.session.progress.coins === 100);
  await page.locator('#respawn').click();
  await page.waitForTimeout(120);
  assert.equal(await page.evaluate(() => window.__dinoDebug.session.progress.coins), 100);
  await page.keyboard.press('Escape');
  await page.locator('#back-to-menu').click();
  await page.evaluate(() => window.__dinoDebug.flushProfile?.());
  await page.reload({ waitUntil: 'networkidle' });
  await page.locator('#loading').waitFor({ state: 'hidden', timeout: 45000 });
  assert.equal(await page.evaluate(() => window.__dinoDebug.session.progress.coins), 100);
  checked.push('Checkpoint earned through simulation, no duplicate on respawn, persists without finish');

  await page.locator('#start').click();
  await page.evaluate(() => {
    const { state, level } = window.__dinoDebug.session;
    state.z = level.course.definition.finishZ - 0.001;
    state.x = level.course.center(state.z);
    state.vz = 7; state.elapsed = 90; state.respawns = 1;
  });
  await page.locator('#finish-overlay').waitFor({ state: 'visible' });
  assert.equal(await page.evaluate(() => window.__dinoDebug.session.progress.coins), 1850);
  await page.evaluate(() => window.__dinoDebug.session.completeRun());
  assert.equal(await page.evaluate(() => window.__dinoDebug.session.progress.coins), 1850);
  await page.screenshot({ path: `${output}/desktop-finish.png` });
  await page.locator('#finish-menu').click();
  await page.locator('#shop-open').click();
  const first = page.locator('button[data-skin-id="skin-1"]');
  await first.click();
  assert.equal(await page.evaluate(() => window.__dinoDebug.session.progress.coins), 1350);
  assert.deepEqual(await page.evaluate(() => window.__dinoDebug.session.progress.ownedSkins), ['skin-1']);
  assert.equal(await first.isDisabled(), true);
  assert.equal(await page.evaluate(() => window.__dinoDebug.session.progress.selectedSkinId), 'skin-1');
  await page.locator('button[data-skin-id="default"]').click();
  assert.equal(await page.evaluate(() => window.__dinoDebug.session.progress.selectedSkinId), 'default');
  assert.equal(await page.evaluate(() => window.__dinoDebug.session.progress.coins), 1350);
  await first.click();
  assert.equal(await page.evaluate(() => window.__dinoDebug.session.progress.selectedSkinId), 'skin-1');
  assert.equal(await page.evaluate(() => window.__dinoDebug.session.progress.coins), 1350);
  await page.screenshot({ path: `${output}/desktop-shop.png` });
  await page.evaluate(() => window.__dinoDebug.flushProfile?.());
  await page.reload({ waitUntil: 'networkidle' });
  await page.locator('#loading').waitFor({ state: 'hidden', timeout: 45000 });
  await page.locator('#shop-open').click();
  assert.equal(await first.isDisabled(), true);
  assert.equal(await page.evaluate(() => window.__dinoDebug.session.progress.selectedSkinId), 'skin-1');
  assert.equal(await page.evaluate(() => window.__dinoDebug.session.progress.coins), 1350);
  await page.locator('button[data-skin-id="skin-2"]').focus();
  await page.keyboard.press('Space');
  await page.waitForFunction(() => window.__dinoDebug.session.progress.ownedSkins.includes('skin-2'));
  assert.equal(await page.evaluate(() => window.__dinoDebug.session.state.phase), 'ready');
  assert.equal(await page.evaluate(() => window.__dinoDebug.session.progress.coins), 600);
  checked.push('Finish settlement once, purchase, ownership and balance after reload, keyboard purchase');
  await context.close();

  const deniedContext = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const denied = await deniedContext.newPage();
  await ready(denied);
  await denied.evaluate(async () => {
    const { createProgress } = await import('/src/game/campaign.ts');
    const { PROFILE_KEY } = await import('/src/game/progress-storage.ts');
    const serialized = JSON.stringify({ ...createProgress(), coins: 500 });
    if (window.bridge?.isInitialized && window.bridge.platform.id !== 'mock') await window.bridge.storage.set([PROFILE_KEY], [serialized]);
    else localStorage.setItem(PROFILE_KEY, serialized);
  });
  await denied.reload({ waitUntil: 'networkidle' });
  await denied.locator('#loading').waitFor({ state: 'hidden', timeout: 45000 });
  await denied.evaluate(() => { Storage.prototype.setItem = () => { throw new Error('QA: quota exceeded'); }; });
  await denied.locator('#shop-open').click();
  await denied.locator('button[data-skin-id="skin-1"]').click();
  assert.match(await denied.locator('#shop-status').textContent(), /не удалось сохранить/);
  assert.equal(await denied.evaluate(() => window.__dinoDebug.session.progress.coins), 0);
  await denied.reload({ waitUntil: 'networkidle' });
  await denied.locator('#loading').waitFor({ state: 'hidden', timeout: 45000 });
  assert.equal(await denied.evaluate(() => window.__dinoDebug.session.progress.coins), 500);
  assert.deepEqual(await denied.evaluate(() => window.__dinoDebug.session.progress.ownedSkins), []);
  checked.push('Failed save is reported inside the shop, leaves persisted balance and ownership consistent');
  await deniedContext.close();

  for (const [name, width, height] of [['portrait', 390, 844], ['landscape', 844, 390], ['small', 320, 568]]) {
    const mobileContext = await browser.newContext({ viewport: { width, height }, isMobile: true, hasTouch: true });
    const mobile = await mobileContext.newPage();
    mobile.on('pageerror', error => errors.push(error.message));
    await ready(mobile);
    await mobile.screenshot({ path: `${output}/${name}-menu.png` });
    const menuFits = await mobile.locator('.main-menu-actions button').evaluateAll(buttons => buttons.every(button => {
      const rect = button.getBoundingClientRect();
      return rect.left >= 0 && rect.right <= innerWidth;
    }));
    assert.ok(menuFits, `${name}: menu buttons fit screen width`);
    await mobile.locator('#shop-open').tap();
    const dialog = mobile.locator('#shop-dialog');
    const rect = await dialog.boundingBox();
    assert.ok(rect.x >= -1 && rect.y >= -1 && rect.x + rect.width <= width + 1 && rect.y + rect.height <= height + 1, `${name}: dialog fits viewport`);
    await mobile.screenshot({ path: `${output}/${name}-shop-top.png` });
    await mobile.locator('button[data-skin-id="skin-7"]').scrollIntoViewIfNeeded();
    await mobile.screenshot({ path: `${output}/${name}-shop.png` });
    await mobile.locator('#shop-close').tap();
    await mobile.locator('#start').tap();
    assert.equal(await mobile.locator('body').getAttribute('data-phase'), 'playing');
    await checkWallet(mobile);
    const controlOverlap = await mobile.evaluate(() => {
      const fire = document.querySelector('#thrust').getBoundingClientRect();
      const respawn = document.querySelector('#respawn').getBoundingClientRect();
      return fire.left < respawn.right && fire.right > respawn.left && fire.top < respawn.bottom && fire.bottom > respawn.top;
    });
    assert.equal(controlOverlap, false, `${name}: fire and respawn controls must not overlap`);
    await mobile.screenshot({ path: `${output}/${name}-playing.png` });
    await mobile.evaluate(() => {
      const { state, level } = window.__dinoDebug.session;
      state.z = level.course.definition.finishZ - 0.001;
      state.x = level.course.center(state.z);
      state.vz = 7; state.elapsed = 90;
    });
    await mobile.locator('#finish-overlay').waitFor({ state: 'visible' });
    await mobile.screenshot({ path: `${output}/${name}-finish.png` });
    await mobile.locator('#finish-menu').tap();
    assert.equal(await mobile.locator('body').getAttribute('data-phase'), 'ready');
    checked.push(`${name}: scrollable catalog, close, game starts`);
    await mobileContext.close();
  }
  assert.deepEqual(errors, []);
  await writeFile(`${output}/report.json`, JSON.stringify({ checked, errors }, null, 2));
  console.log(JSON.stringify({ checked, errors }, null, 2));
} finally {
  await browser.close();
}
