import test from 'node:test';
import assert from 'node:assert/strict';
import { createProgress, recordFinish } from '../src/game/campaign.ts';
import { loadProgress, PROGRESS_KEY, saveProgress } from '../src/game/progress-storage.ts';

test('storage roundtrip uses the versioned progress key', () => {
  const values = new Map<string, string>();
  const storage = {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => { values.set(key, value); },
  };
  const progress = recordFinish(createProgress(), 'desert', 90);

  assert.equal(PROGRESS_KEY, 'dino-drift.progress.v2');
  assert.equal(saveProgress(storage, progress), true);
  assert.deepEqual([...values.keys()], [PROGRESS_KEY]);
  assert.deepEqual(loadProgress(storage), progress);
});

test('storage read errors return fresh progress', () => {
  const storage = { getItem: () => { throw new Error('blocked'); }, setItem: () => {} };
  assert.deepEqual(loadProgress(storage), createProgress());
});

test('storage write errors and missing storage return false', () => {
  const blocked = { getItem: () => null, setItem: () => { throw new Error('quota'); } };
  assert.equal(saveProgress(blocked, createProgress()), false);
  assert.equal(saveProgress(null, createProgress()), false);
  assert.deepEqual(loadProgress(null), createProgress());
});
