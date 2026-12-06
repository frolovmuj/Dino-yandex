import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
const out = 'output/winter-level'; await mkdir(out, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  await page.route('**/src/main.ts*', route => route.fulfill({ contentType: 'text/javascript', body: '' }));
  await page.goto(`${process.env.BASE_URL ?? 'http://127.0.0.1:5173'}/?quality=low`, { waitUntil: 'domcontentloaded' });
  const hazards = await page.evaluate(async () => {
    const [{ createView }, { createGame }, { WINTER_LEVEL }] = await Promise.all([
      import('/src/scene/view.ts'), import('/src/game/simulation.ts'), import('/src/levels/index.ts'),
    ]);
    document.body.innerHTML = ''; document.body.style.cssText = 'margin:0;overflow:hidden';
    const canvas = document.createElement('canvas'); canvas.style.cssText = 'width:100vw;height:100vh;display:block'; document.body.append(canvas);
    const view = createView(canvas, WINTER_LEVEL), state = createGame(WINTER_LEVEL.course);
    view.render(state,false,0); await view.ready();
    window.__winter = { view, state, course: WINTER_LEVEL.course };
    return WINTER_LEVEL.course.definition.winterHazards;
  });
  for (const format of [{ name:'desktop', width:1280, height:900 }, { name:'portrait', width:390, height:844 }]) {
    await page.setViewportSize(format);
    for (const hazard of hazards) {
      const count = await page.evaluate(async hazard => {
        const { view,state,course } = window.__winter;
        state.z = hazard.z-8; state.x=course.center(state.z); state.elapsed=2-(hazard.phase??0);
        view.resize(); view.render(state,false,0);
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        return view.scene.meshes.filter(m => m.metadata?.kind === hazard.kind && m.isEnabled()).length;
      },hazard);
      assert.ok(count>0, `${hazard.kind} visible in ${format.name}`);
      await page.screenshot({path:`${out}/${hazard.kind}-${format.name}.png`});
    }
  }
  assert.deepEqual(errors,[]);
  await writeFile(`${out}/browser-report.json`,JSON.stringify({hazards,errors},null,2));
  console.log('All four hazards render on the real winter course at desktop and portrait sizes.');
} finally { await browser.close(); }
