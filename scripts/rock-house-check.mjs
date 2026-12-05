import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';

await mkdir('artifacts/rock-house', { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.route('**/src/main.ts*', route => route.fulfill({ contentType: 'text/javascript', body: '' }));
  await page.goto('http://127.0.0.1:5173/?quality=low', { waitUntil: 'domcontentloaded' });
  await page.evaluate(async () => {
    const [{ createView }, sim, { getLevel }] = await Promise.all([
      import('/src/scene/view.ts'), import('/src/game/simulation.ts'), import('/src/levels/index.ts'),
    ]);
    document.body.replaceChildren();
    const canvas = document.createElement('canvas');
    canvas.style.cssText = 'width:100vw;height:100vh;display:block';
    document.body.append(canvas);
    const level = getLevel('desert'), view = createView(canvas, level), state = sim.createGame(level.course);
    view.render(state, false, 0); await view.ready();
    sim.startGame(state, level.course);
    const rock = level.course.rocks[0];
    state.x = rock.x; state.z = rock.z - rock.radius - state.radius - 0.1;
    state.vz = 7.2;
    view.render(state, false, 0);
    window.__qa = { view, state, level, sim, getLevel };
  });
  await page.screenshot({ path: 'artifacts/rock-house/rock.png' });
  const hit = await page.evaluate(() => {
    const { state, level, sim, view } = window.__qa;
    sim.stepGame(state, { aimX: 0, aimZ: 1, thrust: false }, 0.075, level.course);
    view.render(state, false, 1 / 60);
    return { crash: state.crashTime, event: state.lastEvent, speed: Math.hypot(state.vx, state.vz) };
  });
  assert.notEqual(hit.crash, null); assert.equal(hit.event, 'rock-hit'); assert.equal(hit.speed, 0);
  await page.evaluate(() => {
    const { state, level, sim, view } = window.__qa;
    for (let i = 0; i < 24; i++) {
      sim.stepGame(state, { aimX: 0, aimZ: 1, thrust: true }, 1 / 60, level.course);
      view.render(state, false, 1 / 60);
    }
  });
  await page.screenshot({ path: 'artifacts/rock-house/burst.png' });
  const burst = await page.evaluate(() => {
    const { view, state, sim, level } = window.__qa;
    const rider = view.scene.getTransformNodeByName('dinosaur');
    const visible = view.scene.meshes.filter(m => m.name === 'pop-confetti' && m.isEnabled()).length;
    sim.pauseGame(state); const before = JSON.stringify(state);
    const puff = view.scene.getMeshByName('pop-puff'); const position = puff.position.clone();
    sim.stepGame(state, { aimX: 1, aimZ: 0, thrust: true }, 0.075, level.course);
    view.render(state, false, 0.075);
    const paused = before === JSON.stringify(state) && position.equals(puff.position);
    sim.resumeGame(state);
    return { visible, riderEnabled: rider.isEnabled(), paused };
  });
  assert.equal(burst.visible, 30); assert.equal(burst.riderEnabled, false); assert.equal(burst.paused, true);
  const restored = await page.evaluate(() => {
    const { state, level, sim, view } = window.__qa;
    for (let i = 0; i < 140; i++) {
      sim.stepGame(state, { aimX: 0, aimZ: 1, thrust: false }, 1 / 60, level.course);
      view.render(state, false, 1 / 60);
    }
    return { crash: state.crashTime, respawns: state.respawns,
      enabled: view.scene.getTransformNodeByName('dinosaur').isEnabled(),
      confetti: view.scene.meshes.filter(m => m.name === 'pop-confetti' && m.isEnabled()).length };
  });
  assert.equal(restored.crash, null); assert.equal(restored.respawns, 1); assert.equal(restored.enabled, true); assert.equal(restored.confetti, 0);
  const repeated = await page.evaluate(() => {
    const { state, level, sim, view } = window.__qa;
    const rock = level.course.rocks[0], controls = { aimX: 0, aimZ: 1, thrust: false };
    state.x = rock.x; state.z = rock.z;
    sim.stepGame(state, controls, 1 / 120, level.course);
    view.render(state, false, 1 / 120);
    for (let i = 0; i < 6; i++) {
      sim.stepGame(state, controls, 0.075, level.course);
      view.render(state, false, 0.075);
    }
    const burstAgain = !view.scene.getTransformNodeByName('dinosaur').isEnabled();
    sim.returnToCheckpoint(state, level.course); view.render(state, false, 0);
    const manualRestored = view.scene.getTransformNodeByName('dinosaur').isEnabled();
    state.x = rock.x; state.z = rock.z;
    sim.stepGame(state, controls, 1 / 120, level.course); view.render(state, false, 1 / 120);
    view.resetRun(); sim.startGame(state, level.course); view.render(state, false, 0);
    return { burstAgain, manualRestored, restartRestored: view.scene.getTransformNodeByName('dinosaur').isEnabled() };
  });
  assert.equal(repeated.burstAgain, true); assert.equal(repeated.manualRestored, true); assert.equal(repeated.restartRestored, true);
  const winter = await page.evaluate(async () => {
    const qa = window.__qa, level = qa.getLevel('winter');
    await qa.view.loadLevel(level);
    const state = qa.sim.createGame(level.course);
    const house = qa.view.scene.getTransformNodeByName('house');
    if (!house) throw new Error('Imported winter house missing');
    house.computeWorldMatrix(true);
    state.z = house.getAbsolutePosition().z - 7; state.x = level.course.center(state.z) - 3;
    qa.view.render(state, false, 0); await qa.view.ready();
    for (let i = 0; i < 30; i++) qa.view.render(state, false, 1 / 60);
    return { houses: qa.view.scene.transformNodes.filter(n => n.name === 'house').length,
      walls: qa.view.scene.meshes.filter(m => m.name === 'house-wall').length };
  });
  assert.ok(winter.houses > 0); assert.equal(winter.houses, winter.walls);
  await page.screenshot({ path: 'artifacts/rock-house/winter-house.png' });
  assert.deepEqual(errors, []);
  console.log(JSON.stringify({ hit, burst, restored, repeated, winter, errors }));
} finally { await browser.close(); }
