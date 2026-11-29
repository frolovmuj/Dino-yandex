import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, startGame, stepGame, returnToCheckpoint, MAX_SPEED } from '../src/game/simulation.ts';
import { DESERT_LEVEL, JUNGLE_LEVEL, WINTER_LEVEL, LEVELS } from '../src/levels/index.ts';

const idle = { aimX: 0, aimZ: 1, thrust: false };

test('spawn, checkpoint, and finish use the supplied course', () => {
  for (const level of LEVELS) {
    const { course } = level;
    const state = createGame(course);
    assert.equal(state.levelId, level.id);
    assert.equal(state.z, course.definition.startZ);
    assert.equal(state.x, course.center(course.definition.startZ));

    startGame(state, course);
    state.z = course.definition.checkpointZ - 0.01;
    state.x = course.center(state.z);
    state.vz = 2;
    stepGame(state, idle, 1 / 120, course);
    assert.equal(state.checkpoint, true, `${level.id} checkpoint`);
    state.elapsed = 3;
    state.fire.heat = 0.4;
    returnToCheckpoint(state, course);
    assert.equal(state.z, course.definition.checkpointZ, `${level.id} respawn z`);
    assert.equal(state.x, course.center(course.definition.checkpointZ), `${level.id} respawn x`);
    assert.equal(state.elapsed, 3, `${level.id} preserves elapsed`);
    assert.equal(state.checkpoint, true, `${level.id} preserves checkpoint`);
    startGame(state, course);
    assert.equal(state.phase, 'playing');
    assert.equal(state.elapsed, 0);
    assert.equal(state.checkpoint, false);
    assert.equal(state.fire.heat, 0);
    assert.equal(state.levelId, level.id);

    state.z = course.definition.finishZ - 0.01;
    state.x = course.center(state.z);
    state.vz = 2;
    stepGame(state, idle, 1 / 120, course);
    assert.equal(state.phase, 'finished', `${level.id} finish`);

    startGame(state, course);
    const rock = course.rocks[0];
    state.x = rock.x;
    state.z = rock.z - rock.radius - state.radius - 0.15;
    state.vz = MAX_SPEED;
    stepGame(state, idle, 0.075, course);
    assert.ok(state.z <= rock.z - rock.radius - state.radius + 0.001, `${level.id} rock collision`);
    assert.ok(state.vz < 0, `${level.id} rock reverses velocity`);
  }
});

test('wrong course cannot mutate state', () => {
  const state = createGame(JUNGLE_LEVEL.course);
  startGame(state, JUNGLE_LEVEL.course);
  const before = structuredClone(state);
  assert.throws(() => stepGame(state, idle, 1 / 120, DESERT_LEVEL.course), Error);
  assert.deepEqual(state, before);
  assert.throws(() => returnToCheckpoint(state, DESERT_LEVEL.course), Error);
  assert.deepEqual(state, before);
});

test('changing one course does not change another state', () => {
  const jungle = createGame(JUNGLE_LEVEL.course), winter = createGame(WINTER_LEVEL.course);
  startGame(jungle, JUNGLE_LEVEL.course);
  startGame(winter, WINTER_LEVEL.course);
  const before = structuredClone(winter);
  stepGame(jungle, { ...idle, thrust: true }, 1 / 120, JUNGLE_LEVEL.course);
  assert.deepEqual(winter, before);
  assert.equal(jungle.levelId, 'jungle');
  assert.equal(winter.levelId, 'winter');
});

test('current is per course and ready or paused states do not move', () => {
  const states = LEVELS.map(level => ({ level, state: createGame(level.course) }));
  for (const { level, state } of states) {
    const initial = structuredClone(state);
    for (let i = 0; i < 960; i++) stepGame(state, idle, 1 / 120, level.course);
    assert.deepEqual(state, initial, `${level.id} ready state is stationary`);
    startGame(state, level.course);
    for (let i = 0; i < 960; i++) stepGame(state, idle, 1 / 120, level.course);
    assert.ok(state.vz > 0, `${level.id} current moves the raft`);
    assert.ok(state.vz <= level.course.definition.currentSpeed, `${level.id} current cap`);
    const paused = structuredClone(state);
    state.phase = 'paused';
    const pausedSnapshot = structuredClone(state);
    for (let i = 0; i < 120; i++) stepGame(state, idle, 1 / 120, level.course);
    assert.deepEqual(state, pausedSnapshot, `${level.id} paused state is stationary`);
    state.phase = paused.phase;
  }
  assert.ok(states[1].state.vz > states[0].state.vz, 'jungle current exceeds desert');
  assert.ok(states[2].state.vz > states[1].state.vz, 'winter current exceeds jungle');
});
