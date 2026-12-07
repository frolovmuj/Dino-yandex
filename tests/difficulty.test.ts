import test from 'node:test';
import assert from 'node:assert/strict';
import { DESERT_LEVEL, WINTER_LEVEL, LEVELS } from '../src/levels/index.ts';
import { loadProgress } from '../src/game/progress-storage.ts';

test('first level route stays unchanged while winter is five authored sections', () => {
  const desert = DESERT_LEVEL.course.definition;
  assert.equal(desert.finishZ, 1444);
  assert.equal(desert.sections!.length, 6);
  assert.deepEqual(DESERT_LEVEL.course.checkpoints, [244, 484, 724, 964, 1204]);
  const winter = WINTER_LEVEL.course.definition;
  assert.equal(winter.sections!.length, 5);
  assert.equal(winter.finishZ, 1204);
  assert.deepEqual(WINTER_LEVEL.course.checkpoints, [244, 484, 724, 964]);
  assert.deepEqual(winter.sections!.map(section => section.intensity), [2, 3, 4, 4, 5]);
  assert.deepEqual(LEVELS.map(level => level.order), [1, 2]);
});

test('winter course combines shared hazard families with bounded wind and current', () => {
  const d = WINTER_LEVEL.course.definition;
  assert.ok(d.rocks.length > 10);
  assert.ok(d.shuttles!.length > 0);
  assert.ok(d.pendulums!.length > 0);
  assert.ok(d.gate && d.additionalGates!.length > 0);
  assert.ok(d.blowers!.every(fan => Math.abs(fan.acceleration) <= 6.15));
  assert.ok(d.currentZones!.every(zone => zone.speed <= 1.75));
  assert.ok(d.sections!.every(section => section.intensity >= 2 && section.intensity <= 5));
});

test('legacy two-level progress unlocks winter after desert and drops removed jungle data', () => {
  const old = JSON.stringify({ version: 1, levels: {
    desert: { completed: true, bestTime: 60 }, jungle: { completed: true, bestTime: 70 }, winter: { completed: false, bestTime: null },
  } });
  const result = loadProgress({ getItem: key => key.endsWith('v1') ? old : '{', setItem() {} });
  assert.equal(result.version, 4);
  assert.deepEqual(result.levels.desert, { completed: true, bestTime: null, courseRevision: 3 });
  assert.deepEqual(result.levels.winter, { completed: false, bestTime: null, courseRevision: 4 });
});
