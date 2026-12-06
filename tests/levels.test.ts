import test from 'node:test';
import assert from 'node:assert/strict';
import { getLevel, isLevelId, LEVELS } from '../src/levels/index.ts';

test('catalog exposes exactly desert then final winter', () => {
  assert.deepEqual(LEVELS.map(level => level.id), ['desert', 'winter']);
  assert.deepEqual(LEVELS.map(level => level.order), [1, 2]);
  assert.deepEqual(LEVELS.map(level => level.course.definition.id), ['desert', 'winter']);
  assert.equal(getLevel('desert').id, 'desert');
  assert.equal(getLevel('winter').id, 'winter');
  assert.equal(isLevelId('jungle'), false);
  assert.equal(isLevelId('__proto__'), false);
  assert.equal(isLevelId('unknown'), false);
  assert.equal(isLevelId(null), false);
});
