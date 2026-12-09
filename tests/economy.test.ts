import test from 'node:test';
import assert from 'node:assert/strict';
import { createProgress, recordFinish, decodeProgress, grantRewardedCoins, purchaseSkin, selectSkin, settleFinish } from '../src/game/campaign.ts';
import { createSession } from '../src/game/session.ts';
import { DESERT_LEVEL, WINTER_LEVEL } from '../src/levels/index.ts';
import type { CampaignProgress } from '../src/game/campaign.ts';

function setup(progress = createProgress(), persist: (profile: CampaignProgress) => boolean = () => true) {
  const saved: CampaignProgress[] = [], errors: string[] = [];
  const session = createSession(DESERT_LEVEL, progress, {
    loadLevel: async () => {}, resetTransientState() {},
    persist: next => { saved.push(next); return persist(next); }, reportError: message => errors.push(message),
  });
  return { session, saved, errors };
}

test('checkpoint rewards are saved once per point per run and may be earned again after restart', () => {
  const { session, saved } = setup();
  session.start();
  session.state.checkpoint = true;
  session.state.respawnZ = DESERT_LEVEL.course.checkpoints[0];
  assert.equal(session.collectCheckpointRewards(), 100);
  assert.equal(session.collectCheckpointRewards(), 0);
  assert.equal(session.progress.coins, 100);
  assert.equal(saved.length, 1);
  session.state.phase = 'finished';
  session.state.elapsed = 100;
  session.completeRun();
  session.start();
  session.state.checkpoint = true;
  session.state.respawnZ = DESERT_LEVEL.course.checkpoints[0];
  assert.equal(session.collectCheckpointRewards(), 100);
  assert.equal(session.progress.coins, 1700);
});

test('desert finish settles previously collected checkpoint coins without duplication', () => {
  const { session, saved } = setup();
  session.start();
  session.state.checkpoint = true;
  session.state.respawnZ = DESERT_LEVEL.course.checkpoints.at(-1)!;
  assert.equal(session.collectCheckpointRewards(), 500);
  session.state.phase = 'finished'; session.state.elapsed = 120; session.state.respawns = 0;
  const rewards = session.completeRun();
  assert.deepEqual(rewards, { checkpoint: 500, finish: 500, firstFinish: 750, cleanFinish: 250 });
  assert.equal(session.progress.coins, 2000);
  assert.equal(saved.length, 2);
  assert.equal(session.completeRun(), null);
  assert.equal(session.progress.coins, 2000);
});

test('completeRun collects any crossed checkpoint missed by main and awards winter rates', async () => {
  const { session } = setup(recordFinish(createProgress(), 'desert', 90));
  await session.selectLevel('winter');
  session.start();
  session.state.checkpoint = true;
  session.state.respawnZ = WINTER_LEVEL.course.checkpoints.at(-1)!;
  session.state.phase = 'finished'; session.state.elapsed = 200; session.state.respawns = 1;
  const rewards = session.completeRun();
  assert.deepEqual(rewards, { checkpoint: 500, finish: 625, firstFinish: 750, cleanFinish: 0 });
  assert.equal(session.progress.coins, 1875);
  assert.equal(session.completeRun(), null);
});

test('first finish is per level and clean reward requires zero respawns', () => {
  const first = settleFinish(createProgress(), 'desert', 90, 1, 0);
  assert.deepEqual(first.rewards, { checkpoint: 0, finish: 500, firstFinish: 750, cleanFinish: 0 });
  const replay = settleFinish(first.progress, 'desert', 100, 0, 0);
  assert.deepEqual(replay.rewards, { checkpoint: 0, finish: 500, firstFinish: 0, cleanFinish: 250 });
});

test('purchases validate ids, ownership, and balance atomically', () => {
  const profile = { ...createProgress(), coins: 750 };
  assert.equal(purchaseSkin(profile, 'skin-1').ok, true);
  assert.equal(purchaseSkin(profile, 'skin-2').reason, undefined);
  const bought = purchaseSkin(profile, 'skin-2');
  assert.equal(bought.ok, true);
  assert.equal(bought.progress.coins, 0);
  assert.deepEqual(bought.progress.ownedSkins, ['skin-2']);
  assert.equal(bought.progress.selectedSkinId, 'skin-2');
  const defaultChoice = selectSkin(bought.progress, 'default');
  assert.equal(defaultChoice.ok, true);
  assert.equal(defaultChoice.progress.coins, 0);
  assert.equal(defaultChoice.progress.selectedSkinId, 'default');
  const backToOwned = selectSkin(defaultChoice.progress, 'skin-2');
  assert.equal(backToOwned.progress.coins, 0);
  assert.equal(backToOwned.progress.selectedSkinId, 'skin-2');
  assert.equal(selectSkin(backToOwned.progress, 'skin-1').ok, false);
  assert.equal(purchaseSkin(bought.progress, 'skin-2').reason, 'owned');
  assert.equal(purchaseSkin(bought.progress, 'unknown').reason, 'unknown');
  assert.equal(purchaseSkin({ ...profile, coins: 749 }, 'skin-2').reason, 'insufficient');
  assert.equal(profile.coins, 750);
});

test('v1/v2/v3 campaign saves migrate without retroactive coins and completed levels are claimed', () => {
  for (const version of [1, 2, 3]) {
    const legacy = JSON.stringify({ version, levels: {
      desert: { completed: true, bestTime: version === 1 ? 90 : 90, courseRevision: 3 },
      winter: { completed: false, bestTime: null, courseRevision: 4 },
    } });
    const profile = decodeProgress(legacy)!;
    assert.equal(profile.version, 4);
    assert.equal(profile.coins, 0);
    assert.equal(profile.firstFinishClaimed.desert, true);
    assert.equal(profile.firstFinishClaimed.winter, false);
    assert.equal(profile.levels.desert.completed, true);
  }
});

test('v4 rejects malformed economy state while safe balances cap future rewards', () => {
  const profile = createProgress();
  for (const invalid of [
    { ...profile, coins: -1 }, { ...profile, coins: 1.5 }, { ...profile, coins: Number.MAX_SAFE_INTEGER + 1 },
    { ...profile, ownedSkins: ['skin-99'] }, { ...profile, ownedSkins: ['skin-1', 'skin-1'] },
    { ...profile, firstFinishClaimed: { desert: 'yes', winter: false } },
  ]) assert.equal(decodeProgress(JSON.stringify(invalid)), null);
  const rich = { ...profile, coins: Number.MAX_SAFE_INTEGER };
  const settled = settleFinish(rich, 'desert', 10, 0, 0);
  assert.equal(Number.isSafeInteger(settled.progress.coins), true);
  assert.equal(settled.progress.coins, Number.MAX_SAFE_INTEGER);
});

test('older v4 profiles default skin selection and rewarded cooldown fields', () => {
  const current = createProgress();
  const oldShape = { ...current } as Record<string, unknown>;
  delete oldShape.selectedSkinId;
  delete oldShape.adRewardAvailableAt;
  const migrated = decodeProgress(JSON.stringify(oldShape));
  assert.equal(migrated?.selectedSkinId, 'default');
  assert.equal(migrated?.adRewardAvailableAt, 0);
});

test('rewarded coins are granted once per five-minute cooldown and timestamp survives serialization', () => {
  const firstAt = 1_700_000_000_000;
  const first = grantRewardedCoins(createProgress(), firstAt)!;
  assert.equal(first.coins, 250);
  assert.equal(first.adRewardAvailableAt, firstAt + 300_000);
  assert.equal(grantRewardedCoins(first, firstAt + 299_999), null);
  const reloaded = decodeProgress(JSON.stringify(first))!;
  assert.equal(reloaded.adRewardAvailableAt, first.adRewardAvailableAt);
  const availableAgain = grantRewardedCoins(reloaded, first.adRewardAvailableAt)!;
  assert.equal(availableAgain.coins, 500);
  assert.equal(availableAgain.adRewardAvailableAt, first.adRewardAvailableAt + 300_000);
  assert.equal(grantRewardedCoins(createProgress(), Number.MAX_SAFE_INTEGER), null);
});

test('save failures report accurately and keep purchase in the current session only', () => {
  const initial = { ...createProgress(), coins: 500 };
  const { session, errors, saved } = setup(initial, () => false);
  assert.equal(session.purchaseSkin('skin-1'), 'purchased-unsaved');
  assert.equal(session.progress.coins, 0);
  assert.deepEqual(session.progress.ownedSkins, ['skin-1']);
  assert.equal(session.lastSaveSucceeded, false);
  assert.equal(saved.length, 1);
  assert.match(errors[0], /действуют в этой сессии/);
});
