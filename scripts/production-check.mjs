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
    server.on('error', error => { clearTimeout(timeout); reject(error); });
    server.on('exit', code => { clearTimeout(timeout); reject(new Error(`Preview exited: ${code}`)); });
  });
  browser = await chromium.launch({ channel: 'chrome', headless: true });
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });
  await page.goto('http://127.0.0.1:4173', { waitUntil: 'networkidle' });
  await page.locator('#loading').waitFor({ state: 'hidden', timeout: 30000 });
  await page.locator('#start').click();
  await page.keyboard.down('Space');
  await page.waitForFunction(() => parseFloat(document.querySelector('#speed').textContent) > 1.5);
  await page.keyboard.up('Space');
  await mkdir('artifacts', { recursive: true });
  await page.screenshot({ path: 'artifacts/production-playing.png' });
  assert.deepEqual(errors, []);
  console.log('Production build browser check passed: shaders loaded, scene rendered, thrust works, no browser errors.');
} finally {
  if (browser) await browser.close();
  server.kill('SIGTERM');
}
