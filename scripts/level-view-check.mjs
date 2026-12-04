import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';

const base = process.env.BASE_URL || 'http://127.0.0.1:5173';
const browser = await chromium.launch({ channel: 'chrome', headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 1000, height: 700 }, deviceScaleFactor: 2 });
  page.setDefaultTimeout(120000);
  await page.route('**/src/main.ts*', route => route.fulfill({ contentType: 'text/javascript', body: '' }));
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text().split('\n')[0].slice(0, 240)); });
  await page.goto(`${base}/?quality=low`, { waitUntil: 'domcontentloaded' });
  const result = await page.evaluate(async () => {
    const [{ createView }, { createGame }, { getLevel, LEVELS }, { createCourse }] = await Promise.all([
      import('/src/scene/view.ts'), import('/src/game/simulation.ts'), import('/src/levels/index.ts'), import('/src/game/course.ts'),
    ]);
    const canvas = document.createElement('canvas');
    canvas.style.cssText = 'position:fixed;inset:0;width:800px;height:600px'; document.body.append(canvas);
    const view = createView(canvas, getLevel('desert'));
    const engine = view.scene.getEngine();
    const observerCount = scene => {
      let n = 0;
      for (const value of Object.values(scene)) {
        if (value && typeof value === 'object' && typeof value.observers === 'object' && Array.isArray(value.observers)) n += value.observers.length;
      }
      return n;
    };
    const engineObserverCount = () => Object.fromEntries(Object.entries(engine)
      .filter(([, value]) => value && typeof value === 'object' && Array.isArray(value.observers))
      .map(([name, value]) => [name, {
        raw: value.observers.length,
        active: value.observers.filter(observer => !observer._willBeUnregistered).length,
      }]));
    const signature = scene => ({
      meshes: scene.meshes.length,
      materials: scene.materials.length,
      textures: scene.textures.length,
      observers: observerCount(scene),
      engineObservers: engineObserverCount(),
    });
    const first = {};
    const second = {};
    const last = {};
    await view.ready();
    // Warm each biome's lazy shader/effect variants before comparing measured cycle 1 with cycle 20.
    for (const level of LEVELS) {
      await view.loadLevel(level);
      view.render(createGame(level.course), false, 1 / 60);
      await new Promise(resolve => requestAnimationFrame(() => setTimeout(resolve, 0)));
    }
    for (let cycle = 1; cycle <= 20; cycle++) {
      for (const level of LEVELS) {
        await view.loadLevel(level);
        if (engine.scenes.length !== 1) throw new Error(`cycle ${cycle} ${level.id}: expected 1 scene, got ${engine.scenes.length}`);
        const state = createGame(level.course);
        view.render(state, false, 1 / 60); // drain one-shot engine callbacks queued while candidate effects compiled
        // Babylon Observable.remove compacts in setTimeout(0); wait for both a rendered frame and that macrotask.
        await new Promise(resolve => requestAnimationFrame(() => setTimeout(resolve, 0)));
        const counts = signature(view.scene);
        if (cycle === 1) first[level.id] = counts;
        if (cycle === 2) second[level.id] = counts;
        if (cycle === 20) last[level.id] = counts;
      }
    }
    const stable = Object.fromEntries(LEVELS.map(level => [level.id,
      JSON.stringify(first[level.id]) === JSON.stringify(last[level.id])]));
    const engineObserverDetails = Object.fromEntries(Object.keys({ ...first.desert.engineObservers, ...last.desert.engineObservers })
      .map(name => [name, {
        first: first.desert.engineObservers[name] ?? { raw: 0, active: 0 },
        second: second.desert.engineObservers[name] ?? { raw: 0, active: 0 },
        last: last.desert.engineObservers[name] ?? { raw: 0, active: 0 },
        callbacksAt20: (engine[name]?.observers ?? []).filter(observer => !observer._willBeUnregistered).slice(0, 5).map(observer => observer.callback?.name || 'anonymous'),
      }]));
    const current = view.scene;
    const aim = view.aimAt(400, 300);
    const duplicateA = view.loadLevel(getLevel('desert'));
    const duplicateB = view.loadLevel(getLevel('winter'));
    const sameInFlightPromise = duplicateA === duplicateB;
    await duplicateA;
    const singleSceneAfterDuplicate = engine.scenes.length === 1;
    const activeBeforeFailure = view.scene;
    let failedLoad = '';
    try { await view.loadLevel({ ...getLevel('desert'), biomeId: 'invalid-biome' }); }
    catch (error) { failedLoad = error.message; }
    const retainedAfterFailure = view.scene === activeBeforeFailure && engine.scenes.length === 1;
    const originalBeginFrame = engine.beginFrame;
    let throwOnNextFrame = true;
    engine.beginFrame = function() {
      if (throwOnNextFrame) { throwOnNextFrame = false; throw new Error('injected beginFrame failure'); }
      return originalBeginFrame.call(this);
    };
    const injectedFrameError = await view.loadLevel(getLevel('jungle')).then(() => '', error => error.message);
    engine.beginFrame = originalBeginFrame;
    const retryResult = await view.loadLevel(getLevel('jungle')).then(() => 'ready', error => `error: ${error.message}`);
    const retrySceneCount = engine.scenes.length;
    const emptyCourse = createCourse({ ...getLevel('desert').course.definition,
      startZ: 4, checkpointZ: 10, finishZ: 20, length: 30, centerWaves: [],
      halfWidthBase: 8, halfWidthWave: { amplitude: 0, wavelength: 10 },
      sections: undefined, encounters: [], rocks: [], gate: null, additionalGates: [], additionalCheckpoints: [], blowers: [], chasms: [] });
    const emptyLevel = { ...getLevel('desert'), course: emptyCourse };
    const emptyLoad = view.loadLevel(emptyLevel).then(() => 'ready', error => `error: ${error.message}`);
    const emptyCourseResult = await Promise.race([emptyLoad, new Promise(resolve => setTimeout(() => resolve('timeout: 20s'), 20000))]);
    const emptyCourseSceneCount = engine.scenes.length;
    const pending = view.loadLevel(getLevel('desert'));
    const candidateSceneCount = engine.scenes.length;
    view.dispose();
    const rejected = await pending.then(() => false, () => true);
    const sceneCountAfterDispose = engine.scenes.length;
    canvas.remove();
    return { first, second, last, stable, candidateSceneCount, rejected, sceneCountAfterDispose,
      finalSceneWasDisposed: current.isDisposed, aim, expectedMaps: LEVELS.map(x => x.id),
      sameInFlightPromise, singleSceneAfterDuplicate, failedLoad, retainedAfterFailure,
      emptyCourseResult, emptyCourseSceneCount, engineObserverDetails, injectedFrameError,
      retryResult, retrySceneCount };
  });
  assert.deepEqual(result.expectedMaps, ['desert', 'jungle', 'winter']);
  console.log(JSON.stringify({ engineObserverDetails: result.engineObserverDetails }, null, 2));
  for (const id of result.expectedMaps) {
    assert.deepEqual(result.second[id], result.first[id], `${id}: resource/observer signature must match cycle 1 and 2`);
    assert.deepEqual(result.last[id], result.first[id], `${id}: resource/observer signature must match cycle 1 and 20`);
  }
  assert.equal(result.candidateSceneCount, 2, 'only active and candidate scenes coexist during preparation');
  assert.equal(result.rejected, true, 'disposing the view during candidate preparation rejects its load');
  assert.equal(result.sceneCountAfterDispose, 0, 'dispose tears down active and candidate scenes');
  assert.equal(result.finalSceneWasDisposed, true);
  assert.equal(result.sameInFlightPromise, true, 'concurrent level loads share the in-flight promise');
  assert.equal(result.singleSceneAfterDuplicate, true, 'duplicate calls leave one active scene');
  assert.match(result.failedLoad, /not implemented yet/i, 'invalid biome fails before replacing the active view');
  assert.equal(result.retainedAfterFailure, true, 'failed candidate load keeps the current scene without a leak');
  console.log(JSON.stringify({ emptyCourseProbe: result.emptyCourseResult, emptyCourseSceneCount: result.emptyCourseSceneCount, browserErrors: errors.slice(0, 8) }, null, 2));
  assert.equal(result.injectedFrameError, 'injected beginFrame failure', 'synchronous candidate rendering error is reported');
  assert.equal(result.retryResult, 'ready', 'a candidate can be retried after a synchronous render error');
  assert.equal(result.retrySceneCount, 1, 'successful retry leaves a single active scene');
  assert.equal(result.emptyCourseResult, 'ready', `empty-obstacle water shader should compile within 20s: ${result.emptyCourseResult}`);
  assert.equal(result.emptyCourseSceneCount, 1, 'empty-obstacle scene replaces its candidate normally');
  assert.ok(result.aim && Math.abs(result.aim.x) < 0.15 && Math.abs(result.aim.z - 6) < 0.3,
    `DPR 2 center aim targets the camera ray, got ${JSON.stringify(result.aim)}`);
  assert.deepEqual(errors, [], `browser errors: ${JSON.stringify(errors)}`);
  console.log(JSON.stringify({ cyclesPerMap: 20, first: result.first, last: result.last,
    scenesDuringCandidate: result.candidateSceneCount, scenesAfterDispose: result.sceneCountAfterDispose,
    disposeRejectedCandidate: result.rejected, concurrentLoadPromiseShared: result.sameInFlightPromise,
    failedCandidateRetainedActiveScene: result.retainedAfterFailure,
    emptyObstacleShader: result.emptyCourseResult, dpr2Aim: result.aim }));
} finally { await browser.close(); }
