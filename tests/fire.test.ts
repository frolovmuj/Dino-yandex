import test from 'node:test';
import assert from 'node:assert/strict';
import { createFire, stepFire, FIRE_SECONDS, COOLING_SECONDS, PENALTY_SECONDS } from '../src/game/fire.ts';
import { createGame, startGame, pauseGame, resumeGame, stepGame, returnToCheckpoint } from '../src/game/simulation.ts';
import { DESERT_LEVEL } from '../src/levels/index.ts';
const course = DESERT_LEVEL.course;
const dt = 1 / 120;
const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 0.002, `${a} ≈ ${b}`);
function run(f: ReturnType<typeof createFire>, seconds: number, held: boolean) {
  for (let i = 0; i < Math.round(seconds * 120); i++) stepFire(f, held, dt);
}

test('continuous fire lasts ten seconds and becomes progressively dimmer', () => {
  const f = createFire(); run(f, 5, true); near(f.heat, 0.5); assert.equal(f.burning, true);
  const intensity = f.intensity; run(f, 2, true); assert.ok(f.intensity < intensity);
  run(f, 3, true); near(f.heat, 1); assert.equal(f.phase, 'penalty'); assert.equal(f.burning, false);
  assert.equal(FIRE_SECONDS, 10); assert.equal(PENALTY_SECONDS, 1); assert.equal(COOLING_SECONDS, 1);
});
test('release after three seconds starts cooling immediately and permits another short burst', () => {
  const f = createFire(); run(f, 3, true); run(f, 0.5, false); near(f.heat, 0);
  assert.equal(f.phase, 'ready'); assert.equal(f.ashId, 0);
  run(f, 5, true); near(f.heat, 0.5); assert.equal(f.burning, true);
});
test('penalty holds maximum heat for a second, then emits ash before cooling', () => {
  const f = createFire(); run(f, 10, true); run(f, 0.5, false);
  near(f.heat, 1); assert.equal(f.phase, 'penalty'); assert.equal(f.ashId, 0);
  run(f, 0.5, false); assert.equal(f.ashId, 1); assert.equal(f.phase, 'ready'); near(f.heat, 1);
  run(f, 0.5, false); near(f.heat, 0.5); assert.equal(f.burning, false);
});
test('holding through penalty and quick recovery cannot automatically restart fire', () => {
  const f = createFire(); run(f, 10, true); run(f, 2.2, true);
  near(f.heat, 0); assert.equal(f.phase, 'ready'); assert.equal(f.burning, false);
  run(f, 0.2, false); run(f, 0.2, true); assert.equal(f.burning, true); assert.ok(f.heat > 0);
});
test('only the one-second penalty locks fire; partial recovery permits a new breath', () => {
  const f = createFire(); run(f, 10, true); run(f, 0.75, false);
  assert.equal(f.phase, 'penalty'); near(f.heat, 1);
  run(f, 0.25, false); assert.equal(f.phase, 'ready'); near(f.heat, 1);
  run(f, 0.125, false); near(f.heat, 0.875);
  run(f, 0.1, true); assert.equal(f.burning, true); assert.equal(f.phase, 'ready');
  assert.ok(f.heat < 1 && f.heat > 0.875);
});
test('pressing with an empty reserve just after ash does not create another penalty', () => {
  const f = createFire(); run(f, 10, true); run(f, 1, false);
  assert.equal(f.phase, 'ready'); near(f.heat, 1);
  stepFire(f, true, dt); assert.equal(f.phase, 'ready'); assert.equal(f.burning, false);
  assert.ok(f.heat < 1); assert.equal(f.ashId, 1);
  run(f, 0.25, true); assert.equal(f.phase, 'ready'); assert.ok(f.heat < 0.9);
  stepFire(f, false, dt); stepFire(f, true, dt); assert.equal(f.burning, true);
});
test('a deliberate release and repress between simulation frames rearms cooled fire', () => {
  const f = createFire(); run(f, 10, true); run(f, 2.2, true);
  assert.equal(f.burning, false);
  stepFire(f, true, dt, 1);
  assert.equal(f.burning, true);
});
test('pause freezes heat and penalty; returning to checkpoint cannot bypass cooldown', () => {
  const s = createGame(course); startGame(s, course);
  const held = { aimX: 1, aimZ: 0, thrust: true };
  for (let i = 0; i < 1200; i++) stepGame(s, held, dt, course);
  assert.equal(s.fire.phase, 'penalty'); const before = structuredClone(s.fire);
  pauseGame(s); for (let i = 0; i < 120; i++) stepGame(s, held, dt, course);
  assert.deepEqual(s.fire, before); resumeGame(s); returnToCheckpoint(s, course); assert.deepEqual(s.fire, before);
  startGame(s, course); assert.equal(s.fire.heat, 0); assert.equal(s.fire.phase, 'ready');
});
