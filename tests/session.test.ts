import test from 'node:test';
import assert from 'node:assert/strict';
import { createProgress, recordFinish, type CampaignProgress } from '../src/game/campaign.ts';
import { createSession } from '../src/game/session.ts';
import { MAX_SPEED, stepGame } from '../src/game/simulation.ts';
import { DESERT_LEVEL, WINTER_LEVEL } from '../src/levels/index.ts';
import type { LevelDefinition } from '../src/levels/types.ts';

function finish(session: ReturnType<typeof createSession>, level: LevelDefinition) {
  session.state.z = level.course.definition.finishZ - 0.001;
  session.state.vz = MAX_SPEED;
  stepGame(session.state, { aimX: 0, aimZ: 1, thrust: false }, 1 / 120, level.course);
}
function setup(progress = createProgress()) {
  const loaded: string[] = [], saved: CampaignProgress[] = [];
  const session = createSession(DESERT_LEVEL, progress, {
    loadLevel: async level => { loaded.push(level.id); }, resetTransientState() {},
    persist: next => { saved.push(next); return true; }, reportError() {},
  });
  return { session, loaded, saved };
}

test('both routes are selectable from a fresh campaign', async () => {
  const { session, loaded } = setup();
  assert.equal(await session.selectLevel('winter'), true);
  assert.equal(session.level.id, 'winter');
  assert.equal(session.progress.levels.desert.completed, false);
  assert.deepEqual(loaded, ['winter']);
  // The retired route is rejected by the level parser and is absent from campaign APIs.
});

test('desert finish unlocks and transitions directly to winter', async () => {
  const { session, loaded, saved } = setup();
  session.start(); finish(session, DESERT_LEVEL); session.completeRun();
  assert.equal(session.progress.levels.desert.completed, true);
  assert.equal(saved.length, 1);
  assert.equal(await session.nextLevel(), true);
  assert.equal(session.level.id, 'winter');
  assert.equal(session.state.levelId, 'winter');
  assert.deepEqual(loaded, ['winter']);
});

test('winter can be selected from a fresh campaign and campaign has no third route', async () => {
  const { session, loaded } = setup();
  assert.equal(await session.selectLevel('winter'), true);
  assert.equal(session.state.phase, 'ready');
  assert.equal(session.state.z, WINTER_LEVEL.course.definition.startZ);
  session.start(); finish(session, WINTER_LEVEL); session.completeRun();
  assert.equal(await session.nextLevel(), false);
  assert.deepEqual(loaded, ['winter']);
});
