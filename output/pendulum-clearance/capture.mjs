import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
const browser = await chromium.launch({ channel: 'chrome', headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.route('**/src/main.ts*', route => route.fulfill({ contentType: 'text/javascript', body: '' }));
  await page.goto('http://127.0.0.1:5186/?quality=high', { waitUntil: 'domcontentloaded' });
  const result = await page.evaluate(async () => {
    const [{ createView }, { createGame }, { WINTER_LEVEL }] = await Promise.all([
      import('/src/scene/view.ts'), import('/src/game/simulation.ts'), import('/src/levels/index.ts'),
    ]);
    document.body.replaceChildren();
    document.body.style.cssText = 'margin:0;overflow:hidden';
    const canvas = document.createElement('canvas');
    canvas.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;display:block';
    document.body.append(canvas);
    const view = createView(canvas, WINTER_LEVEL);
    await view.ready();
    const hazard = WINTER_LEVEL.course.pendulums.find(p => p.motion === 'hanging-log');
    const state = createGame(WINTER_LEVEL.course);
    state.phase = 'playing'; state.z = hazard.z - 10; state.x = WINTER_LEVEL.course.center(hazard.z);
    window.captureSwing = async elapsed => {
      state.elapsed = elapsed;
      view.render(state, false, 0);
      view.render(state, false, 0);
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    };
    return { z: hazard.z, period: hazard.period, x: state.x };
  });
  for (const [label, elapsed] of [['left', result.period / 4], ['right', 3 * result.period / 4]]) {
    await page.evaluate(t => window.captureSwing(t), elapsed);
    await page.screenshot({ path: `output/pendulum-clearance/${label}.png` });
  }
  assert.deepEqual(errors, []);
  console.log(JSON.stringify({ ...result, screenshots: ['left.png', 'right.png'], errors }));
} finally { await browser.close(); }
