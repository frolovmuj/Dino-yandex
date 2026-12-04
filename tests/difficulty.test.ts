import test from 'node:test';
import assert from 'node:assert/strict';
import { LEVELS } from '../src/levels/index.ts';
import { createGame, startGame, stepGame, returnToCheckpoint } from '../src/game/simulation.ts';
import { loadProgress } from '../src/game/progress-storage.ts';

test('first level has nine safe sections while later maps keep their original lengths', () => {
  for (const [index, { course }] of LEVELS.slice(0, 1).entries()) {
    const count = [9, 12, 15][index];
    assert.equal(course.definition.sections!.length, count);
    assert.equal(course.definition.finishZ, 4 + count * 240);
    assert.deepEqual(course.checkpoints, Array.from({ length: count - 1 }, (_, i) => 244 + i * 240));
    for (const z of [4, ...course.checkpoints]) for (let phase = 0; phase < 12; phase++) {
      const state = createGame(course); startGame(state, course);
      state.checkpoint = z > 4; state.respawnZ = z;
      state.elapsed = phase; state.fire.heat = 1;
      state.fire.phase = 'penalty'; state.fire.penaltyRemaining = 1;
      returnToCheckpoint(state, course);
      for (let frame = 0; frame < 240; frame++) stepGame(state, { aimX: 0, aimZ: 1, thrust: false }, 1 / 120, course);
      assert.equal(state.respawns, 1);
      assert.equal(state.fallTime, null);
      assert.ok(state.fire.heat < 0.02);
    }
  }
});

test('corrupt v2 falls back to old unlocks while resetting obsolete records', () => {
  const old = JSON.stringify({ version: 1, levels: {
    desert: { completed: true, bestTime: 60 }, jungle: { completed: true, bestTime: 70 }, winter: { completed: false, bestTime: null },
  } });
  const result = loadProgress({ getItem: key => key.endsWith('v1') ? old : '{', setItem() {} });
  assert.equal(result.version, 2);
  assert.deepEqual(result.levels.desert, { completed: true, bestTime: null, courseRevision: 2 });
  assert.equal(result.levels.jungle.bestTime, 70);
});

test('later maps retain their original distances', () => {
  assert.equal(LEVELS[1].course.definition.finishZ, 238);
  assert.equal(LEVELS[2].course.definition.finishZ, 258);
});
