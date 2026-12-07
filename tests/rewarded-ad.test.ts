import test from 'node:test';
import assert from 'node:assert/strict';
import { createRewardedAdController } from '../src/platform/rewarded-ad.ts';
import type { RewardedAdApi, RewardedState } from '../src/platform/rewarded-ad.ts';

class FakeAd implements RewardedAdApi {
  isRewardedSupported = true;
  requests = 0;
  listeners = new Set<(state: RewardedState) => void>();
  throwRequest = false;
  nextRequest: Promise<unknown> | null = null;
  on(_event: string, listener: (state: RewardedState) => void) { this.listeners.add(listener); }
  off(_event: string, listener: (state: RewardedState) => void) { this.listeners.delete(listener); }
  showRewarded(_placement?: string) {
    this.requests++;
    if (this.throwRequest) throw new Error('show failed');
    return this.nextRequest ?? undefined;
  }
  emit(state: RewardedState) { for (const listener of [...this.listeners]) listener(state); }
}

test('rewarded ads grant only once after loading/opened and ignore duplicate and stale states', () => {
  const api = new FakeAd(); let grants = 0; const states: string[] = [];
  const controller = createRewardedAdController(api, () => { grants++; return true; }, () => false, state => states.push(state));
  assert.equal(controller.request('shop_coins'), 'started');
  const oldListener = [...api.listeners][0];
  assert.equal(controller.request('shop_coins'), 'pending');
  assert.equal(api.requests, 1);
  api.emit('loading'); api.emit('opened'); api.emit('rewarded');
  api.emit('rewarded');
  assert.equal(grants, 1);
  assert.equal(controller.pending, false);
  assert.deepEqual(states, ['loading', 'opened', 'rewarded']);

  assert.equal(controller.request('shop_coins'), 'started');
  api.emit('loading');
  oldListener('rewarded');
  assert.equal(grants, 1);
  api.emit('closed');
  assert.equal(controller.pending, false);
});

test('closed, failed, thrown, unsupported and cooldown requests never award', () => {
  const api = new FakeAd(); let grants = 0; const states: string[] = [];
  const controller = createRewardedAdController(api, () => { grants++; return true; }, () => false, state => states.push(state));
  controller.request('shop_coins'); api.emit('loading'); api.emit('closed');
  controller.request('shop_coins'); api.emit('loading'); api.emit('failed');
  api.throwRequest = true;
  assert.equal(controller.request('shop_coins'), 'failed');
  assert.equal(controller.pending, false);
  api.throwRequest = false; api.isRewardedSupported = false;
  assert.equal(controller.request('shop_coins'), 'unsupported');
  api.isRewardedSupported = true;
  const cooling = createRewardedAdController(api, () => { grants++; return true; }, () => true);
  assert.equal(cooling.request('shop_coins'), 'cooldown');
  assert.equal(grants, 0);
  assert.deepEqual(states, ['loading', 'closed', 'loading', 'failed']);
});

test('late Promise rejection from a rewarded request cannot fail a later attempt', async () => {
  const api = new FakeAd(); let grants = 0; const states: string[] = [];
  const controller = createRewardedAdController(api, () => { grants++; return true; }, () => false, state => states.push(state));
  let rejectOld!: (error: Error) => void;
  api.nextRequest = new Promise((_, reject) => { rejectOld = reject; });
  controller.request('shop_coins'); api.emit('loading'); api.emit('rewarded');
  api.nextRequest = null;
  controller.request('shop_coins'); api.emit('loading');
  rejectOld(new Error('late reject'));
  await Promise.resolve(); await Promise.resolve();
  assert.equal(controller.pending, true);
  assert.equal(grants, 1);
  assert.deepEqual(states, ['loading', 'rewarded', 'loading']);
  api.emit('closed');
});

test('terminal notification runs after grant callback has updated state', () => {
  const api = new FakeAd(); let coins = 0, cooldown = 0;
  const controller = createRewardedAdController(api, () => { coins += 250; cooldown = Date.now() + 300_000; return true; }, () => false,
    state => { if (state === 'rewarded') assert.deepEqual([coins, cooldown > Date.now()], [250, true]); });
  controller.request('shop_coins'); api.emit('opened'); api.emit('rewarded');
});
