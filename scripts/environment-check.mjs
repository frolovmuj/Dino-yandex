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
    import { channelCenter, channelHalfWidth, ROCKS } from '/src/game/course.ts';
    import { Engine } from ${JSON.stringify(engineUrl)};
    if (${process.env.NO_HDR === '1'}) {
      const getCaps = Engine.prototype.getCaps;
      Engine.prototype.getCaps = function() {
        const caps = getCaps.call(this); caps.textureHalfFloatRender = false; caps.textureFloatRender = false; return caps;
      };
    }
    const canvas = document.querySelector('#game');
    const view = createView(canvas), state = createGame(), engine = Engine.LastCreatedEngine;
    const scene = engine.scenes[0];
    let clock = 0;
    const render = dt => {
      engine._drawCalls.fetchNewFrame();
      view.render(state, state.fire.burning, dt); clock += dt;
    };
    window.__environment = { view, state, engine, scene, render, channelCenter, channelHalfWidth, ROCKS, get clock() { return clock; } };
    render(1/60); await view.ready(); render(1/60);
    document.querySelector('#loading').hidden = true;
  ` }));
  await page.goto(`${base}/?quality=${quality}`, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.__environment, undefined, { timeout: 60000 });
  const shots = [
    ['start', 4, 0, 'ready', false],
    ['middle', 116, 46, 'playing', true],
    ['checkpoint', 99, 41, 'playing', false],
    ['barrier', 153, 60, 'playing', true],
    ['finish', 210, 84, 'playing', true],
    ['fire', 42, 17, 'playing', false],
    ['pause', 99, 41, 'paused', false],
  ];
  for (const [name, z, elapsed, phase, checkpoint] of shots) {
    await page.evaluate(({ name, z, elapsed, phase, checkpoint }) => {
      const e = window.__environment, s = e.state;
      Object.assign(s, { x: e.channelCenter(z), z, elapsed, phase, checkpoint, vx: 0, vz: name === 'fire' ? 5 : 0.65, aimX: name === 'fire' ? 0.8 : 0, aimZ: name === 'fire' ? 0.6 : 1 });
      Object.assign(s.fire, { burning: name === 'fire', intensity: name === 'fire' ? 0.8 : 0, heat: name === 'fire' ? 0.25 : 0 });
      document.body.dataset.phase = phase;
      document.querySelector('#intro').hidden = phase !== 'ready';
      document.querySelector('#pause-overlay').hidden = phase !== 'paused';
      document.querySelector('#timer').textContent = String(Math.floor(elapsed / 60)).padStart(2, '0') + ':' + String(elapsed % 60).padStart(2, '0') + '.0';
      document.querySelector('#status').textContent = phase === 'ready' ? 'Готов к приключению' : phase === 'paused' ? 'Небольшая передышка' : name === 'fire' ? 'Огненный дино-вперёд!' : 'Течение несёт плот';
      document.querySelector('#speed').innerHTML = (name === 'fire' ? '5.0' : phase === 'ready' ? '0.0' : '0.7') + ' <small>м/с</small>';
      const progress = ((z - 4) / 214 * 100) + '%';
      document.querySelector('#route-fill').style.width = progress;
      document.querySelector('#route-dino').style.left = progress;
      document.querySelector('#fire-value').textContent = name === 'fire' ? '25%' : '0%';
      document.querySelector('#fire-fill').style.transform = name === 'fire' ? 'scaleX(0.25)' : 'scaleX(0)';
      // Settle the camera/animation deterministically, without advancing gameplay.
      for (let i = 0; i < 48; i++) e.render(1 / 60);
    }, { name, z, elapsed, phase, checkpoint });
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => { window.__environment.render(0); resolve(); })));
    await page.screenshot({ path: `${output}/${quality}-${name}.png` });
  }
  const inspection = await page.evaluate(() => {
    const { scene, engine, view, render, state, ROCKS, channelCenter, channelHalfWidth } = window.__environment;
    const river = scene.getMeshByName('river');
    const badNormals = scene.meshes.filter(m => ['canyon wall', 'plateau'].includes(m.name)).map(m => {
      const n = m.getVerticesData('normal');
      let down = 0, total = 0;
      for (let i = 1; i < n.length; i += 3) { total++; if (n[i] < -0.001) down++; }
      return { name: m.name, down, total };
    });
    const shadows = scene.lights.find(l => l.name === 'afternoon sun').getShadowGenerator();
    const casterMeshes = shadows.getShadowMap().renderList;
    const casterNames = casterMeshes.map(m => m.name);
    const missingInstanceCasters = scene.meshes.filter(m => m.sourceMesh && casterMeshes.includes(m.sourceMesh) && !casterMeshes.includes(m)).length;
    const fireCasters = casterNames.filter(n => /fire|flame|spark|ash|wake/.test(n));
    const sourceMeshes = scene.meshes.filter(m => m.instances?.length).map(m => ({ name: m.name, instances: m.instances.length, origin: m.position.length() < 0.001 }));
    const intrudingLogs = scene.meshes.filter(mesh => {
      if ((mesh.sourceMesh || mesh).name !== 'driftwood') return false;
      const p = mesh.getVerticesData('position'), m = mesh.computeWorldMatrix(true).m;
      for (let i = 0; i < p.length; i += 3) {
        const x = p[i]*m[0] + p[i+1]*m[4] + p[i+2]*m[8] + m[12];
        const z = p[i]*m[2] + p[i+1]*m[6] + p[i+2]*m[10] + m[14];
        if (Math.abs(x-channelCenter(z)) < channelHalfWidth(z)) return true;
      }
      return false;
    }).length;
    const rockBounds = ROCKS.map(rock => {
      let extent = 0, stones = 0;
      for (const mesh of scene.meshes) {
        if ((mesh.sourceMesh || mesh).name !== 'river rock' || Math.hypot(mesh.position.x - rock.x, mesh.position.z - rock.z) >= rock.radius) continue;
        stones++;
        const p = mesh.getVerticesData('position'), m = mesh.computeWorldMatrix(true).m;
        for (let i = 0; i < p.length; i += 3) {
          const x = p[i] * m[0] + p[i+1] * m[4] + p[i+2] * m[8] + m[12];
          const z = p[i] * m[2] + p[i+1] * m[6] + p[i+2] * m[10] + m[14];
          extent = Math.max(extent, Math.hypot(x - rock.x, z - rock.z));
        }
      }
      return { radius: rock.radius, extent, stones };
    });
    state.phase = 'paused'; render(0);
    const pausedTime = river.material._floats.time;
    render(0.25);
    const pausedTimeAfter = river.material._floats.time;
    return {
      renderSize: [engine.getRenderWidth(), engine.getRenderHeight()],
      gpu: engine.getGlInfo(), webGL: engine.webGLVersion,
      ready: scene.isReady(), riverReady: river.material.isReady(river),
      edges: river.getVerticesData('edge').length, normals: badNormals, sourceMeshes,
      casterNames: [...new Set(casterNames)], casterCount: casterNames.length, fireCasters, meshCount: scene.meshes.length,
      missingInstanceCasters,
      rockBounds,
      intrudingLogs,
      preserved: { palms: scene.meshes.filter(m => (m.sourceMesh || m).name === 'fan palm').length, outcrops: scene.meshes.filter(m => m.name === 'bank outcrop').length, coral: !!scene.getMeshByName('coral beam') },
      fireEmission: scene.getMaterialByName('fire hot center').emissiveColor.r,
      pauseFreezesWater: pausedTime === pausedTimeAfter,
      postProcess: scene.imageProcessingConfiguration.applyByPostProcess,
      waterDefines: river.material.options.defines,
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
    assert.equal(inspection.missingInstanceCasters, 0, 'all scattered instances of casting sources also cast shadows');
    assert.ok(inspection.casterNames.some(n => n.startsWith('dino-')), 'dino actually casts shadows');
    assert.ok(inspection.sourceMeshes.every(m => !m.origin), 'scatter sources occupy their first placement');
    assert.ok(inspection.rockBounds.every(r => r.stones === 3 && r.extent <= r.radius + 0.001), 'all river stones fit their real collision circle');
    assert.equal(inspection.intrudingLogs, 0, 'decorative driftwood stays on the beach');
    assert.ok(inspection.preserved.palms > 15 && inspection.preserved.outcrops === 4 && inspection.preserved.coral, 'existing palms, bank formations and coral barrier survive the merge');
    assert.ok(inspection.fireEmission > 2, 'fire has HDR headroom to glow without brightening the raft');
    assert.ok(inspection.pauseFreezesWater, 'pause freezes water animation');
    if (process.env.NO_HDR === '1') {
      assert.equal(inspection.postProcess, false, 'test exercises inline image processing fallback');
      assert.ok(inspection.waterDefines.includes('#define TONEMAPPING 2') && inspection.waterDefines.includes('#define COLORCURVES'), 'LDR water uses the same ACES and color curves as the terrain');
    }
    assert.ok(Math.abs(inspection.aim.x) < 0.05 && Math.abs(inspection.aim.z - 6) < 0.1, 'DPR 2 center ray reaches the camera target');
  }
  const performance = [];
  for (const [label, z, fire] of [['middle', 116, false], ['fire', 42, true], ['barrier', 153, false]]) {
    const metrics = await page.evaluate(async ({ label, z, fire, frameCount }) => {
      const e = window.__environment;
      Object.assign(e.state, { x: e.channelCenter(z), z, phase: 'playing' });
      Object.assign(e.state.fire, { burning: fire, intensity: fire ? 0.8 : 0 });
      const frames = [], calls = [], active = [];
      let previous = performance.now();
      for (let i = 0; i < frameCount; i++) {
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
    }, { label, z, fire, frameCount: Number(process.env.PERF_FRAMES || 630) });
    performance.push(metrics);
  }
  await page.setViewportSize({ width: 1000, height: 700 });
  const resized = await page.evaluate(() => {
    const e = window.__environment; e.view.resize(); e.render(0);
    return { size: [e.engine.getRenderWidth(), e.engine.getRenderHeight()], aim: e.view.aimAt(innerWidth / 2, innerHeight / 2) };
  });
  assert.ok(Math.abs(resized.aim.x) < 0.05 && Math.abs(resized.aim.z - 6) < 0.1, 'resized center ray');
  await page.setViewportSize({ width: 390, height: 844 });
  const portrait = await page.evaluate(() => {
    const e = window.__environment; e.view.resize(); e.render(0);
    return { size: [e.engine.getRenderWidth(), e.engine.getRenderHeight()], aim: e.view.aimAt(innerWidth / 2, innerHeight / 2) };
  });
  assert.ok(Math.abs(portrait.aim.x) < 0.05 && Math.abs(portrait.aim.z - 5) < 0.1, 'portrait center ray');
  await writeFile(`${output}/${quality}-report.json`, JSON.stringify({ stage, quality, samplesPerScenario: Number(process.env.PERF_FRAMES || 630) - 30, inspection, performance, resized, portrait, messages }, null, 2));
  if (stage !== 'before') assert.deepEqual(messages, [], 'no WebGL, shader or Babylon warnings/errors');
  console.log(JSON.stringify({ stage, quality, gpu: inspection.gpu, renderSize: inspection.renderSize, performance, messages }, null, 2));
} finally { await browser.close(); }
