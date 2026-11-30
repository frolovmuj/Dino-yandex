import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';

const base = process.env.BASE_URL ?? 'http://127.0.0.1:5173';
const levelId = process.env.LEVEL_ID ?? 'desert';
const quality = process.env.QUALITY ?? 'high';
const output = `artifacts/lighting/${levelId}-${quality}${process.env.NO_HDR === '1' ? '-ldr' : ''}`;
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 480, height: 800 } });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (['warning', 'error'].includes(message.type())) errors.push(message.text()); });
  await page.route('**/src/main.ts*', route => route.fulfill({ contentType: 'text/javascript', body: '' }));
  await page.goto(`${base}/?quality=${quality}`, { waitUntil: 'networkidle' });
  const report = await page.evaluate(async ({ base, levelId, noHdr }) => {
    const source = await (await fetch(`${base}/src/scene/view.ts`)).text();
    const engineUrl = source.match(/import\s*\{\s*Engine\s*\}\s*from\s*["']([^"']+)["']/)[1];
    const root = engineUrl.slice(0, engineUrl.lastIndexOf('/') + 1);
    const [{ createView }, { createGame }, { getLevel }, { Engine }, { MeshBuilder }] = await Promise.all([
      import('/src/scene/view.ts'), import('/src/game/simulation.ts'), import('/src/levels/index.ts'),
      import(engineUrl), import(`${root}@babylonjs_core_Meshes_meshBuilder__js.js`),
    ]);
    if (noHdr) {
      const getCaps = Engine.prototype.getCaps;
      Engine.prototype.getCaps = function () {
        const caps = getCaps.call(this); caps.textureHalfFloatRender = false; caps.textureFloatRender = false; return caps;
      };
    }
    document.body.innerHTML = '<canvas style="position:fixed;inset:0;width:100%;height:100%"></canvas>';
    const level = getLevel(levelId), state = createGame(level.course);
    const view = createView(document.querySelector('canvas'), level);
    view.render(state, false, 0); await view.ready();
    const scene = view.scene, engine = Engine.LastCreatedEngine;
    const river = scene.getMeshByName('river');
    const shadow = scene.getLightByName('afternoon sun').getShadowGenerator();
    const originalCasters = [...shadow.getShadowMap().renderList];
    const terrainCasters = originalCasters.filter(m => m.metadata?.role === 'terrain').length;
    const raftCasts = originalCasters.some(m => m.name === 'round wooden deck');
    const fireCasters = originalCasters.filter(m => /flame|fire|mouth glow|spark|ash/.test(m.name)).map(m => m.name);
    // Isolate water so the changed pixels can only be the cube's cast shadow.
    const visible = scene.meshes.map(mesh => [mesh, mesh.isVisible]);
    for (const [mesh] of visible) mesh.isVisible = mesh === river;
    const cube = MeshBuilder.CreateBox('lighting test occluder', { size: 3 }, scene);
    cube.position.set(0, 4, state.z + 7);
    shadow.getShadowMap().renderList = [cube];
    for (let i = 0; i < 4; i++) view.render(state, false, 0);
    const shaded = await engine.readPixels(0, 0, engine.getRenderWidth(), engine.getRenderHeight());
    shadow.getShadowMap().renderList = [];
    for (let i = 0; i < 4; i++) view.render(state, false, 0);
    const unshaded = await engine.readPixels(0, 0, engine.getRenderWidth(), engine.getRenderHeight());
    let darkenedPixels = 0, maxDifference = 0;
    for (let i = 0; i < shaded.length; i += 4) {
      const difference = (unshaded[i] + unshaded[i + 1] + unshaded[i + 2] - shaded[i] - shaded[i + 1] - shaded[i + 2]) / 3;
      if (difference > 3) darkenedPixels++;
      maxDifference = Math.max(maxDifference, difference);
    }
    view.render(state, false, 1);
    const flowing = await engine.readPixels(0, 0, engine.getRenderWidth(), engine.getRenderHeight());
    let animatedPixels = 0;
    for (let i = 0; i < flowing.length; i += 4) {
      if (Math.abs(flowing[i] - unshaded[i]) + Math.abs(flowing[i + 1] - unshaded[i + 1]) + Math.abs(flowing[i + 2] - unshaded[i + 2]) > 6) animatedPixels++;
    }
    cube.dispose();
    shadow.getShadowMap().renderList = originalCasters;
    for (const [mesh, value] of visible) mesh.isVisible = value;
    view.render(state, false, 0);
    window.__lighting = { view, state, course: level.course };
    return { darkenedPixels, maxDifference, animatedPixels, terrainCasters, raftCasts, fireCasters,
      renderSize: [engine.getRenderWidth(), engine.getRenderHeight()] };
  }, { base, levelId, noHdr: process.env.NO_HDR === '1' });
  await page.screenshot({ path: `${output}/portrait.png` });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.evaluate(async () => {
    const { view, state } = window.__lighting; view.resize();
    for (let i = 0; i < 4; i++) {
      view.render(state, false, 0);
      await new Promise(resolve => requestAnimationFrame(resolve));
    }
  });
  await page.screenshot({ path: `${output}/desktop.png` });
  await writeFile(`${output}/report.json`, JSON.stringify({ levelId, quality, ...report, errors }, null, 2));
  console.log(JSON.stringify({ levelId, quality, ...report, errors }));
  assert.deepEqual(errors, [], 'no browser or shader errors');
  assert.deepEqual(report.fireCasters, [], 'fire effects never cast solid shadows, even when initially opaque');
  assert.ok(report.darkenedPixels > 100, `water receives visible shadows: ${report.darkenedPixels} darkened pixels`);
  assert.ok(report.maxDifference > 20, `sunlit and shaded water remain clearly distinct: ${report.maxDifference}`);
  assert.ok(report.terrainCasters > 0, 'terrain casts shadows');
  assert.ok(report.raftCasts, 'raft casts a shadow');
  assert.ok(report.animatedPixels > 100, 'procedural water keeps flowing');
} finally { await browser.close(); }
