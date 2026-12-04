import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';

const base = process.env.BASE_URL || 'http://127.0.0.1:5173';
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const errors = [];
async function injectHarness(page) {
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  await page.route('**/src/main.ts*', async route => {
    const response = await route.fetch();
    const source = await response.text();
    const anchor = '    let syncPhase = function() {';
    assert.equal(source.split(anchor).length - 1, 1, 'test hook insertion anchor must match exactly once');
    const hook = '    window.__levelTest = { get session() { return session; }, get view() { return view; } };\n';
    await route.fulfill({ response, body: source.replace(anchor, hook + anchor) });
  });
}
try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  const page = await context.newPage();
  await injectHarness(page);
  await page.goto(base, { waitUntil: 'networkidle' });
  await page.locator('#loading').waitFor({ state: 'hidden', timeout: 30000 });
  const cards = page.locator('#level-picker [data-level-id]');
  assert.equal(await cards.count(), 3, 'the level picker contains all three maps');
  assert.equal(await page.locator('#level-picker [data-level-id="desert"]').isEnabled(), true);
  assert.equal(await page.locator('#level-picker [data-level-id="jungle"]').isDisabled(), true);
  assert.equal(await page.locator('#level-picker [data-level-id="winter"]').isDisabled(), true);
  assert.equal(await page.locator('#level-picker [data-level-id="desert"]').getAttribute('aria-pressed'), 'true');
  assert.match(await page.locator('#level-picker [data-level-id="jungle"]').innerText(), /Пройди предыдущий уровень/);
  await page.locator('#level-picker [data-level-id="jungle"]').evaluate(button => button.click());
  await page.waitForTimeout(100);
  assert.equal(await page.locator('body').getAttribute('data-phase'), 'ready', 'locked level selection keeps the player in the menu');
  await context.close();

  const delayed = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  await delayed.addInitScript(() => localStorage.setItem('dino-drift.progress.v1', JSON.stringify({ version: 1, levels: { desert: { completed: true, bestTime: 42 }, jungle: { completed: false, bestTime: null }, winter: { completed: false, bestTime: null } } })));
  const delayedPage = await delayed.newPage();
  await injectHarness(delayedPage);
  await delayedPage.goto(base, { waitUntil: 'networkidle' });
  await delayedPage.locator('#loading').waitFor({ state: 'hidden', timeout: 30000 });
  const jungle = delayedPage.locator('#level-picker [data-level-id="jungle"]');
  assert.equal(await jungle.isEnabled(), true, 'a saved desert completion unlocks jungle');
  await jungle.click();
  await delayedPage.locator('#loading').waitFor({ state: 'hidden', timeout: 30000 });
  assert.equal(await delayedPage.locator('#level-title').textContent(), 'Бурная река');
  assert.equal(await delayedPage.locator('#level-region').textContent(), 'ДЖУНГЛИ');
  await delayedPage.locator('#start').click();
  await delayedPage.keyboard.press('Escape');
  await delayedPage.locator('#back-to-menu').click();
  assert.equal(await delayedPage.locator('#level-picker [data-level-id="jungle"]').getAttribute('aria-pressed'), 'true', 'selected saved level persists through menu/replay flow');
  await delayedPage.evaluate(() => {
    const view = window.__levelTest.view, load = view.loadLevel.bind(view);
    view.loadLevel = level => new Promise((resolve, reject) => {
      window.__releaseLevelLoad = () => { void load(level).then(resolve, reject); };
    });
  });
  await delayedPage.locator('#start').click();
  await delayedPage.evaluate(() => {
    const { state, level } = window.__levelTest.session;
    state.x = level.course.center(level.course.definition.finishZ - 0.01);
    state.z = level.course.definition.finishZ - 0.01;
    state.vz = 7.2; state.elapsed = 0.1;
  });
  await delayedPage.waitForFunction(() => document.body.dataset.phase === 'finished');
  assert.equal(await delayedPage.locator('#next-level').isEnabled(), true);
  await delayedPage.locator('#next-level').click();
  await delayedPage.locator('#loading').waitFor({ state: 'visible' });
  assert.equal(await delayedPage.locator('#start').isDisabled(), true);
  assert.equal(await delayedPage.locator('#level-picker [data-level-id="jungle"]').isDisabled(), true);
  assert.equal(await delayedPage.locator('#next-level').isDisabled(), true);
  await delayedPage.locator('#next-level').evaluate(button => button.dispatchEvent(new MouseEvent('click', { bubbles: true })));
  assert.equal(await delayedPage.locator('#loading').isVisible(), true, 'duplicate transition cannot hide the active loading layer');
  await delayedPage.evaluate(() => window.__releaseLevelLoad());
  await delayedPage.locator('#loading').waitFor({ state: 'hidden', timeout: 30000 });
  assert.equal(await delayedPage.locator('#level-title').textContent(), 'Таёжный сплав');
  await delayed.close();

  const campaign = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  const campaignPage = await campaign.newPage();
  await injectHarness(campaignPage);
  await campaignPage.goto(base, { waitUntil: 'networkidle' });
  await campaignPage.locator('#loading').waitFor({ state: 'hidden', timeout: 30000 });
  await campaignPage.locator('#start').click();
  await campaignPage.keyboard.down('Space');
  await campaignPage.waitForFunction(() => document.querySelector('#fire-panel')?.dataset.mode === 'burning');

  const finishNaturally = async () => {
    await campaignPage.evaluate(() => {
      const session = window.__levelTest.session;
      const state = session.state, course = session.level.course;
      state.x = course.center(course.definition.finishZ - 0.01);
      state.z = course.definition.finishZ - 0.01;
      state.vx = 0; state.vz = 7.2; state.elapsed = Math.max(0.1, state.elapsed);
    });
    await campaignPage.waitForFunction(() => document.body.dataset.phase === 'finished', undefined, { timeout: 3000 });
  };

  await finishNaturally();
  assert.equal(await campaignPage.locator('#next-level').isVisible(), true, 'desert finish offers jungle');
  assert.equal(await campaignPage.locator('#campaign-complete').isVisible(), false);
  const desertSave = JSON.parse(await campaignPage.evaluate(() => localStorage.getItem('dino-drift.progress.v2')));
  assert.equal(desertSave.levels.desert.completed, true, 'real finish persists desert before showing next action');
  const reloadCheck = await campaign.newPage();
  await injectHarness(reloadCheck);
  await reloadCheck.goto(base, { waitUntil: 'networkidle' });
  await reloadCheck.locator('#loading').waitFor({ state: 'hidden', timeout: 30000 });
  assert.equal(await reloadCheck.locator('#level-picker [data-level-id="jungle"]').isEnabled(), true, 'the desert finish unlock survives a fresh page load');
  assert.equal(await reloadCheck.locator('#level-picker [data-level-id="winter"]').isDisabled(), true, 'winter remains locked after only desert');
  await reloadCheck.close();
  await campaignPage.locator('#next-level').click();
  await campaignPage.locator('#loading').waitFor({ state: 'hidden', timeout: 30000 });
  assert.equal(await campaignPage.locator('body').getAttribute('data-phase'), 'ready');
  assert.equal(await campaignPage.locator('#level-title').textContent(), 'Бурная река');
  assert.equal(await campaignPage.locator('#level-region').textContent(), 'ДЖУНГЛИ');
  assert.equal(await campaignPage.locator('#level-picker [data-level-id="jungle"]').getAttribute('aria-pressed'), 'true');
  assert.notEqual(await campaignPage.locator('#fire-panel').getAttribute('data-mode'), 'burning', 'held fire does not carry into the next map');
  const jungleMarker = await campaignPage.locator('.route-checkpoint').first().evaluate(marker => marker.style.left);
  assert.ok(Math.abs(parseFloat(jungleMarker) - (111 / 234 * 100)) < 0.001, `checkpoint marker follows jungle course, got ${jungleMarker}`);
  await campaignPage.locator('#start').click();
  await campaignPage.waitForTimeout(120);
  assert.notEqual(await campaignPage.locator('#fire-panel').getAttribute('data-mode'), 'burning', 'held fire remains released after starting the next map');
  await campaignPage.keyboard.up('Space');
  await finishNaturally();
  assert.equal(await campaignPage.locator('#next-level').isVisible(), true, 'jungle finish offers winter');
  await campaignPage.locator('#next-level').click();
  await campaignPage.locator('#loading').waitFor({ state: 'hidden', timeout: 30000 });
  assert.equal(await campaignPage.locator('#level-title').textContent(), 'Таёжный сплав');
  await campaignPage.locator('#start').click();
  await finishNaturally();
  assert.equal(await campaignPage.locator('#next-level').isVisible(), false, 'winter does not offer a fourth level');
  assert.equal(await campaignPage.locator('#campaign-complete').isVisible(), true);
  const winterSave = JSON.parse(await campaignPage.evaluate(() => localStorage.getItem('dino-drift.progress.v2')));
  assert.equal(winterSave.levels.jungle.completed, true);
  assert.equal(winterSave.levels.winter.completed, true);
  await campaignPage.locator('#restart-finished').click();
  assert.equal(await campaignPage.locator('body').getAttribute('data-phase'), 'playing');
  await campaignPage.keyboard.press('Escape');
  await campaignPage.locator('#back-to-menu').click();
  assert.equal(await campaignPage.locator('#level-picker [data-level-id="winter"]').getAttribute('aria-pressed'), 'true', 'returning to menu preserves selected level');
  assert.deepEqual(errors, [], 'no browser errors');
  await campaign.close();
  console.log('Level checks passed: locked menu, desert → jungle → winter, HUD, persistence, replay and campaign finish.');
} finally {
  await browser.close();
}
