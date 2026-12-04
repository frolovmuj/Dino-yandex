import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';

// Test-only entry point substitutes main.ts: no inspection hooks ship in the game.
const base = process.env.BASE_URL || 'http://127.0.0.1:5173';
const levelId = process.env.LEVEL_ID || 'desert';
const stage = process.env.CAPTURE_STAGE || 'after';
const quality = process.env.QUALITY || 'high';
const format = process.env.FORMAT || 'desktop';
assert.ok(['desert', 'jungle', 'winter'].includes(levelId), `unknown LEVEL_ID: ${levelId}`);
assert.ok(['low', 'medium', 'high'].includes(quality), `unknown QUALITY: ${quality}`);
assert.ok(['desktop', 'portrait'].includes(format), `unknown FORMAT: ${format}`);
const viewport = format === 'desktop' ? { width: 1440, height: 900, dpr: 2 } : { width: 390, height: 844, dpr: 1 };
const output = `artifacts/three-levels/${levelId}-${format}-${quality}${process.env.NO_HDR === '1' ? '-ldr' : ''}`;
await mkdir(output, { recursive: true });
const source = await (await fetch(`${base}/src/scene/view.ts`)).text();
const engineUrl = source.match(/import\s*\{\s*Engine\s*\}\s*from\s*["']([^"']+)["']/)?.[1];
assert.ok(engineUrl, 'Vite exposes the existing Engine import');
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const messages = [];
try {
  const context = await browser.newContext({ viewport: { width: viewport.width, height: viewport.height }, deviceScaleFactor: viewport.dpr });
  const page = await context.newPage();
  page.on('pageerror', e => { messages.push({ type: 'pageerror', text: e.message }); process.stderr.write(e.message + '\n'); });
  page.on('console', m => {
    if (['warning', 'error'].includes(m.type())) messages.push({ type: m.type(), text: m.text() });
  });
  await page.route('**/src/main.ts*', route => route.fulfill({ contentType: 'text/javascript', body: `
    import '/src/design-tokens.css';
    import '/src/style.css';
    import { createView } from '/src/scene/view.ts';
    import { createGame } from '/src/game/simulation.ts';
    import { getLevel } from '/src/levels/index.ts';
    import { Engine } from ${JSON.stringify(engineUrl)};
    if (${process.env.NO_HDR === '1'}) {
      const getCaps = Engine.prototype.getCaps;
      Engine.prototype.getCaps = function() {
        const caps = getCaps.call(this); caps.textureHalfFloatRender = false; caps.textureFloatRender = false; return caps;
      };
    }
    const canvas = document.querySelector('#game');
    const level = getLevel(${JSON.stringify(levelId)});
    const regionLabel = document.querySelector('#level-region');
    const titleLabel = document.querySelector('#level-title');
    if (regionLabel) regionLabel.textContent = level.regionLabel;
    if (titleLabel) titleLabel.textContent = level.title;
    const view = createView(canvas, level), state = createGame(level.course), engine = Engine.LastCreatedEngine;
    const scene = engine.scenes[0], course = level.course;
    let clock = 0;
    const render = dt => {
      engine._drawCalls.fetchNewFrame();
      view.render(state, state.fire.burning, dt); clock += dt;
    };
    window.__environment = { view, state, engine, scene, render, course, get clock() { return clock; } };
    render(1/60); await view.ready(); render(1/60);
    document.querySelector('#loading').hidden = true;
  ` }));
  await page.goto(`${base}/?quality=${quality}`, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.__environment, undefined, { timeout: 60000 });
  const shots = await page.evaluate(() => {
    const c = window.__environment.course, d = c.definition;
    return [
      ['start', d.startZ + 2, 0, 'ready', false],
      ['middle', (d.startZ + d.finishZ) / 2, 46, 'playing', false],
      ['checkpoint', d.checkpointZ, 41, 'playing', true],
      ['barrier', d.gate?.z ?? d.checkpointZ + 12, 60, 'playing', true],
      ...(d.blowers ?? []).flatMap((fan, i, all) => i === 0 || i === all.length - 1
        ? [['blower-' + (i + 1), fan.z - 7, 45, 'playing', fan.z > d.checkpointZ]] : []),
      ...c.gates.filter((gate, i) => c.gates[i + 1]?.z === gate.z).slice(-1)
        .map(gate => ['paired-gates', gate.z - 8, 24, 'playing', true]),
      ['finish', d.finishZ - 3, 84, 'playing', true],
      ['pause', d.checkpointZ, 41, 'paused', true],
    ];
  });
  for (const [name, z, elapsed, phase, checkpoint] of shots) {
    await page.evaluate(({ name, z, elapsed, phase, checkpoint }) => {
      const e = window.__environment, s = e.state;
      Object.assign(s, { x: e.course.center(z), z, elapsed, phase, checkpoint, vx: 0, vz: name === 'fire' ? 5 : 0.65, aimX: name === 'fire' ? 0.8 : 0, aimZ: name === 'fire' ? 0.6 : 1 });
      Object.assign(s.fire, { burning: name === 'fire', intensity: name === 'fire' ? 0.8 : 0, heat: name === 'fire' ? 0.25 : 0 });
      document.body.dataset.phase = phase;
      document.querySelector('#intro').hidden = phase !== 'ready';
      document.querySelector('#pause-overlay').hidden = phase !== 'paused';
      document.querySelector('#timer').textContent = String(Math.floor(elapsed / 60)).padStart(2, '0') + ':' + String(elapsed % 60).padStart(2, '0') + '.0';
      document.querySelector('#status').textContent = phase === 'ready' ? 'Готов к приключению' : phase === 'paused' ? 'Небольшая передышка' : name === 'fire' ? 'Огненный дино-вперёд!' : 'Течение несёт плот';
      document.querySelector('#speed').innerHTML = (name === 'fire' ? '5.0' : phase === 'ready' ? '0.0' : '0.7') + ' <small>м/с</small>';
      const progress = ((z - e.course.definition.startZ) / (e.course.definition.finishZ - e.course.definition.startZ) * 100) + '%';
      document.querySelector('#route-fill').style.width = progress;
      document.querySelector('#route-dino').style.left = progress;
      document.querySelector('#fire-value').textContent = name === 'fire' ? '25%' : '0%';
      document.querySelector('#fire-fill').style.transform = name === 'fire' ? 'scaleX(0.25)' : 'scaleX(0)';
      // Settle the camera/animation deterministically, without advancing gameplay.
      for (let i = 0; i < 48; i++) e.render(1 / 60);
    }, { name, z, elapsed, phase, checkpoint });
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => { window.__environment.render(0); resolve(); })));
    await page.screenshot({ path: `${output}/${name}.png` });
  }
  const inspection = await page.evaluate(() => {
    const { scene, engine, view, render, state, course } = window.__environment;
    const river = scene.getMeshByName('river');
    const normalTargets = course.definition.id === 'desert'
      ? scene.meshes.filter(m => ['canyon wall', 'plateau'].includes(m.name))
      : scene.meshes.filter(m => m.metadata?.biomeId === course.definition.id && m.metadata?.role === 'terrain');
    const badNormals = normalTargets.map(m => {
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
        if (Math.abs(x-course.center(z)) < course.halfWidth(z)) return true;
      }
      return false;
    }).length;
    const rockBounds = course.rocks.map(rock => {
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
    const gateRoot = scene.transformNodes.find(node => node.metadata?.gate);
    const gateRotation = [];
    if (course.definition.gate && gateRoot) {
      for (const t of [0, 1, 10]) {
        state.elapsed = t; render(0);
        gateRotation.push({ elapsed: t, actual: gateRoot.rotation.y,
          expected: -t * course.definition.gate.angularSpeed,
          segment: course.gateSegment(t) });
      }
    }
    const waterEffect = () => river.subMeshes[0].effect;
    const waterValues = () => waterEffect().getPipelineContext()._valueCache;
    const waterUniforms = { time: waterValues().time,
      flowSpeed: waterValues().flowSpeed, depth: waterValues().waterDepth,
      foamStrength: waterValues().foamStrength };
    const markerErrors = [];
    const checkpointMarker = scene.meshes.find(m => m.name === 'checkpoint ring');
    const finishMarkers = scene.meshes.filter(m => m.name === 'finish pole' && Math.abs(m.position.z - course.definition.finishZ) < 0.001);
    if (!checkpointMarker || Math.abs(checkpointMarker.position.z - course.definition.checkpointZ) > 0.001 ||
      Math.abs(checkpointMarker.position.x - course.center(course.definition.checkpointZ)) > 0.001) markerErrors.push('checkpoint ring');
    if (finishMarkers.length !== 2 || finishMarkers.some(m => Math.abs(m.position.z - course.definition.finishZ) > 0.001 ||
      Math.abs(Math.abs(m.position.x - course.center(course.definition.finishZ)) - (course.halfWidth(course.definition.finishZ) - 0.5)) > 0.001)) markerErrors.push('finish poles');
    const buoys = scene.meshes.filter(m => m.name === 'channel buoy');
    if (buoys.length < 4 || buoys.some(m => Math.abs(Math.abs(m.position.x - course.center(m.position.z)) - (course.halfWidth(m.position.z) - 0.55)) > 0.001)) markerErrors.push('channel buoys');
    const resourceCounts = { meshes: scene.meshes.length, materials: scene.materials.length, textures: scene.textures.length };
    state.phase = 'paused'; render(0);
    const pausedTime = waterValues().time;
    const pausedGateRotation = gateRoot?.rotation.y ?? null;
    render(0.25);
    const pausedTimeAfter = waterValues().time;
    const pausedGateRotationAfter = gateRoot?.rotation.y ?? null;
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
      gateRotation, waterUniforms, resourceCounts,
      markerErrors, pausedGateRotation, pausedGateRotationAfter,
      region: document.querySelector('#level-region')?.textContent,
      mapTitle: document.querySelector('#level-title')?.textContent,
      terrainMeshCount: scene.meshes.filter(m => m.metadata?.role === 'terrain').length,
      markerPositions: scene.meshes.filter(m => m.metadata?.role === 'marker').map(m => ({ name: m.name, x: m.position.x, z: m.position.z })),
      postProcess: scene.imageProcessingConfiguration.applyByPostProcess,
      waterDefines: waterEffect().defines,
      aim: view.aimAt(innerWidth / 2, innerHeight / 2),
    };
  });
  if (stage !== 'before') {
    assert.equal(inspection.ready, true);
    const cap = quality === 'low' ? 1 : quality === 'medium' ? 1.5 : 2;
    const scale = Math.min(viewport.dpr, cap);
    assert.deepEqual(inspection.renderSize, [viewport.width * scale, viewport.height * scale], 'quality respects DPR without rendering below CSS resolution');
    assert.equal(inspection.riverReady, true);
    assert.ok(inspection.edges > 0);
    assert.ok(inspection.terrainMeshCount > 0, 'biome terrain is present');
    assert.ok(inspection.normals.every(n => n.down === 0), `sampled terrain normals never face down: ${JSON.stringify(inspection.normals)}`);
    assert.deepEqual(inspection.fireCasters, [], 'transparent effects never cast shadows');
    assert.equal(inspection.missingInstanceCasters, 0, 'all scattered instances of casting sources also cast shadows');
    assert.ok(inspection.casterNames.some(n => n.startsWith('dino-')), 'dino actually casts shadows');
    assert.ok(inspection.sourceMeshes.every(m => !m.origin), 'scatter sources occupy their first placement');
    assert.ok(inspection.rockBounds.every(r => r.stones === 3 && r.extent <= r.radius + 0.001), 'all river stones fit their real collision circle');
    assert.equal(inspection.intrudingLogs, 0, 'biome decorations stay outside the playable river');
    assert.ok(inspection.markerPositions.length >= 3, 'start, checkpoint, and finish markers are present');
    assert.deepEqual(inspection.markerErrors, [], `course marker coordinates match the shared runtime: ${inspection.markerErrors.join(', ')}`);
    assert.deepEqual(inspection.gateRotation.map(r => r.elapsed), [0, 1, 10], 'rotating gate sampled at elapsed 0, 1, and 10 seconds');
    assert.ok(inspection.gateRotation.every(r => Math.abs(r.actual - r.expected) < 1e-6 && r.segment), 'rendered gate rotation follows the shared course segment');
    assert.ok(Number.isFinite(inspection.waterUniforms.flowSpeed) && inspection.waterUniforms.depth > 0 && inspection.waterUniforms.foamStrength > 0, 'water uniforms are finite and configured');
    if (levelId === 'desert') assert.ok(inspection.preserved.palms > 15 && inspection.preserved.outcrops === 4 && inspection.preserved.coral, 'desert legacy features survive');
    assert.ok(inspection.fireEmission > 2, 'fire has HDR headroom to glow without brightening the raft');
    assert.ok(inspection.pauseFreezesWater, 'pause freezes water animation');
    assert.equal(inspection.pausedGateRotationAfter, inspection.pausedGateRotation, 'pause freezes barrier animation');
    if (process.env.NO_HDR === '1') {
      assert.equal(inspection.postProcess, false, 'test exercises inline image processing fallback');
      assert.ok(inspection.waterDefines.includes('#define TONEMAPPING 2') && inspection.waterDefines.includes('#define COLORCURVES'), 'LDR water uses the same ACES and color curves as the terrain');
    }
    const targetZ = format === 'portrait' ? 5 : 6;
    assert.ok(Math.abs(inspection.aim.x) < 0.05 && Math.abs(inspection.aim.z - targetZ) < 0.1, 'DPR-scaled center ray reaches the camera target');
  }
  const performance = [];
  const perfPositions = await page.evaluate(() => {
    const d = window.__environment.course.definition;
    return [['start', d.startZ + 2], ['middle', (d.startZ + d.finishZ) / 2],
      ['barrier', d.gate?.z ?? d.checkpointZ + 12], ['finish', d.finishZ - 3]];
  });
  for (const [label, z] of perfPositions) {
    const metrics = await page.evaluate(async ({ label, z, frameCount }) => {
      const e = window.__environment;
      Object.assign(e.state, { x: e.course.center(z), z, phase: 'playing' });
      Object.assign(e.state.fire, { burning: false, intensity: 0 });
      const frames = [], calls = [], active = [];
      let previous = performance.now();
      for (let i = 0; i < frameCount; i++) {
        await new Promise(resolve => requestAnimationFrame(resolve));
        const now = performance.now();
        e.render(Math.min((now - previous) / 1000, 0.075));
        if (i >= 30) { frames.push(now - previous); calls.push(e.engine._drawCalls.current); active.push(e.scene.getActiveMeshes().length); }
        previous = now;
      }
      const mean = a => a.reduce((x, y) => x + y, 0) / a.length;
      const sorted = [...frames].sort((a, b) => a - b);
      return { label, engineFps: e.engine.getFps(), measuredFps: 1000 / mean(frames), p95FrameMs: sorted[Math.floor(sorted.length * 0.95)], drawCalls: mean(calls), activeMeshes: mean(active) };
    }, { label, z, frameCount: Number(process.env.PERF_FRAMES || 630) });
    performance.push(metrics);
  }
  const aimCheck = await page.evaluate(() => {
    const e = window.__environment; e.view.resize(); e.render(0);
    return { size: [e.engine.getRenderWidth(), e.engine.getRenderHeight()], aim: e.view.aimAt(innerWidth / 2, innerHeight / 2) };
  });
  const targetZ = format === 'portrait' ? 5 : 6;
  assert.ok(Math.abs(aimCheck.aim.x) < 0.05 && Math.abs(aimCheck.aim.z - targetZ) < 0.1,
    `viewport center ray targets ${targetZ}, got ${JSON.stringify(aimCheck.aim)}`);
  const report = { levelId, stage, quality, format, viewport,
    samplesPerScenario: Number(process.env.PERF_FRAMES || 630) - 30, inspection, performance, aimCheck, messages };
  await writeFile(`${output}/report.json`, JSON.stringify(report, null, 2));
  if (report.samplesPerScenario === 600) await writeFile(`${output}/performance-report.json`, JSON.stringify(report, null, 2));
  if (stage !== 'before') assert.deepEqual(messages, [], 'no WebGL, shader or Babylon warnings/errors');
  console.log(JSON.stringify({ levelId, stage, quality, format, gpu: inspection.gpu, renderSize: inspection.renderSize, performance, messages }, null, 2));
} finally { await browser.close(); }
