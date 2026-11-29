import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';

// Test-only entry point substitutes main.ts: no inspection hooks ship in the game.
const base = process.env.BASE_URL || 'http://127.0.0.1:5173';
const stage = process.env.CAPTURE_STAGE || 'after';
const quality = process.env.QUALITY || 'high';
const output = `artifacts/environment/${stage}`;
await mkdir(output, { recursive: true });
const source = await (await fetch(`${base}/src/scene/view.ts`)).text();
const engineUrl = source.match(/import\s*\{\s*Engine\s*\}\s*from\s*["']([^"']+)["']/)?.[1];
assert.ok(engineUrl, 'Vite exposes the existing Engine import');
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const messages = [];
try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
  const page = await context.newPage();
  page.on('pageerror', e => { messages.push({ type: 'pageerror', text: e.message }); process.stderr.write(e.message + '\n'); });
  page.on('console', m => {
    if (['warning', 'error'].includes(m.type())) messages.push({ type: m.type(), text: m.text() });
  });
  await page.route('**/src/main.ts*', route => route.fulfill({ contentType: 'text/javascript', body: `
    import '/src/style.css';
    import { createView } from '/src/scene/view.ts';
    import { createGame } from '/src/game/simulation.ts';
    import { channelCenter } from '/src/game/course.ts';
    import { Engine } from ${JSON.stringify(engineUrl)};
    const canvas = document.querySelector('#game');
    const view = createView(canvas), state = createGame(), engine = Engine.LastCreatedEngine;
    const scene = engine.scenes[0];
    let clock = 0;
    const render = dt => {
      engine._drawCalls.fetchNewFrame();
      view.render(state, state.fire.burning, dt); clock += dt;
    };
    window.__environment = { view, state, engine, scene, render, channelCenter, get clock() { return clock; } };
    render(1/60); await view.ready(); render(1/60);
    document.querySelector('#loading').hidden = true;
  ` }));
  await page.goto(`${base}/?quality=${quality}`, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.__environment, undefined, { timeout: 60000 });
  const shots = [
    ['start', 4, 0, 'ready', false],
    ['middle', 59, 24, 'playing', false],
    ['checkpoint', 99, 41, 'playing', false],
    ['barrier', 153, 60, 'playing', true],
    ['finish', 210, 84, 'playing', true],
    ['fire', 42, 17, 'playing', false],
    ['pause', 99, 41, 'paused', false],
  ];
  for (const [name, z, elapsed, phase, checkpoint] of shots) {
    await page.evaluate(({ name, z, elapsed, phase, checkpoint }) => {
      const e = window.__environment, s = e.state;
      Object.assign(s, { x: e.channelCenter(z), z, elapsed, phase, checkpoint, vx: 0, vz: name === 'fire' ? 5 : 0.65 });
      Object.assign(s.fire, { burning: name === 'fire', intensity: name === 'fire' ? 0.8 : 0, heat: name === 'fire' ? 0.25 : 0 });
      document.body.dataset.phase = phase;
      document.querySelector('#intro').hidden = phase !== 'ready';
      document.querySelector('#pause-overlay').hidden = phase !== 'paused';
      document.querySelector('#timer').textContent = '01:' + String(elapsed % 60).padStart(2, '0') + '.0';
      document.querySelector('#route-fill').style.width = ((z - 4) / 214 * 100) + '%';
      // Settle the camera/animation deterministically, without advancing gameplay.
      for (let i = 0; i < 48; i++) e.render(1 / 60);
    }, { name, z, elapsed, phase, checkpoint });
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => { window.__environment.render(0); resolve(); })));
    await page.screenshot({ path: `${output}/${quality}-${name}.png` });
  }
  const inspection = await page.evaluate(() => {
    const { scene, engine, view, render, state } = window.__environment;
    const river = scene.getMeshByName('river');
    const badNormals = scene.meshes.filter(m => ['canyon wall', 'plateau'].includes(m.name)).map(m => {
      const n = m.getVerticesData('normal');
      let down = 0, total = 0;
      for (let i = 1; i < n.length; i += 3) { total++; if (n[i] < -0.001) down++; }
      return { name: m.name, down, total };
    });
    const shadows = scene.lights.find(l => l.name === 'afternoon sun').getShadowGenerator();
    const casterNames = shadows.getShadowMap().renderList.map(m => m.name);
    const fireCasters = casterNames.filter(n => /fire|flame|spark|ash|wake/.test(n));
    const sourceMeshes = scene.meshes.filter(m => m.instances?.length).map(m => ({ name: m.name, instances: m.instances.length, origin: m.position.length() < 0.001 }));
    state.phase = 'paused'; render(0);
    return {
      renderSize: [engine.getRenderWidth(), engine.getRenderHeight()],
      gpu: engine.getGlInfo(), webGL: engine.webGLVersion,
      ready: scene.isReady(), riverReady: river.material.isReady(river),
      edges: river.getVerticesData('edge').length, normals: badNormals, sourceMeshes,
      casterNames, fireCasters, meshCount: scene.meshes.length,
      aim: view.aimAt(innerWidth / 2, innerHeight / 2),
    };
  });
  if (stage !== 'before') {
    assert.equal(inspection.ready, true);
    const cap = quality === 'low' ? 1 : quality === 'medium' ? 1.5 : 2;
    assert.deepEqual(inspection.renderSize, [1440 * cap, 900 * cap], 'quality respects DPR without rendering below CSS resolution');
    assert.equal(inspection.riverReady, true);
    assert.ok(inspection.edges > 0);
    assert.ok(inspection.normals.every(n => n.down === 0), 'terrain never faces down');
    assert.deepEqual(inspection.fireCasters, [], 'transparent effects never cast shadows');
    assert.ok(inspection.casterNames.some(n => n.startsWith('dino-')), 'dino actually casts shadows');
    assert.ok(inspection.sourceMeshes.every(m => !m.origin), 'scatter sources occupy their first placement');
    assert.ok(Math.abs(inspection.aim.x) < 0.05 && Math.abs(inspection.aim.z - 6) < 0.1, 'DPR 2 center ray reaches the camera target');
  }
  const performance = [];
  for (const [label, z, fire] of [['middle', 59, false], ['fire', 42, true], ['barrier', 153, false]]) {
    const metrics = await page.evaluate(async ({ label, z, fire }) => {
      const e = window.__environment;
      Object.assign(e.state, { x: e.channelCenter(z), z, phase: 'playing' });
      Object.assign(e.state.fire, { burning: fire, intensity: fire ? 0.8 : 0 });
      const frames = [], calls = [], active = [];
      let previous = performance.now();
      for (let i = 0; i < 150; i++) {
        await new Promise(resolve => requestAnimationFrame(resolve));
        const now = performance.now();
        e.engine.beginFrame();
        e.render(Math.min((now - previous) / 1000, 0.075));
        e.engine.endFrame();
        if (i >= 30) { frames.push(now - previous); calls.push(e.engine._drawCalls.current); active.push(e.scene.getActiveMeshes().length); }
        previous = now;
      }
      const mean = a => a.reduce((x, y) => x + y, 0) / a.length;
      const sorted = [...frames].sort((a, b) => a - b);
      return { label, engineFps: e.engine.getFps(), measuredFps: 1000 / mean(frames), p95FrameMs: sorted[Math.floor(sorted.length * 0.95)], drawCalls: mean(calls), activeMeshes: mean(active) };
    }, { label, z, fire });
    performance.push(metrics);
  }
  await page.setViewportSize({ width: 1000, height: 700 });
  const resized = await page.evaluate(() => {
    const e = window.__environment; e.view.resize(); e.render(0);
    return { size: [e.engine.getRenderWidth(), e.engine.getRenderHeight()], aim: e.view.aimAt(innerWidth / 2, innerHeight / 2) };
  });
  assert.ok(Math.abs(resized.aim.x) < 0.05 && Math.abs(resized.aim.z - 6) < 0.1, 'resized center ray');
  await writeFile(`${output}/${quality}-report.json`, JSON.stringify({ stage, quality, inspection, performance, resized, messages }, null, 2));
  if (stage !== 'before') assert.deepEqual(messages, [], 'no WebGL, shader or Babylon warnings/errors');
  console.log(JSON.stringify({ stage, quality, gpu: inspection.gpu, renderSize: inspection.renderSize, performance, messages }, null, 2));
} finally { await browser.close(); }
