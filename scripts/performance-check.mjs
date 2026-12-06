import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';

// A routed, test-only entry point: the benchmark never ships with the game.
const base = process.env.BASE_URL || 'http://127.0.0.1:5173';
const stage = process.env.PERF_STAGE || 'after';
const quality = process.env.QUALITY || 'high';
const format = process.env.FORMAT || 'desktop';
assert.ok(['desktop', 'portrait'].includes(format), 'FORMAT must be desktop or portrait');
const frameCount = Number(process.env.PERF_FRAMES || 150);
assert.ok(['low', 'medium', 'high'].includes(quality), 'QUALITY must be low, medium or high');
assert.ok(Number.isInteger(frameCount) && frameCount > 0, 'PERF_FRAMES must be a positive integer');
assert.match(stage, /^[a-z0-9_-]+$/i, 'PERF_STAGE must be a simple report name');
const output = `artifacts/performance/${stage}`;
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const reports = [];
try {
  for (const levelId of (process.env.LEVEL_ID ? [process.env.LEVEL_ID] : ['desert', 'winter'])) {
    const context = await browser.newContext({ viewport: format === 'portrait' ? { width: 390, height: 844 } : { width: 1440, height: 900 }, deviceScaleFactor: 2 });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await page.route('**/src/main.ts*', route => route.fulfill({ contentType: 'text/javascript', body: `
      import '/src/design-tokens.css';
      import '/src/style.css';
      import { createView } from '/src/scene/view.ts';
      import { createGame } from '/src/game/simulation.ts';
      import { getLevel } from '/src/levels/index.ts';
      const level = getLevel(${JSON.stringify(levelId)});
      const view = createView(document.querySelector('#game'), level);
      const state = createGame(level.course);
      view.render(state, false, 1/60); await view.ready(); view.render(state, false, 1/60);
      document.querySelector('#loading').hidden = true;
      document.querySelector('#intro').hidden = true;
      document.body.dataset.phase = 'playing';
      window.__perf = { view, state, course: level.course };
    ` }));
    await page.goto(`${base}/?quality=${quality}`, { waitUntil: 'networkidle' });
    await page.waitForFunction(() => window.__perf, undefined, { timeout: 90000 });
    const cdp = await context.newCDPSession(page);
    if (process.env.PROFILE === '1') { await cdp.send('Profiler.enable'); await cdp.send('Profiler.start'); }
    if (process.env.PERF_FULL_SCENE === '1') await page.evaluate(() => {
      const scene = window.__perf.view.scene;
      scene.getActiveMeshCandidates = () => ({ data: scene.meshes, length: scene.meshes.length });
      scene.lights.find(l => l.name === 'afternoon sun').getShadowGenerator().getShadowMap().getCustomRenderList = null;
    });
    const report = await page.evaluate(async ({ frameCount, levelId, quality, motion }) => {
      const { view, state, course } = window.__perf;
      const scene = view.scene, engine = scene.getEngine();
      const mean = values => values.reduce((a, b) => a + b, 0) / values.length;
      const percentile = (values, p) => [...values].sort((a, b) => a - b)[Math.min(values.length - 1, Math.floor(values.length * p))];
      const results = [];
      const positions = [course.definition.startZ, course.definition.length / 2,
        course.definition.winterHazards?.[0]?.z ?? course.definition.checkpointZ, course.definition.finishZ - 4];
      for (const [index, z] of positions.entries()) {
        state.z = z; state.x = course.center(z); state.phase = 'playing';
        Object.assign(state.fire, { burning: index === 1, intensity: index === 1 ? 0.8 : 0 });
        const cpu = [], intervals = [], calls = [], active = [], transitionCpu = [], vertices = [], activeIndices = [];
        let lastChunk = Math.floor(z / 32), shaderCompilations = 0;
        const shaderObserver = engine.onBeforeShaderCompilationObservable.add(() => shaderCompilations++);
        let previous = 0;
        for (let i = 0; i < frameCount + 30; i++) {
          const now = await new Promise(resolve => requestAnimationFrame(resolve));
          state.elapsed += 1 / 60;
          if (motion) { state.z = z + i / 60 * 7.2; state.x = course.center(state.z) + Math.sin(i / 120) * 2; state.vz = 7.2; }
          engine._drawCalls.fetchNewFrame();
          const start = performance.now();
          view.render(state, state.fire.burning, 1 / 60);
          const duration = performance.now() - start;
          if (i >= 30) {
            cpu.push(duration); intervals.push(now - previous); activeIndices.push(scene.getActiveIndices());
            const chunk = Math.floor(state.z / 32);
            if (chunk !== lastChunk) transitionCpu.push(duration);
            lastChunk = chunk;
            vertices.push(scene.getActiveMeshes().data.slice(0, scene.getActiveMeshes().length).reduce((sum, mesh) => sum + mesh.getTotalVertices(), 0));
            calls.push(engine._drawCalls.current); active.push(scene.getActiveMeshes().length);
          }
          previous = now;
        }
        engine.onBeforeShaderCompilationObservable.remove(shaderObserver);
        results.push({ z, motion, shaderCompilations, transitionCpuMs: transitionCpu, activeVertices: mean(vertices), activeIndices: mean(activeIndices), cpuMaxMs: Math.max(...cpu), fire: state.fire.burning, cpuMeanMs: mean(cpu), cpuP95Ms: percentile(cpu, 0.95),
          fps: 1000 / mean(intervals), frameP95Ms: percentile(intervals, 0.95),
          drawCalls: mean(calls), activeMeshes: mean(active), candidates: scene.getActiveMeshCandidates().length,
          nearbyShadowCasters: scene.lights.find(l => l.name === 'afternoon sun').getShadowGenerator().getShadowMap().getCustomRenderList?.()?.length ?? null });
      }
      return { levelId, quality, renderSize: [engine.getRenderWidth(), engine.getRenderHeight()],
        meshes: scene.meshes.length, materials: scene.materials.length, geometries: scene.geometries.length,
        candidates: scene.getActiveMeshCandidates().length,
        nearbyShadowCasters: scene.lights.find(l => l.name === 'afternoon sun').getShadowGenerator().getShadowMap().getCustomRenderList?.()?.length ?? null,
        shadowCasters: scene.lights.find(l => l.name === 'afternoon sun').getShadowGenerator().getShadowMap().renderList.length,
        gpu: engine.getGlInfo(), results };
    }, { frameCount, levelId, quality, motion: process.env.PERF_MOTION === '1' });
    report.format = format;
    if (process.env.PROFILE === '1') {
      const { profile } = await cdp.send('Profiler.stop');
      await writeFile(`${output}/${levelId}.cpuprofile`, JSON.stringify(profile));
    }
    if (process.env.CHECK_VISIBILITY === '1') {
      report.visibility = await page.evaluate(async () => {
        const { view, state, course } = window.__perf, scene = view.scene, engine = scene.getEngine();
        const shadowMap = scene.lights.find(l => l.name === 'afternoon sun').getShadowGenerator().getShadowMap();
        const candidates = scene.getActiveMeshCandidates, shadowList = shadowMap.getCustomRenderList;
        const shadows = scene.lights.find(l => l.name === 'afternoon sun').getShadowGenerator();
        const allowRendering = shadows.customAllowRendering;
        const checks = [];
        const positions = [4, 31.9, 32.1, 200, course.definition.length / 2, course.definition.finishZ - 4];
        for (const z of positions) {
          state.z = z; state.x = course.center(z); state.fire.burning = false;
          for (let i = 0; i < 3; i++) view.render(state, false, 0);
          const optimized = await engine.readPixels(0, 0, engine.getRenderWidth(), engine.getRenderHeight());
          const optimizedActive = scene.getActiveMeshes().length;
          scene.getActiveMeshCandidates = () => ({ data: scene.meshes, length: scene.meshes.length });
          shadowMap.getCustomRenderList = null; shadows.customAllowRendering = () => true;
          for (let i = 0; i < 3; i++) view.render(state, false, 0);
          const reference = await engine.readPixels(0, 0, engine.getRenderWidth(), engine.getRenderHeight());
          let different = 0, maxDifference = 0, redMin = 255, redMax = 0;
          for (let i = 0; i < optimized.length; i++) {
            if (i % 4 === 0) { redMin = Math.min(redMin, reference[i]); redMax = Math.max(redMax, reference[i]); }
            const delta = Math.abs(optimized[i] - reference[i]);
            if (delta > 2) different++;
            maxDifference = Math.max(maxDifference, delta);
          }
          checks.push({ z, optimizedActive, referenceActive: scene.getActiveMeshes().length, differentChannels: different, maxDifference, redRange: redMax - redMin });
          scene.getActiveMeshCandidates = candidates; shadowMap.getCustomRenderList = shadowList; shadows.customAllowRendering = allowRendering;
        }
        return checks;
      });
      assert.ok(report.visibility.every(check => check.differentChannels === 0 && check.optimizedActive === check.referenceActive && check.redRange > 32),
        `spatial filtering preserves the full-scene image: ${JSON.stringify(report.visibility)}`);
    }
    await page.screenshot({ path: `${output}/${levelId}.png` });
    assert.deepEqual(errors, [], 'no rendering errors');
    reports.push(report);
    console.log(JSON.stringify(report, null, 2));
    await context.close();
  }
  await writeFile(`${output}/report.json`, JSON.stringify(reports, null, 2) + '\n');
} finally { await browser.close(); }
