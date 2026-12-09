import test from 'node:test';
import assert from 'node:assert/strict';
import { createProgress, recordFinish } from '../src/game/campaign.ts';
import { loadProgress, PROGRESS_KEY, saveProgress } from '../src/game/progress-storage.ts';

const memory = (entries: Record<string, string> = {}) => {
  const values = new Map(Object.entries(entries));
  return { values, storage: { getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => { values.set(key, value); } } };
};

test('current profile roundtrips through v4 storage', () => {
  const { values, storage } = memory();
  const progress = recordFinish(createProgress(), 'desert', 90);
  assert.equal(PROGRESS_KEY, 'dino-drift.profile.v4');
  assert.equal(saveProgress(storage, progress), true);
  assert.deepEqual([...values.keys()], [PROGRESS_KEY]);
  assert.deepEqual(loadProgress(storage), progress);
});

test('v2 migration preserves desert time and winter completion but resets the old winter time and ignores jungle', () => {
  const raw = JSON.stringify({ version: 2, levels: {
    desert: { completed: true, bestTime: 90, courseRevision: 2 },
    jungle: { completed: true, bestTime: 54, courseRevision: 2 },
    winter: { completed: true, bestTime: 65, courseRevision: 2 },
  } });
  const { storage } = memory({ 'dino-drift.progress.v2': raw });
  const progress = loadProgress(storage);
  assert.equal(progress.version, 4);
  assert.deepEqual(progress.levels.desert, { completed: true, bestTime: 90, courseRevision: 3 });
  assert.deepEqual(progress.levels.winter, { completed: true, bestTime: null, courseRevision: 4 });
});

test('v2 revision 3 migration retains the current desert best time', () => {
  const raw = JSON.stringify({ version: 2, levels: {
    desert: { completed: true, bestTime: 87, courseRevision: 3 },
    winter: { completed: false, bestTime: null, courseRevision: 3 },
  } });
  const progress = loadProgress(memory({ 'dino-drift.progress.v2': raw }).storage);
  assert.equal(progress.levels.desert.bestTime, 87);
  assert.equal(progress.levels.desert.courseRevision, 3);
});

test('v1 migration keeps unlock and completion but discards stale records', () => {
  const raw = JSON.stringify({ version: 1, levels: {
    desert: { completed: true, bestTime: 90 }, jungle: { completed: true, bestTime: 80 },
    winter: { completed: true, bestTime: 70 },
  } });
  const { storage } = memory({ 'dino-drift.progress.v1': raw });
  const progress = loadProgress(storage);
  assert.deepEqual(progress.levels.desert, { completed: true, bestTime: null, courseRevision: 3 });
  assert.deepEqual(progress.levels.winter, { completed: true, bestTime: null, courseRevision: 4 });
});

test('new winter best time survives save reload and malformed JSON safely falls back', () => {
  const { storage } = memory({ [PROGRESS_KEY]: '{', 'dino-drift.progress.v2': '{' });
  const progress = recordFinish(recordFinish(createProgress(), 'desert', 90), 'winter', 480);
  saveProgress(storage, progress);
  assert.deepEqual(loadProgress(storage), progress);
  assert.equal(loadProgress(storage).levels.winter.completed, true);
  assert.equal(loadProgress(storage).levels.desert.completed, true);
  assert.deepEqual(loadProgress(memory({ [PROGRESS_KEY]: '{', 'dino-drift.progress.v2': '{' }).storage), createProgress());
});

test('storage errors and missing storage are contained', () => {
  const blocked = { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('quota'); } };
  assert.deepEqual(loadProgress(blocked), createProgress());
  assert.equal(saveProgress(blocked, createProgress()), false);
  assert.equal(saveProgress(null, createProgress()), false);
});


test('new winter mechanics reset v3 winter records but retain completion and desert time', () => {
  const raw = JSON.stringify({ version: 3, levels: {
    desert: { completed: true, bestTime: 87, courseRevision: 3 },
    winter: { completed: true, bestTime: 65, courseRevision: 3 },
  } });
  const progress = loadProgress(memory({ [PROGRESS_KEY]: raw }).storage);
  assert.deepEqual(progress.levels.desert, { completed: true, bestTime: 87, courseRevision: 3 });
  assert.deepEqual(progress.levels.winter, { completed: true, bestTime: null, courseRevision: 4 });
});
