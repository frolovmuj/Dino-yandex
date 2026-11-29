import test from 'node:test';
import assert from 'node:assert/strict';
import { createProgress, recordFinish, type CampaignProgress } from '../src/game/campaign.ts';
import { createSession, type SessionDependencies } from '../src/game/session.ts';
import { MAX_SPEED, stepGame } from '../src/game/simulation.ts';
import { DESERT_LEVEL, JUNGLE_LEVEL, WINTER_LEVEL } from '../src/levels/index.ts';
import type { LevelDefinition, LevelId } from '../src/levels/types.ts';

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
}

function unlockedThrough(id: LevelId): CampaignProgress {
  let progress = createProgress();
  if (id === 'jungle' || id === 'winter') progress = recordFinish(progress, 'desert', 10);
  if (id === 'winter') progress = recordFinish(progress, 'jungle', 12);
  return progress;
}

function setup(options: {
  initialLevel?: LevelDefinition;
  progress?: CampaignProgress;
  loadLevel?: (level: LevelDefinition) => Promise<void>;
  persist?: (progress: CampaignProgress) => boolean;
} = {}) {
  const loaded: LevelId[] = [];
  const errors: string[] = [];
  let resets = 0;
  const dependencies: SessionDependencies = {
    loadLevel: options.loadLevel ?? (async level => { loaded.push(level.id); }),
    resetTransientState: () => { resets++; },
    persist: options.persist ?? (() => true),
    reportError: message => errors.push(message),
  };
  const session = createSession(options.initialLevel ?? DESERT_LEVEL, options.progress ?? createProgress(), dependencies);
  return { session, loaded, errors, dependencies, resets: () => resets };
}

function finishThroughSimulation(session: ReturnType<typeof setup>['session'], level: LevelDefinition) {
  session.state.z = level.course.definition.finishZ - 0.001;
  session.state.vz = MAX_SPEED;
  stepGame(session.state, { aimX: 0, aimZ: 1, thrust: false }, 1 / 120, level.course);
}

test('locked selection never loads and selection is rejected while active', async () => {
  const { session, loaded } = setup();
  const originalState = structuredClone(session.state);
  const originalLevel = session.level;
  session.completeRun();
  assert.equal(await session.selectLevel('jungle'), false);
  assert.deepEqual(loaded, []);
  assert.deepEqual(session.state, originalState);
  assert.equal(session.level, originalLevel);

  session.start();
  session.completeRun();
  assert.equal(await session.selectLevel('desert'), false);
  assert.equal(session.state.phase, 'playing');
  session.state.phase = 'paused';
  assert.equal(await session.selectLevel('desert'), false);
  assert.equal(session.state.phase, 'paused');
});

test('finish persists before next selection and completeRun is idempotent', async () => {
  const saved: CampaignProgress[] = [];
  const { session, loaded } = setup({ persist: progress => { saved.push(progress); return true; } });
  session.completeRun();
  assert.equal(saved.length, 0);
  session.start();
  finishThroughSimulation(session, DESERT_LEVEL);
  assert.equal(session.state.phase, 'finished');
  session.completeRun();
  assert.equal(saved.length, 1);
  assert.equal(session.progress.levels.desert.completed, true);
  assert.equal(await session.nextLevel(), true);
  assert.equal(session.level.id, 'jungle');
  session.completeRun();
  assert.equal(saved.length, 1);
  assert.deepEqual(loaded, ['jungle']);
});

test('successful selection resets run and same-level restart skips loading', async () => {
  const { session, loaded } = setup({ progress: unlockedThrough('jungle') });
  session.state.z = 50;
  session.state.elapsed = 7;
  session.state.fire.heat = 0.7;
  session.state.checkpoint = true;
  assert.equal(await session.selectLevel('jungle'), true);
  assert.equal(session.level.id, 'jungle');
  assert.equal(session.state.levelId, 'jungle');
  assert.equal(session.state.phase, 'ready');
  assert.equal(session.state.z, JUNGLE_LEVEL.course.definition.startZ);
  assert.equal(session.state.elapsed, 0);
  assert.equal(session.state.fire.heat, 0);
  assert.equal(session.state.checkpoint, false);
  assert.deepEqual(loaded, ['jungle']);
  session.start();
  assert.equal(session.state.phase, 'playing');
  assert.equal(session.state.levelId, 'jungle');

  session.state.z = 70;
  session.state.elapsed = 8;
  assert.equal(await session.selectLevel('jungle'), false); // playing is not selectable
  session.returnToMenu();
  assert.equal(session.level.id, 'jungle');
  assert.equal(session.state.phase, 'ready');
  session.state.z = 70;
  session.state.elapsed = 8;
  assert.equal(await session.selectLevel('jungle'), true);
  assert.deepEqual(loaded, ['jungle']);
  assert.equal(session.state.z, JUNGLE_LEVEL.course.definition.startZ);
  assert.equal(session.state.elapsed, 0);
});

test('double selection has one in-flight load and blocks start and menu actions', async () => {
  const load = deferred<void>();
  let loadCount = 0;
  const { session, loaded } = setup({ progress: unlockedThrough('jungle'), loadLevel: level => {
    loadCount++;
    loaded.push(level.id);
    return load.promise;
  } });
  const first = session.selectLevel('jungle');
  assert.equal(session.loading, true);
  assert.equal(await session.selectLevel('jungle'), false);
  session.start();
  session.returnToMenu();
  assert.equal(session.level.id, 'desert');
  assert.equal(session.state.phase, 'ready');
  load.resolve();
  assert.equal(await first, true);
  assert.equal(loadCount, 1);
  assert.equal(session.level.id, 'jungle');
  assert.equal(session.state.levelId, 'jungle');
  assert.equal(session.state.phase, 'ready');
  assert.equal(session.loading, false);
});

test('failed load preserves previous session, resets transients before load, and can retry', async () => {
  const load = deferred<void>();
  let attempts = 0;
  const { session, errors, resets } = setup({ progress: unlockedThrough('jungle'), loadLevel: () => {
    attempts++;
    return attempts === 1 ? load.promise : Promise.resolve();
  } });
  session.state.z = 50;
  session.state.elapsed = 5;
  const originalState = structuredClone(session.state);
  const originalLevel = session.level;
  const originalProgress = structuredClone(session.progress);
  const first = session.selectLevel('jungle');
  assert.equal(resets(), 1); // reset before beginning load
  assert.equal(session.loading, true);
  load.reject(new Error('scene failed'));
  assert.equal(await first, false);
  assert.equal(session.loading, false);
  assert.deepEqual(session.state, originalState);
  assert.equal(session.level, originalLevel);
  assert.deepEqual(session.progress, originalProgress);
  assert.equal(errors.length, 1);
  assert.equal(await session.selectLevel('jungle'), true);
});

test('storage failure reports once while keeping the unlock available in memory', async () => {
  const { session, errors } = setup({ persist: () => false });
  session.start();
  finishThroughSimulation(session, DESERT_LEVEL);
  session.completeRun();
  session.completeRun();
  assert.equal(errors.length, 1);
  assert.equal(session.progress.levels.desert.completed, true);
  assert.equal(await session.nextLevel(), true);
  assert.equal(session.level.id, 'jungle');
});

test('winter finish has no next level and does not load another course', async () => {
  const { session, loaded } = setup({ initialLevel: WINTER_LEVEL, progress: unlockedThrough('winter') });
  session.start();
  finishThroughSimulation(session, WINTER_LEVEL);
  session.completeRun();
  assert.equal(await session.nextLevel(), false);
  assert.deepEqual(loaded, []);
});
