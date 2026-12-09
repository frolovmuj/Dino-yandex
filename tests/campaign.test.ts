import test from 'node:test';
import assert from 'node:assert/strict';
import { createProgress, isUnlocked, nextLevelId, parseProgress, recordFinish } from '../src/game/campaign.ts';

test('winter is locked until desert is completed and completion is preserved', () => {
  const initial = createProgress();
  assert.deepEqual(Object.keys(initial.levels), ['desert', 'winter']);
  assert.equal(isUnlocked(initial, 'desert'), true);
  assert.equal(isUnlocked(initial, 'winter'), false);
  assert.equal(isUnlocked(initial, 'unknown'), false);
  const afterDesert = recordFinish(initial, 'desert', 90);
  assert.equal(isUnlocked(afterDesert, 'winter'), true);
  assert.equal(nextLevelId('desert'), 'winter');
  assert.equal(nextLevelId('winter'), null);
  assert.throws(() => recordFinish(initial, 'winter', 10), /Level is locked/);
  const complete = recordFinish(afterDesert, 'winter', 480);
  assert.equal(complete.levels.winter.completed, true);
  assert.equal(isUnlocked(complete, 'winter'), true);
});

test('results keep the best valid time without mutating previous progress', () => {
  const initial = createProgress(), afterFirst = recordFinish(initial, 'desert', 90);
  const afterSlower = recordFinish(afterFirst, 'desert', 100);
  const afterFaster = recordFinish(afterSlower, 'desert', 80);
  assert.equal(afterFaster.levels.desert.bestTime, 80);
  assert.deepEqual(initial, createProgress());
  assert.equal(afterSlower.levels.desert.bestTime, 90);
  for (const elapsed of [Number.NaN, Number.POSITIVE_INFINITY, 0, -1]) assert.throws(() => recordFinish(initial, 'desert', elapsed), Error);
});

test('progress parsing rejects corrupt payloads and tolerates extra fields', () => {
  const empty = createProgress();
  for (const raw of [null, '{', JSON.stringify({ version: 99, levels: empty.levels }),
    JSON.stringify({ version: 1 }), JSON.stringify({ version: 3, levels: { ...empty.levels,
      desert: { completed: false, bestTime: 10, courseRevision: 3 } } }),
    JSON.stringify({ version: 3, levels: { ...empty.levels,
      desert: { completed: true, bestTime: -1, courseRevision: 3 } } }),
  ]) assert.deepEqual(parseProgress(raw), empty, `raw: ${raw}`);
  const valid = recordFinish(recordFinish(createProgress(), 'desert', 90), 'winter', 480);
  assert.deepEqual(parseProgress(JSON.stringify({ ...valid, extra: true })), valid);
  assert.equal(parseProgress(JSON.stringify(valid)).levels.desert.completed, true);
});

test('v2 revision 3 desert records survive migration', () => {
  const legacy = { version: 2, levels: {
    desert: { completed: true, bestTime: 87, courseRevision: 3 },
    winter: { completed: false, bestTime: null, courseRevision: 3 },
  } };
  assert.equal(parseProgress(JSON.stringify(legacy)).levels.desert.bestTime, 87);
});

test('unknown versions cannot enter through the legacy v1 fallback', () => {
  const progress = createProgress();
  const unknown = { version: 99, levels: {
    desert: { completed: true, bestTime: 87 },
    winter: { completed: false, bestTime: null },
  } };
  assert.deepEqual(parseProgress(JSON.stringify(unknown)), progress);
});

 test('saved first-level completion unlocks winter even when an old record was reset', () => {
  const progress = createProgress();
  progress.levels.desert.completed = true;
  assert.equal(isUnlocked(parseProgress(JSON.stringify(progress)), 'winter'), true);
  const winterOnly = createProgress();
  winterOnly.levels.winter.completed = true;
  assert.equal(isUnlocked(parseProgress(JSON.stringify(winterOnly)), 'winter'), false);
});
