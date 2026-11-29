import { spawn } from 'node:child_process';
import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';

const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--host', '127.0.0.1', '--port', '4173', '--strictPort'], { stdio: ['ignore', 'pipe', 'pipe'] });
let browser;
try {
  await new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error('Preview startup timeout')), 15000);
    server.stdout.on('data', data => { if (data.toString().includes('4173')) { clearTimeout(timeout); resolve(); } });
    server.stderr.on('data', data => { if (data.toString().includes('EADDRINUSE')) { clearTimeout(timeout); reject(new Error('Preview port 4173 is already in use')); } });
    server.on('error', error => { clearTimeout(timeout); reject(error); });
    server.on('exit', code => { clearTimeout(timeout); reject(new Error(`Preview exited: ${code}`)); });
  });
  browser = await chromium.launch({ channel: 'chrome', headless: true });
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 });
  await context.addInitScript(() => localStorage.setItem('dino-drift.progress.v1', JSON.stringify({
    version: 1,
    levels: {
      desert: { completed: true, bestTime: 42 },
      jungle: { completed: true, bestTime: 54 },
      winter: { completed: true, bestTime: 65 },
    },
  })));
  const page = await context.newPage();
  const errors = [], failedResponses = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text().slice(0, 240)); });
  page.on('response', response => { if (response.status() >= 400) failedResponses.push({ status: response.status(), url: response.url() }); });
  await page.goto('http://127.0.0.1:4173', { waitUntil: 'networkidle' });
  await page.locator('#loading').waitFor({ state: 'hidden', timeout: 30000 });
  const cards = page.locator('#level-picker [data-level-id]');
  assert.equal(await cards.count(), 3);
  const screenshots = [];
  for (const [id, title, region] of [
    ['desert', 'Тихая заводь', 'КАНЬОН'],
    ['jungle', 'Бурная река', 'ДЖУНГЛИ'],
    ['winter', 'Таёжный сплав', 'ЗИМА'],
  ]) {
    await page.locator(`#level-picker [data-level-id="${id}"]`).click();
    await page.locator('#loading').waitFor({ state: 'hidden', timeout: 30000 });
    assert.equal(await page.locator('#level-title').textContent(), title, `${id} title`);
    assert.equal(await page.locator('#level-region').textContent(), region, `${id} region label`);
    await page.locator('#start').click();
    const routeBeforePointerInput = await page.locator('#route-fill').evaluate(el => parseFloat(el.style.width) || 0);
    await page.mouse.move(720, 500);
    await page.keyboard.down('Space');
    await page.waitForFunction(() => parseFloat(document.querySelector('#speed').textContent) > 1.5, undefined, { timeout: 5000 });
    await page.waitForFunction(previous => (parseFloat(document.querySelector('#route-fill').style.width) || 0) > previous,
      routeBeforePointerInput, { timeout: 5000 });
    await page.keyboard.up('Space');
    assert.equal(await page.locator('body').getAttribute('data-phase'), 'playing', `${id} enters play`);
    await mkdir('artifacts/three-levels/production', { recursive: true });
    const shot = `artifacts/three-levels/production/${id}.png`;
    await page.screenshot({ path: shot });
    screenshots.push(shot);
    const timerBeforePause = await page.locator('#timer').textContent();
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('body').getAttribute('data-phase'), 'paused', `${id} pauses by keyboard`);
    await page.waitForTimeout(350);
    assert.equal(await page.locator('#timer').textContent(), timerBeforePause, `${id} timer stays still on pause`);
    await page.locator('#back-to-menu').click();
    assert.equal(await page.locator('body').getAttribute('data-phase'), 'ready', `${id} returns to menu`);
    assert.equal(await page.locator(`#level-picker [data-level-id="${id}"]`).getAttribute('aria-pressed'), 'true');
  }
  const loadedSourceImports = await page.evaluate(() => performance.getEntriesByType('resource').map(x => x.name).filter(x => /\/src\//.test(x)));
  assert.deepEqual(loadedSourceImports, [], 'production route must not import development source modules');
  assert.deepEqual(failedResponses, [], `failed network responses: ${JSON.stringify(failedResponses)}`);
  assert.deepEqual(errors, [], `browser/WebGL errors: ${JSON.stringify(errors)}`);
  await context.close();
  console.log(JSON.stringify({ maps: ['desert', 'jungle', 'winter'], seededProgress: true,
    sourceImports: loadedSourceImports, failedResponses, errors, screenshots }));
} finally {
  if (browser) await browser.close();
  server.kill('SIGTERM');
}
