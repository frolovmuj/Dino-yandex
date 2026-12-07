import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';

const browser = await chromium.launch({ channel: 'chrome', headless: true });
const errors = [], results = [];
const base = process.env.BASE_URL || 'http://127.0.0.1:5173';
await mkdir('artifacts/skins', { recursive: true });
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(base, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__dinoDebug?.view && document.querySelector('#loading').hidden, null, { timeout: 60000 });
  const baseline = await page.evaluate(() => {
    const { session, view } = window.__dinoDebug;
    session.progress.coins = 20000;
    return { meshes: view.scene.meshes.length, materials: view.scene.materials.length, textures: view.scene.textures.length, nodes: view.scene.transformNodes.length };
  });
  await page.locator('#shop-open').click();
  const names = ['Черничный', 'Арбузик', 'Капитан', 'Вулкан', 'Король сплава', 'Мандарин', 'Ледышка'];
  for (let index = 0; index < names.length; index++) {
    const id = `skin-${index + 1}`;
    await page.locator(`button[data-skin-id="${id}"]`).click();
    await page.waitForFunction(id => window.__dinoDebug.view.scene.getTransformNodeByName('supplied-dinosaur')?.metadata?.skinId === id, id);
    const model = await page.evaluate(() => {
      const { scene } = window.__dinoDebug.view;
      const root = scene.getTransformNodeByName('supplied-dinosaur');
      const candidates = scene.getActiveMeshCandidates();
      const meshes = root.getChildMeshes();
      return { name: root.metadata.skinName, count: meshes.length, rendered: meshes.every(mesh => candidates.data.slice(0, candidates.length).includes(mesh)), flame: scene.getTransformNodeByName('mouth-flame').parent.name };
    });
    assert.equal(model.name, names[index]);
    assert.ok(model.count > 60);
    assert.equal(model.rendered, true);
    assert.equal(model.flame, 'dino-mouth-emitter');
    assert.ok(!(await page.locator('#shop-status').textContent()).includes('позже'));
    await page.screenshot({ path: `artifacts/skins/${id}-shop.png` });
    await page.locator('#shop-close').click();
    await page.locator('#start').click();
    await page.keyboard.down('Space');
    await page.waitForTimeout(250);
    assert.equal(await page.evaluate(() => window.__dinoDebug.view.scene.getTransformNodeByName('mouth-flame').isEnabled()), true);
    await page.keyboard.up('Space');
    await page.keyboard.press('Escape');
    await page.locator('#back-to-menu').click();
    await page.locator('#shop-open').click();
    results.push({ id, ...model });
  }
  console.log('All seven models and fire checked');
  await page.evaluate(() => window.__dinoDebug.flushProfile());
  console.log('Reloading saved skin');
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__dinoDebug?.view && document.querySelector('#loading').hidden, null, { timeout: 60000 });
  assert.equal(await page.evaluate(() => window.__dinoDebug.view.scene.getTransformNodeByName('supplied-dinosaur').metadata.skinId), 'skin-7');
  console.log('Switching to winter');
  await page.evaluate(async () => { await Promise.race([window.__dinoDebug.session.selectLevel('winter'), new Promise((_, reject) => setTimeout(() => reject(new Error('Winter transition timeout')), 30000))]); });
  assert.equal(await page.evaluate(() => window.__dinoDebug.view.scene.getTransformNodeByName('supplied-dinosaur').metadata.skinId), 'skin-7');
  console.log('Switching to desert');
  await page.evaluate(async () => { await Promise.race([window.__dinoDebug.session.selectLevel('desert'), new Promise((_, reject) => setTimeout(() => reject(new Error('Desert transition timeout')), 30000))]); });
  await page.locator('#shop-open').click();
  await page.locator('button[data-skin-id="default"]').click();
  const restored = await page.evaluate(() => {
    const { scene } = window.__dinoDebug.view;
    return { meshes: scene.meshes.length, materials: scene.materials.length, textures: scene.textures.length, nodes: scene.transformNodes.length };
  });
  assert.deepEqual(restored, baseline, 'returning to default releases skin resources');
  await page.locator('button[data-skin-id="skin-5"]').click();
  await page.locator('#shop-close').click();
  await page.locator('#start').click();
  await page.screenshot({ path: 'artifacts/skins/king-game.png' });
  assert.deepEqual(errors, []);
  await writeFile('artifacts/skins/report.json', JSON.stringify({ results, restored, errors }, null, 2));
  console.log(JSON.stringify({ results, restored, errors }, null, 2));
} finally { await browser.close(); }
