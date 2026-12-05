import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { performance } from 'node:perf_hooks';

const base = process.env.BASE_URL ?? 'http://127.0.0.1:5173';
const output = 'artifacts/desert-maze';
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const errors = [];
const timings = { loadMs: 0, readyMs: 0 };
try {
  const context = await browser.newContext({ viewport: { width: 1100, height: 900 }, deviceScaleFactor: 1 });
  const page = await context.newPage();
  page.on('pageerror', e => errors.push({ type: 'pageerror', text: e.message }));
  page.on('console', m => { if (m.type() === 'error') errors.push({ type: 'console', text: m.text() }); });
  page.on('requestfailed', r => { if (!/fonts\.googleapis\.com|fonts\.gstatic\.com/.test(r.url())) errors.push({ type: 'requestfailed', text: `${r.url()}: ${r.failure()?.errorText}` }); });
  await page.route(/https:\/\/(fonts\.googleapis\.com|fonts\.gstatic\.com)\//, route => route.fulfill({ status: 200, contentType: 'text/css', body: '' }));
  await page.route('**/src/main.ts*', route => route.fulfill({ contentType: 'text/javascript', body: '' }));
  const loadStart = performance.now();
  await page.goto(`${base}/?quality=low`, { waitUntil: 'domcontentloaded' });
  timings.loadMs = Math.round(performance.now() - loadStart);
  const initStart = performance.now();
  const data = await page.evaluate(async () => {
    const [{ createView }, { createGame }, { getLevel }] = await Promise.all([
      import('/src/scene/view.ts'), import('/src/game/simulation.ts'), import('/src/levels/index.ts'),
    ]);
    const level = getLevel('desert'), course = level.course;
    const encounters = course.definition.encounters ?? [];
    const tagged = encounters.filter(e => /maze/i.test(`${e.id} ${(e.hazardIds ?? []).join(' ')}`));
    const preferredIds = ['D1/e1', 'D3/e3', 'D5/e1', 'D9/e1'];
    const selected = preferredIds.map(id => encounters.find(e => e.id === id)).filter(Boolean);
    const isMaze = e => /maze/i.test(`${e.id} ${(e.hazardIds ?? []).join(' ')}`);
    if (!tagged.length) throw new Error(`No maze encounter data yet; fallback candidates ${selected.map(e => e.id).join(', ') || '(none)'}. Refusing to capture the old non-maze layout.`);
    document.body.style.cssText = 'margin:0;overflow:hidden;background:#153f38';
    const canvas = document.createElement('canvas');
    canvas.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;display:block';
    document.body.append(canvas);
    const view = createView(canvas, level), state = createGame(course);
    view.render(state, false, 0);
    await view.ready();
    window.__mazeCapture = { view, state, course, level };
    return {
      meshCount: view.scene.meshes.length,
      selected: selected.map(e => ({ id: e.id, enterZ: e.enterZ, exitZ: e.exitZ,
        maze: isMaze(e), hazardIds: e.hazardIds ?? [] })),
      rockGroups: course.definition.rocks.map((r, i) => ({ id: r.id, z: r.z, offsetX: r.offsetX,
        worldX: course.rocks[i].x, radius: r.radius })).filter(r => selected.some(e => r.z >= e.enterZ && r.z <= e.exitZ)),
      viewport: { width: innerWidth, height: innerHeight },
    };
  });
  timings.readyMs = Math.round(performance.now() - initStart);
  assert.ok(data.selected.length, 'maze encounters were discovered dynamically');
  const shots = [];
  for (const format of [{ name: 'desktop', width: 1100, height: 900 }, { name: 'portrait', width: 390, height: 844 }]) {
    await page.setViewportSize({ width: format.width, height: format.height });
    const renderSize = await page.evaluate(async () => {
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      const { view } = window.__mazeCapture;
      const canvas = document.querySelector('canvas');
      canvas.style.width = `${innerWidth}px`;
      canvas.style.height = `${innerHeight}px`;
      view.resize();
      const engine = view.scene.getEngine();
      return { client: [canvas.clientWidth, canvas.clientHeight], backing: [canvas.width, canvas.height],
        engine: [engine.getRenderWidth(), engine.getRenderHeight()], aspect: view.scene.activeCamera?.getEngine().getRenderWidth() / view.scene.activeCamera?.getEngine().getRenderHeight() };
    });
    assert.deepEqual(renderSize.client, [format.width, format.height], `canvas CSS viewport for ${format.name}`);
    assert.ok(Math.abs(renderSize.aspect - format.width / format.height) < 0.01,
      `renderer aspect for ${format.name}: ${JSON.stringify(renderSize)}`);
    for (const encounter of data.selected) {
      const point = encounter.id === 'D1/e1'
        ? { phase: 'approach', z: encounter.enterZ - 7 }
        : { phase: 'inside', z: encounter.enterZ + (encounter.exitZ - encounter.enterZ) * 0.52 };
      {
        await page.evaluate(async ({ encounter, point }) => {
          const { view, state, course } = window.__mazeCapture;
          state.z = point.z;
          const half = course.halfWidth(point.z) - 1.1;
          const rocks = course.rocks.filter(r => Math.abs(r.z - point.z) < 2.2);
          state.elapsed = Math.max(0, point.z / Math.max(0.1, course.definition.currentSpeed));
          const segments = course.gates.filter(g => Math.abs(g.z - point.z) < g.halfLength + 3)
            .map(g => g.segmentAt(state.elapsed));
          const candidates = [];
          for (let x = course.center(point.z) - half; x <= course.center(point.z) + half; x += 0.25) {
            const clearRocks = rocks.every(r => Math.hypot(x - r.x, point.z - r.z) >= r.radius + 1.7);
            const clearGates = segments.every(g => {
              const dx = g.bx - g.ax, dz = g.bz - g.az;
              const t = Math.max(0, Math.min(1, ((x - g.ax) * dx + (point.z - g.az) * dz) / (dx * dx + dz * dz)));
              return Math.hypot(x - (g.ax + t * dx), point.z - (g.az + t * dz)) >= 2.1;
            });
            if (clearRocks && clearGates) candidates.push(x);
          }
          state.x = candidates.sort((a, b) => Math.abs(a - course.center(point.z)) - Math.abs(b - course.center(point.z)))[0]
            ?? course.center(point.z);
          state.checkpoint = point.z >= course.definition.checkpointZ;
          for (let i = 0; i < 48; i++) view.render(state, false, 1 / 60);
          await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        }, { encounter, point });
        const safe = encounter.id.replace(/[^a-z0-9_-]+/gi, '_');
        const file = `${output}/${safe}-${point.phase}-${format.name}.png`;
        await page.screenshot({ path: file, timeout: 60000 });
        shots.push({ encounter: encounter.id, phase: point.phase, format: format.name, z: point.z, file });
      }
    }
  }
  const meshSummary = await page.evaluate(() => {
    const { view } = window.__mazeCapture;
    const meshes = view.scene.meshes.filter(m => /spik|rock|thorn|maze/i.test(m.name));
    return { matchingMeshCount: meshes.length, names: [...new Set(meshes.map(m => m.name))].slice(0, 80) };
  });
  const report = { level: 'desert', quality: 'low', ...data, meshSummary, shots, errors, timings };
  await writeFile(`${output}/report.json`, JSON.stringify(report, null, 2));
  assert.deepEqual(errors, [], `browser errors: ${JSON.stringify(errors)}`);
  console.log(JSON.stringify(report, null, 2));
} finally {
  await browser.close();
}
