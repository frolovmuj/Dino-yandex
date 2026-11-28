import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, startGame, pauseGame, resumeGame, returnToCheckpoint, stepGame, MAX_SPEED } from '../src/game/simulation.ts';
import { channelCenter, channelHalfWidth, FINISH_Z, CHECKPOINT_Z, GATE_Z, ROCKS } from '../src/game/course.ts';

const input = (x = 0, z = 1, thrust = true) => ({ aimX: x, aimZ: z, thrust });
function advance(s: ReturnType<typeof createGame>, seconds: number, controls = input()) {
  for (let i = 0; i < Math.round(seconds * 120); i++) stepGame(s, controls, 1 / 120);
}

test('holding thrust accelerates; releasing preserves inertia while water slows raft', () => {
  const s = createGame(); startGame(s); advance(s, 0.5);
  assert.ok(s.vz > 0); const before = s.vz; const position = s.z;
  advance(s, 0.2, input(0, 1, false));
  assert.ok(s.vz > 0 && s.vz < before); assert.ok(s.z > position);
});
test('river current carries an idle raft downstream slowly, only after starting', () => {
  const s = createGame(); const start = s.z;
  advance(s, 2, input(0, 1, false)); assert.equal(s.z, start);
  startGame(s); advance(s, 8, input(0, 1, false));
  assert.ok(s.z > start + 3); assert.ok(s.vz > 0.6 && s.vz <= 0.65);
  assert.equal(s.fire.heat, 0);
  pauseGame(s); const pausedZ = s.z; advance(s, 2, input(0, 1, false)); assert.equal(s.z, pausedZ);
});
test('opposing thrust brakes faster than coasting', () => {
  const a = createGame(); startGame(a); advance(a, 0.5);
  const b = structuredClone(a); advance(a, 0.1, input(0, -1)); advance(b, 0.1, input(0, 1, false));
  assert.ok(a.vz < b.vz);
});
test('diagonal aim is normalized and speed is bounded', () => {
  const s = createGame(); startGame(s); advance(s, 0.3, input(100, 100));
  const passive = createGame(); startGame(passive); advance(passive, 0.3, input(0, 1, false));
  assert.ok(Math.abs(s.vx - (s.vz - passive.vz)) < 0.001);
  advance(s, 1.5); assert.ok(Math.hypot(s.vx, s.vz) <= MAX_SPEED + 0.001);
});
test('bank collision keeps raft inside navigable channel', () => {
  const s = createGame(); startGame(s); advance(s, 4, input(1, 0));
  assert.ok(Math.abs(s.x - channelCenter(s.z)) <= channelHalfWidth(s.z) - s.radius + 0.001);
});
test('pause freezes movement/time and resume does not supply thrust itself', () => {
  const s = createGame(); startGame(s); advance(s, 0.3); pauseGame(s);
  const before = structuredClone(s); advance(s, 1); assert.deepEqual(s, before);
  resumeGame(s); advance(s, 0.1, input(0, 1, false)); assert.ok(s.elapsed > before.elapsed); assert.ok(s.vz < before.vz);
});
test('checkpoint persists on return, resets velocity and preserves race clock', () => {
  const s = createGame(); startGame(s); s.z = CHECKPOINT_Z + 0.5; s.x = channelCenter(s.z); stepGame(s, input(0, 1, false), 1 / 120);
  assert.equal(s.checkpoint, true); const time = s.elapsed;
  s.vx = 3; s.vz = 4; returnToCheckpoint(s);
  assert.equal(s.z, CHECKPOINT_Z); assert.equal(s.vx, 0); assert.equal(s.vz, 0); assert.equal(s.elapsed, time);
});
test('finish freezes timer and complete restart clears checkpoint', () => {
  const s = createGame(); startGame(s); s.z = FINISH_Z - 0.01; s.x = channelCenter(s.z); s.vz = 4;
  advance(s, 0.1); assert.equal(s.phase, 'finished'); const time = s.elapsed;
  advance(s, 1); assert.equal(s.elapsed, time); assert.equal(s.vz, 0);
  startGame(s); assert.equal(s.phase, 'playing'); assert.equal(s.elapsed, 0); assert.equal(s.checkpoint, false);
});
test('large frame delta is bounded instead of teleporting through course', () => {
  const s = createGame(); startGame(s); stepGame(s, input(), 5);
  assert.ok(s.z < 5); assert.ok(s.elapsed <= 0.1);
});
test('rotating hazard returns to reached checkpoint and stops the raft', () => {
  const s = createGame(); startGame(s); s.checkpoint = true;
  s.x = channelCenter(GATE_Z); s.z = GATE_Z; s.vz = MAX_SPEED;
  stepGame(s, input(), 1 / 120);
  assert.equal(s.lastEvent, 'respawn'); assert.equal(s.z, CHECKPOINT_Z);
  assert.equal(s.vx, 0); assert.equal(s.vz, 0); assert.equal(s.respawns, 1);
});
test('fast approach to a rock is resolved without passing through it', () => {
  const s = createGame(); startGame(s); const rock = ROCKS[0];
  s.x = rock.x; s.z = rock.z - rock.radius - s.radius - 0.15; s.vz = MAX_SPEED;
  stepGame(s, input(), 0.075);
  assert.ok(s.z <= rock.z - rock.radius - s.radius + 0.001); assert.ok(s.vz < 0);
});
test('zero and invalid aim preserve last valid direction', () => {
  const s = createGame(); startGame(s); stepGame(s, input(1, 0, false), 1 / 120);
  stepGame(s, input(0, 0, false), 1 / 120); assert.equal(s.aimX, 1); assert.equal(s.aimZ, 0);
  stepGame(s, input(NaN, Infinity, false), 1 / 120); assert.equal(s.aimX, 1); assert.equal(s.aimZ, 0);
});
