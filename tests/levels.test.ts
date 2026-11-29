import test from 'node:test';
import assert from 'node:assert/strict';
import { getLevel, isLevelId, LEVELS } from '../src/levels/index.ts';

test('catalog has stable ordered unique IDs', () => {
  assert.deepEqual(LEVELS.map(level => level.id), ['desert', 'jungle', 'winter']);
  assert.deepEqual(LEVELS.map(level => level.order), [1, 2, 3]);
  assert.equal(new Set(LEVELS.map(level => level.id)).size, 3);
  for (const level of LEVELS) assert.equal(level.course.definition.id, level.id);
  assert.equal(getLevel('desert').id, 'desert');
  assert.equal(isLevelId('__proto__'), false);
  assert.equal(isLevelId('unknown'), false);
  assert.equal(isLevelId(null), false);
});
