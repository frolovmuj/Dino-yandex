import test from 'node:test';
import assert from 'node:assert/strict';
import { createProgress, decodeProgress } from '../src/game/campaign.ts';
import { PROFILE_KEY } from '../src/game/progress-storage.ts';
import { createProfileStore, PROFILE_READ_KEYS } from '../src/platform/profile-store.ts';

function memoryStorage(entries: Record<string, string> = {}) {
  const values = new Map(Object.entries(entries));
  return { values, storage: { getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => values.set(key, value) } as unknown as Storage };
}

test('Bridge profile load batches the current and legacy keys and migrates one prior profile', async () => {
  const legacy = { ...createProgress(), levels: { ...createProgress().levels, desert: { completed: true, bestTime: 80, courseRevision: 3 as const } } };
  let requested: string[] = [];
  const saved: Array<[string[], unknown[]]> = [];
  const store = createProfileStore({
    async get(keys) { requested = keys; return { [PROFILE_READ_KEYS[1]]: JSON.stringify({ version: 3, levels: legacy.levels }) }; },
    async set(keys, values) { saved.push([keys, values]); },
  }, null);
  const result = await store.load();
  assert.deepEqual(requested, [...PROFILE_READ_KEYS]);
  assert.equal(result.mode, 'bridge');
  assert.equal(result.profile.levels.desert.bestTime, 80);
  assert.equal(result.profile.coins, 0);
  assert.equal(result.profile.firstFinishClaimed.desert, true);
  assert.deepEqual(saved[0][0], [PROFILE_KEY]);
  assert.equal(decodeProgress(String(saved[0][1][0]))?.version, 4);
});

test('cloud get rejection keeps a legacy browser profile session-only and never writes default cloud data', async () => {
  const profile = { ...createProgress(), coins: 950 };
  const { storage, values } = memoryStorage({ 'dino-drift.progress.v3': JSON.stringify({ version: 3, levels: profile.levels }) });
  let writes = 0;
  const store = createProfileStore({ async get() { throw new Error('cloud read failed'); }, async set() { writes++; } }, storage);
  const loaded = await store.load();
  assert.equal(loaded.mode, 'session-only');
  assert.equal(loaded.profile.coins, 0);
  assert.equal(await store.persist({ ...profile, coins: 1200 }), false);
  assert.equal(writes, 0);
  assert.equal(values.has(PROFILE_KEY), false);
});

test('async Bridge writes queue immutable profile snapshots in order', async () => {
  const writes: string[] = [];
  const store = createProfileStore({
    async get() { return {}; },
    async set(_keys, values) { await new Promise(resolve => setTimeout(resolve, 5)); writes.push(String(values[0])); },
  }, null);
  await store.load();
  const first = { ...createProgress(), coins: 1 };
  const second = { ...createProgress(), coins: 2 };
  const a = store.persist(first), b = store.persist(second);
  first.coins = 9;
  assert.equal(await a, true); assert.equal(await b, true);
  await store.flush();
  assert.equal(JSON.parse(writes[0]).coins, 1);
  assert.equal(JSON.parse(writes[1]).coins, 2);
});

test('Bridge save rejection does not fall back to localStorage success', async () => {
  const { storage, values } = memoryStorage();
  const store = createProfileStore({ async get() { return { [PROFILE_KEY]: JSON.stringify(createProgress()) }; }, async set() { throw new Error('cloud write failed'); } }, storage);
  await store.load();
  assert.equal(await store.persist({ ...createProgress(), coins: 250 }), false);
  assert.equal(values.has(PROFILE_KEY), false);
});

test('offline development fallback reads and writes local browser profiles', async () => {
  const { storage, values } = memoryStorage();
  const store = createProfileStore(null, storage);
  assert.equal((await store.load()).mode, 'offline');
  assert.equal(await store.persist({ ...createProgress(), coins: 250 }), true);
  assert.equal(JSON.parse(values.get(PROFILE_KEY)!).coins, 250);
});
