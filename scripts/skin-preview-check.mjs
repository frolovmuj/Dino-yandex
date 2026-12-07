import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';

const base = process.env.BASE_URL || 'http://127.0.0.1:5173';
const output = process.env.OUTPUT_DIR || 'output/skin-previews/full-set';
const newSkins = ['blueberry', 'watermelon', 'captain', 'volcano', 'king'];
const allSkins = [...newSkins, 'mandarin', 'ice'];
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const errors = [], checked = [];
const waitForSkin = async (page, id) => {
  await page.waitForFunction(skinId => {
    const canvas = document.querySelector('#skin-preview-canvas');
    return canvas?.dataset.skinId === skinId && canvas.dataset.ready === 'true'
      && window.__skinPreview?.entries.length === 1;
  }, id, { timeout: 30000 });
};

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1100 }, deviceScaleFactor: 1 });
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(`${base}/skin-preview.html`, { waitUntil: 'networkidle' });
  await waitForSkin(page, 'blueberry');
  assert.equal(await page.locator('[data-skin-select]').count(), 7);
  const presets = await page.evaluate(() => window.__skinPreview.skins);
  for (const id of allSkins) {
    await page.locator(`[data-skin-select="${id}"]`).click();
    await waitForSkin(page, id);
    assert.equal(await page.locator('canvas[data-skin-id]').count(), 1, 'gallery uses one WebGL canvas');
    const canvas = page.locator('#skin-preview-canvas');
    await canvas.screenshot({ path: `${output}/${id}.png` });
    await page.locator('#skin-view').click();
    await page.waitForTimeout(120);
    await canvas.screenshot({ path: `${output}/${id}-back.png` });
    await page.locator('#skin-reset').click();
    checked.push(`${id}: front, back and reset render`);
  }

  await page.evaluate(async ids => {
    await Promise.race([
      Promise.all(ids.map(id => window.__skinPreview.selectSkin(id))),
      new Promise((_, reject) => setTimeout(() => reject(new Error('Cancelled skin selections did not settle')), 10000)),
    ]);
  }, [...allSkins, 'blueberry']);
  await waitForSkin(page, 'blueberry');
  assert.equal(await page.locator('[data-skin-select="blueberry"]').getAttribute('aria-pressed'), 'true');
  checked.push('Rapid switching keeps the last selection and one active scene');

  const canvas = page.locator('#skin-preview-canvas');
  const initial = await page.evaluate(() => {
    const { alpha, beta, radius } = window.__skinPreview.entries[0].camera;
    return { alpha, beta, radius };
  });
  const before = await canvas.screenshot();
  const rect = await canvas.boundingBox();
  await page.mouse.move(rect.x + rect.width * 0.6, rect.y + rect.height * 0.5);
  await page.mouse.down();
  await page.mouse.move(rect.x + rect.width * 0.3, rect.y + rect.height * 0.5, { steps: 15 });
  await page.mouse.up();
  await page.waitForTimeout(300);
  assert.equal(before.equals(await canvas.screenshot()), false, 'drag rotates the model');
  await page.locator('#skin-reset').click();
  await page.waitForTimeout(300);
  const reset = await page.evaluate(() => {
    const { alpha, beta, radius } = window.__skinPreview.entries[0].camera;
    return { alpha, beta, radius };
  });
  for (const key of ['alpha', 'beta', 'radius']) assert.ok(Math.abs(initial[key] - reset[key]) < 0.000001, `reset restores camera ${key}`);
  checked.push('Drag and camera reset work after switching skins');
  await page.screenshot({ path: `${output}/gallery.png`, fullPage: true });
  await page.close();

  const mobile = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  mobile.on('pageerror', error => errors.push(error.message));
  await mobile.goto(`${base}/skin-preview.html?skin=king`, { waitUntil: 'networkidle' });
  await waitForSkin(mobile, 'king');
  assert.equal(await mobile.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  await mobile.locator('[data-skin-select="watermelon"]').tap();
  await waitForSkin(mobile, 'watermelon');
  await mobile.screenshot({ path: `${output}/mobile.png`, fullPage: true });
  checked.push('Mobile deep link, selection and layout work');
  await mobile.close();

  const captions = {
    blueberry: 'Ягодный венец, листья и гроздь на хвосте',
    watermelon: 'Полосатая кожура, дольки и семечки',
    captain: 'Фуражка, морской воротник и спасательный круг',
    volcano: 'Обсидиановая броня и лавовые трещины',
    king: 'Корона, мантия и золотые наплечники',
  };
  const cards = newSkins.map(id => {
    const skin = presets.find(item => item.id === id);
    return `<figure><img src="${id}.png" alt="${skin.name}"><figcaption><h2>${skin.name}</h2><p>${captions[id]}</p></figcaption></figure>`;
  }).join('');
  await writeFile(`${output}/review.html`, `<!doctype html><html lang="ru"><meta charset="utf-8"><title>Пять новых скинов</title><style>*{box-sizing:border-box}body{margin:0;padding:28px;background:#f7f0e4;color:#183d3d;font:700 16px 'Trebuchet MS',Arial,sans-serif}header{margin:0 0 24px}h1{font-size:34px;margin:0 0 8px}header p{margin:0;color:#5e736b}.grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:18px}figure{margin:0;overflow:hidden;border:2px solid #d8d3be;border-radius:20px;background:#fffaf1}img{display:block;width:100%;height:330px;object-fit:contain;background:#f3ebdd}figcaption{padding:14px 18px 18px}h2{margin:0 0 7px;font-size:25px}p{margin:0;font-size:14px;line-height:1.35}</style><header><h1>Пять новых скинов</h1><p>Отдельное 3D-превью · в игру не добавлены</p></header><div class="grid">${cards}</div></html>`);
  const board = await browser.newPage({ viewport: { width: 1500, height: 1100 }, deviceScaleFactor: 1 });
  await board.goto(`${base}/${output.replaceAll('\\', '/')}/review.html`, { waitUntil: 'networkidle' });
  await board.screenshot({ path: `${output}/collection.png`, fullPage: true });
  await board.close();
  assert.deepEqual(errors, []);
  await writeFile(`${output}/review.json`, JSON.stringify({ checked, errors }, null, 2));
  console.log(JSON.stringify({ checked, errors }, null, 2));
} finally { await browser.close(); }
