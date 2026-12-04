import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createProgress,
  isUnlocked,
  nextLevelId,
  parseProgress,
  recordFinish,
} from '../src/game/campaign.ts';

test('campaign unlocks only after finish', () => {
  const initial = createProgress();
  assert.equal(isUnlocked(initial, 'desert'), true);
  assert.equal(isUnlocked(initial, 'jungle'), false);
  assert.equal(isUnlocked(initial, 'winter'), false);

  const afterDesert = recordFinish(initial, 'desert', 90);
  assert.equal(isUnlocked(afterDesert, 'jungle'), true);
  assert.equal(isUnlocked(afterDesert, 'winter'), false);

  const afterJungle = recordFinish(afterDesert, 'jungle', 80);
  assert.equal(isUnlocked(afterJungle, 'winter'), true);
});

test('results preserve best valid time', () => {
  const initial = createProgress();
  const afterFirst = recordFinish(initial, 'desert', 90);
  const afterSlower = recordFinish(afterFirst, 'desert', 100);
  const afterFaster = recordFinish(afterSlower, 'desert', 80);

  assert.equal(afterFaster.levels.desert.bestTime, 80);
  assert.deepEqual(initial, createProgress());
  assert.deepEqual(afterSlower.levels.desert, { completed: true, bestTime: 90, courseRevision: 2 });
  for (const elapsed of [Number.NaN, Number.POSITIVE_INFINITY, 0, -1]) {
    assert.throws(() => recordFinish(initial, 'desert', elapsed), Error);
  }
  assert.throws(() => recordFinish(initial, 'winter', 10), Error);
});

test('last level has no successor', () => {
  assert.equal(nextLevelId('desert'), 'jungle');
  assert.equal(nextLevelId('jungle'), 'winter');
  assert.equal(nextLevelId('winter'), null);
});

test('progress parsing rejects corrupt payload', () => {
  const empty = createProgress();
  const malformed = [
    null,
    '{',
    JSON.stringify({ version: 99, levels: empty.levels }),
    JSON.stringify({ version: 1 }),
    JSON.stringify({ version: 1, levels: { ...empty.levels, desert: { completed: 'yes', bestTime: null } } }),
    JSON.stringify({ version: 1, levels: { ...empty.levels, desert: { completed: true, bestTime: -1 } } }),
    JSON.stringify({ version: 1, levels: { ...empty.levels, desert: { completed: false, bestTime: 10 } } }),
    JSON.stringify({
      version: 1,
      levels: {
        ...empty.levels,
        winter: { completed: true, bestTime: 10 },
      },
    }),
  ];
  for (const raw of malformed) assert.deepEqual(parseProgress(raw), empty, `raw: ${raw}`);

  const valid = recordFinish(
    recordFinish(recordFinish(createProgress(), 'desert', 90), 'jungle', 80),
    'winter',
    70,
  );
  const rawWithExtraField = JSON.stringify({ ...valid, extra: 'ignored' });
  assert.deepEqual(parseProgress(rawWithExtraField), valid);
  assert.deepEqual(parseProgress(JSON.stringify(valid)), valid);
});
