import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, readFile } from 'node:fs/promises';

const levelId = process.env.LEVEL_ID ?? 'jungle';
const quality = process.env.QUALITY ?? process.argv[2] ?? 'high';
const format = process.argv[3] ?? 'desktop';
const base = process.env.BASE_URL ?? 'http://127.0.0.1:5173';
assert.ok(['desert', 'jungle', 'winter'].includes(levelId), `unknown LEVEL_ID: ${levelId}`);
assert.ok(['low', 'medium', 'high'].includes(quality), 'quality must be low, medium, or high');
assert.ok(['desktop', 'portrait'].includes(format), 'format must be desktop or portrait');
const viewport = format === 'desktop'
  ? { width: 1440, height: 900, deviceScaleFactor: 2 }
  : { width: 390, height: 844, deviceScaleFactor: 1 };
const out = `artifacts/three-levels/${levelId}-${format}-${quality}`;
await mkdir(out, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true });
try {
  const page = await browser.newPage({
    viewport: { width: viewport.width, height: viewport.height },
    deviceScaleFactor: viewport.deviceScaleFactor,
  });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  await page.route('**/src/main.ts*', route => route.fulfill({ contentType: 'text/javascript', body: '' }));
  await page.addInitScript(id => { window.__captureLevelId = id; }, levelId);
  await page.goto(`${base}/?quality=${quality}`, { waitUntil: 'domcontentloaded' });
  const result = await page.evaluate(async () => {
    const [{ createView }, { createGame }, { getLevel, isLevelId }] = await Promise.all([
      import('/src/scene/view.ts'), import('/src/game/simulation.ts'), import('/src/levels/index.ts'),
    ]);
    if (!isLevelId(window.__captureLevelId)) throw new Error(`Unknown level id: ${window.__captureLevelId}`);
    const level = getLevel(window.__captureLevelId);
    document.body.style.cssText = 'margin:0;overflow:hidden;background:#153f38';
    const canvas = document.createElement('canvas');
    canvas.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;display:block';
    document.body.append(canvas);
    const view = createView(canvas, level);
    const state = createGame(level.course);
    view.render(state, false, 0);
    await view.ready();
    window.__capture = { view, state, course: level.course };
    return { meshCount: view.scene.meshes.length,
      positions: { start: level.course.definition.startZ + 8,
        middle: level.course.definition.checkpointZ + 7,
        finish: level.course.definition.finishZ - 6 },
      actualViewport: { width: innerWidth, height: innerHeight, devicePixelRatio } };
  });
  assert.deepEqual(result.actualViewport, {
    width: viewport.width, height: viewport.height, devicePixelRatio: viewport.deviceScaleFactor,
  }, 'browser viewport matches requested capture size');
  const hashes = [];
  for (const [label, z] of Object.entries(result.positions)) {
    await page.evaluate(async ({ z }) => {
      const { view, state, course } = window.__capture;
      state.z = z; state.x = course.center(z);
      state.checkpoint = z >= course.definition.checkpointZ;
      state.elapsed = z / Math.max(0.1, course.definition.currentSpeed);
      view.render(state, false, 1 / 60);
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    }, { z });
    const path = `${out}/${label}.png`;
    await page.screenshot({ path });
    hashes.push(createHash('sha256').update(await readFile(path)).digest('hex'));
  }
  assert.equal(new Set(hashes).size, hashes.length, `capture frames must differ, got ${hashes.join(',')}`);
  assert.deepEqual(errors, [], `browser errors: ${JSON.stringify(errors)}`);
  console.log(JSON.stringify({ quality, format, viewport, ...result, hashes, errors }));
} finally {
  await browser.close();
}
